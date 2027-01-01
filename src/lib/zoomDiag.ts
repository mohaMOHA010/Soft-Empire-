/**
 * Phone-side diagnostics for the board viewer.
 *
 * When the screen goes black on a phone there is nothing to read off the glass,
 * so the numbers are posted here instead: scroll geometry, the image element's
 * own state, and the visual viewport. The worker stores them in D1 and the read
 * endpoint returns them as JSON.
 */
type Snapshot = () => Record<string, unknown>;

/**
 * One id per tab session, so a page that dies and is reloaded shows up as a
 * second session instead of looking like the first one still reporting, and a
 * sequence number so a gap in the beats is visible even when rows are dropped.
 */
const SID = (() => {
  try {
    const key = 'se-diag-sid';
    let v = sessionStorage.getItem(key);
    if (!v) {
      v = Math.random().toString(36).slice(2, 10);
      sessionStorage.setItem(key, v);
    }
    return v;
  } catch {
    return 'nosid';
  }
})();
let seq = 0;
/**
 * Frames the page is actually drawing, sampled for half a second every 15s.
 * A page whose timers still fire but which draws no frames is a compositor that
 * has stopped, which is a different failure from a page that is drawing fine
 * onto a screen that looks black.
 */
let rafHz = -1;
export function startRafSampler(): void {
  const sample = () => {
    let n = 0;
    const t0 = performance.now();
    const step = () => {
      n += 1;
      if (performance.now() - t0 < 500) {
        requestAnimationFrame(step);
      } else {
        rafHz = Math.round(n * 2);
      }
    };
    requestAnimationFrame(step);
    window.setTimeout(sample, 15000);
  };
  window.setTimeout(sample, 2000);
}
/** How many reports this tab failed to store, so a silent 429 cannot look like a dead page. */
let postFails = 0;

/** At most one report per second per tab, with a guaranteed trailing send. */
const MIN_GAP_MS = 1000;
let lastSentAt = 0;
let trailingTimer: number | null = null;
let latest: { kind: string; snapshot: Snapshot } | null = null;

function post(kind: string, snapshot: Snapshot): void {
  lastSentAt = Date.now();
  const vv = window.visualViewport;
  const body = {
    kind,
    sid: SID,
    seq: ++seq,
    postFails,
    ts: new Date().toISOString(),
    href: location.href,
    ua: navigator.userAgent,
    dpr: window.devicePixelRatio,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    vvScale: vv ? vv.scale : null,
    vvWidth: vv ? vv.width : null,
    vvHeight: vv ? vv.height : null,
    vvOffsetTop: vv ? vv.offsetTop : null,
    vvOffsetLeft: vv ? vv.offsetLeft : null,
    bodyBg: getComputedStyle(document.body).backgroundColor,
    prefersDark: window.matchMedia('(prefers-color-scheme: dark)').matches,
    visibility: document.visibilityState,
    ...snapshot(),
  };
  try {
    fetch('/api/diag/zoom', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: true,
    })
      .then((r) => {
        if (!r.ok) postFails += 1;
      })
      .catch(() => {
        postFails += 1;
      });
  } catch {
    /* diagnostics must never break the viewer */
  }
}

/**
 * Send now unless a report went out in the last second; if one did, keep the
 * newest snapshot and send it as soon as the gap allows. That guarantees the
 * final state of a gesture is always reported, which a plain debounce does not:
 * a debounced send is exactly the one lost when the page dies mid-gesture.
 */
export function reportZoom(kind: string, snapshot: Snapshot, immediate = false): void {
  if (immediate) {
    post(kind, snapshot);
    return;
  }
  latest = { kind, snapshot };
  const wait = MIN_GAP_MS - (Date.now() - lastSentAt);
  if (wait <= 0) {
    post(kind, snapshot);
    return;
  }
  if (trailingTimer === null) {
    trailingTimer = window.setTimeout(() => {
      trailingTimer = null;
      if (latest) post(latest.kind, latest.snapshot);
    }, wait);
  }
}

/** The numbers the viewer can report about the board scroller and the photo. */
export function photoSnapshot(
  scroller: HTMLElement | null,
  img: HTMLImageElement | null,
  zoom: number
): Record<string, unknown> {
  return {
    zoom,
    scrollLeft: scroller ? scroller.scrollLeft : null,
    scrollTop: scroller ? scroller.scrollTop : null,
    scrollWidth: scroller ? scroller.scrollWidth : null,
    scrollHeight: scroller ? scroller.scrollHeight : null,
    clientWidth: scroller ? scroller.clientWidth : null,
    clientHeight: scroller ? scroller.clientHeight : null,
    imgComplete: img ? img.complete : null,
    imgNaturalWidth: img ? img.naturalWidth : null,
    imgNaturalHeight: img ? img.naturalHeight : null,
    imgCurrentSrc: img ? img.currentSrc : null,
    imgRect: img
      ? (() => {
          const r = img.getBoundingClientRect();
          return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)];
        })()
      : null,
  };
}

/**
 * Is the board's own bitmap usable, and is anything sitting on top of it?
 *
 * The DOM can be perfectly healthy while the screen is black, so this samples
 * the decoded image through a canvas (a blank read means the decode/bitmap is
 * the problem, not the compositing) and asks the browser which element is
 * actually on top at the middle of the board (a full-bleed overlay would cover
 * it while every geometry number still looked fine).
 */
export function paintProbe(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const img = document.querySelector<HTMLImageElement>('[data-photo-img]');
  out.rafHz = rafHz;
  out.hasImg = !!img;
  if (!img) return out;
  out.imgDecoded = img.complete && img.naturalWidth > 0;
  try {
    const c = document.createElement('canvas');
    const W = 48;
    const H = 36;
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      ctx.drawImage(img, 0, 0, W, H);
      const d = ctx.getImageData(0, 0, W, H).data;
      let sum = 0;
      let lit = 0;
      const n = d.length / 4;
      for (let i = 0; i < d.length; i += 4) {
        const l = (d[i] + d[i + 1] + d[i + 2]) / 3;
        sum += l;
        if (l > 12) lit += 1;
      }
      out.bmpLuma = Math.round(sum / n);
      out.bmpLitPct = Math.round((lit / n) * 100);
    }
  } catch (e) {
    out.bmpError = String(e).slice(0, 80);
  }
  const r = img.getBoundingClientRect();
  const cx = Math.min(window.innerWidth - 1, Math.max(0, r.left + r.width / 2));
  const cy = Math.min(window.innerHeight - 1, Math.max(0, r.top + r.height / 2));
  const top = document.elementFromPoint(cx, cy) as HTMLElement | null;
  out.topEl = top ? `${top.tagName}.${String(top.className || '').slice(0, 48)}` : null;
  out.topIsImg = top === img;
  return out;
}
