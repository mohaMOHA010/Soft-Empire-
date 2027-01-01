/**
 * Phone-side diagnostics for the board viewer.
 *
 * When the screen goes black on a phone there is nothing to read off the glass,
 * so the numbers are posted here instead: scroll geometry, the image element's
 * own state, and the visual viewport. The worker stores them in D1 and the read
 * endpoint returns them as JSON.
 */
type Snapshot = () => Record<string, unknown>;

let timer: number | null = null;
let latest: { kind: string; snapshot: Snapshot } | null = null;
let lastSentAt = 0;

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

export function reportZoom(kind: string, snapshot: Snapshot, immediate = false): void {
  if (immediate) {
    post(kind, snapshot);
    return;
  }
  latest = { kind, snapshot };
  if (timer !== null) return;
  timer = window.setTimeout(() => {
    timer = null;
    if (latest && Date.now() - lastSentAt > 400) post(latest.kind, latest.snapshot);
  }, 700);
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
