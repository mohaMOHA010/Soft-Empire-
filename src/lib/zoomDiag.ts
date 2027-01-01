/**
 * Phone-side diagnostics for the board viewer.
 *
 * When the screen goes black on a phone there is nothing to read off the glass,
 * so the numbers are posted here instead: scroll geometry, the image element's
 * own state, and the visual viewport. The worker stores them in D1 and the read
 * endpoint returns them as JSON.
 */
type Snapshot = () => Record<string, unknown>;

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
    }).catch(() => {});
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
