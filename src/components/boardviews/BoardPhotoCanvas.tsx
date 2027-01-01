import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { BoardPhotoSide } from '../../data/a12BoardPhotoMap';
import { photoSnapshot, reportZoom } from '../../lib/zoomDiag';

export interface BoardPhotoCanvasHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  reset: () => void;
  focusDesignator: (designator: string) => void;
}

export interface PhotoPathNode {
  designator: string;
  x: number;
  y: number;
  nets: string[];
}

export interface PhotoPath {
  self: { x: number; y: number } | null;
  nodes: PhotoPathNode[];
  totalComponents: number;
  netNames: string[];
}

interface Props {
  side: BoardPhotoSide;
  /** Nets of the tapped component, and the other parts on them that the photo can place. */
  path?: PhotoPath | null;
  /** Height (px) of the inspect sheet covering the bottom of the stage. */
  bottomInset?: number;
  selectedDesignator?: string | null;
  onSelect: (designator: string) => void;
  onBackgroundTap?: () => void;
}

const MIN_SCALE = 0.15;
/**
 * The manual photograph is 978px wide, so past ~3x it is pure interpolation.
 * The cap also keeps the browser's own raster work small.
 */
const MAX_SCALE = 3;

/**
 * Photo-first board map: the service manual's own PBA photograph, with a
 * tappable marker on every designator the manual annotates.
 *
 * Zoom is done the way an image viewer does it, with no CSS transform on the
 * photograph: the scroller is a real overflow:auto box and the content box
 * inside it is sized in real pixels at the current zoom width. The browser
 * then scrolls and rasterises the image through its normal path, which is the
 * only zoom model that survives on mobile engines (Samsung Internet in
 * particular) where a large transformed layer stops being painted at all.
 * Markers, labels and the net path live inside that same content box, so they
 * keep their alignment at every zoom level and stay a constant size on screen.
 */
export const BoardPhotoCanvas = forwardRef<BoardPhotoCanvasHandle, Props>(
  function BoardPhotoCanvas(
    { side, bottomInset = 0, selectedDesignator, onSelect, onBackgroundTap, path },
    ref
  ) {
    const scrollerRef = useRef<HTMLDivElement | null>(null);
    const imgRef = useRef<HTMLImageElement | null>(null);
    const [box, setBox] = useState({ w: 0, h: 0 });
    const [scale, setScale] = useState(1);
    const scaleRef = useRef(scale);
    scaleRef.current = scale;
    /** Scroll target for the next scale change: keep this content point under the cursor. */
    const anchorRef = useRef<{ cx: number; cy: number; dx: number; dy: number; from: number } | null>(null);
    /** Scroll target for the next scale change: put this content point in the middle. */
    const centerRef = useRef<{ x: number; y: number } | null>(null);
    const pinchRef = useRef<{ dist: number; scale: number } | null>(null);

    const visibleHeight = useCallback(
      () => Math.max(120, box.h - bottomInset),
      [box.h, bottomInset]
    );

    const fitScale = useCallback(() => {
      if (!box.w || !box.h) return 1;
      const vh = visibleHeight();
      const pad = box.w < 560 ? 8 : 28;
      const contain = Math.min((box.w - pad * 2) / side.w, (vh - pad * 2) / side.h);
      // A board is wider than a phone is tall. Fitting the whole width would
      // leave the board a letterboxed strip, so on a narrow screen fill the
      // height and let the technician scroll sideways.
      const landscape = side.w / side.h > 1.05;
      const s = box.w < 560 && landscape ? ((vh - pad * 2) / side.h) * 0.92 : contain;
      return Math.max(MIN_SCALE, Math.min(MAX_SCALE, s));
    }, [box.w, box.h, side.w, side.h, visibleHeight]);

    useLayoutEffect(() => {
      const el = scrollerRef.current;
      if (!el) return;
      const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
      measure();
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    // Fit whenever the photo or the stage changes, then centre the board.
    useLayoutEffect(() => {
      if (!box.w || !box.h) return;
      anchorRef.current = null;
      centerRef.current = { x: side.w / 2, y: side.h / 2 };
      setScale(fitScale());
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [side.src, box.w, box.h]);

    // After any scale change, put the scroll position where the gesture asked.
    useLayoutEffect(() => {
      const el = scrollerRef.current;
      if (!el) return;
      const a = anchorRef.current;
      if (a) {
        anchorRef.current = null;
        const k = scale / a.from;
        el.scrollLeft = a.cx * k - a.dx;
        el.scrollTop = a.cy * k - a.dy;
        return;
      }
      const c = centerRef.current;
      if (c) {
        centerRef.current = null;
        el.scrollLeft = c.x * scale - el.clientWidth / 2;
        el.scrollTop = c.y * scale - visibleHeight() / 2;
      }
    }, [scale, visibleHeight]);

    const zoomTo = useCallback((next: number, anchorX: number, anchorY: number) => {
      const el = scrollerRef.current;
      if (!el || !Number.isFinite(next)) return;
      const clamped = Math.max(MIN_SCALE, Math.min(MAX_SCALE, next));
      const rect = el.getBoundingClientRect();
      const dx = anchorX - rect.left;
      const dy = anchorY - rect.top;
      anchorRef.current = {
        cx: el.scrollLeft + dx,
        cy: el.scrollTop + dy,
        dx,
        dy,
        from: scaleRef.current,
      };
      setScale(clamped);
    }, []);

    const zoomCentre = useCallback(
      (factor: number) => {
        const el = scrollerRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        zoomTo(scaleRef.current * factor, rect.left + el.clientWidth / 2, rect.top + visibleHeight() / 2);
      },
      [zoomTo, visibleHeight]
    );

    const focusDesignator = useCallback(
      (designator: string) => {
        const spot = side.hotspots.find((h) => h.designator === designator);
        const el = scrollerRef.current;
        if (!spot || !el) return;
        const target = Math.max(scaleRef.current, el.clientWidth < 560 ? 1.25 : 1.1);
        anchorRef.current = null;
        centerRef.current = { x: spot.x, y: spot.y };
        setScale(Math.min(MAX_SCALE, target));
      },
      [side.hotspots]
    );

    const reset = useCallback(() => {
      anchorRef.current = null;
      centerRef.current = { x: side.w / 2, y: side.h / 2 };
      setScale(fitScale());
    }, [fitScale, side.w, side.h]);

    useImperativeHandle(
      ref,
      () => ({
        zoomIn: () => zoomCentre(1.35),
        zoomOut: () => zoomCentre(1 / 1.35),
        reset,
        focusDesignator,
      }),
      [zoomCentre, reset, focusDesignator]
    );

    // Keep the selected marker in the strip above the sheet.
    useEffect(() => {
      if (!selectedDesignator) return;
      const t = window.setTimeout(() => focusDesignator(selectedDesignator), 60);
      return () => window.clearTimeout(t);
    }, [selectedDesignator, focusDesignator]);

    // Pinch and wheel need non-passive native listeners: React's own are
    // passive, so preventDefault there does nothing and the page would scroll
    // or zoom underneath the board.
    useEffect(() => {
      const el = scrollerRef.current;
      if (!el) return;
      const spread = (t: TouchList) =>
        Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
      const onTouchStart = (e: TouchEvent) => {
        if (e.touches.length === 2) {
          pinchRef.current = { dist: spread(e.touches), scale: scaleRef.current };
        }
      };
      const onTouchMove = (e: TouchEvent) => {
        const p = pinchRef.current;
        if (!p || e.touches.length < 2) return;
        e.preventDefault();
        const d = spread(e.touches);
        if (!p.dist || !d) return;
        zoomTo(
          p.scale * (d / p.dist),
          (e.touches[0].clientX + e.touches[1].clientX) / 2,
          (e.touches[0].clientY + e.touches[1].clientY) / 2
        );
      };
      const onTouchEnd = (e: TouchEvent) => {
        if (e.touches.length < 2) pinchRef.current = null;
      };
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        zoomTo(
          scaleRef.current * (e.deltaY < 0 ? 1.12 : 1 / 1.12),
          e.clientX,
          e.clientY
        );
      };
      el.addEventListener('touchstart', onTouchStart, { passive: true });
      el.addEventListener('touchmove', onTouchMove, { passive: false });
      el.addEventListener('touchend', onTouchEnd);
      el.addEventListener('touchcancel', onTouchEnd);
      el.addEventListener('wheel', onWheel, { passive: false });
      return () => {
        el.removeEventListener('touchstart', onTouchStart);
        el.removeEventListener('touchmove', onTouchMove);
        el.removeEventListener('touchend', onTouchEnd);
        el.removeEventListener('touchcancel', onTouchEnd);
        el.removeEventListener('wheel', onWheel);
      };
    }, [zoomTo]);

    // Heartbeat: if the screen goes black and the page dies, this stops.
    useEffect(() => {
      const beat = window.setInterval(() => {
        if (document.visibilityState !== 'visible') return;
        reportZoom('heartbeat', () =>
          photoSnapshot(scrollerRef.current, imgRef.current, scaleRef.current)
        );
      }, 5000);
      return () => window.clearInterval(beat);
    }, []);

    // A crash or a failed paint often shows up as a window error first.
    useEffect(() => {
      const onError = (e: ErrorEvent) => {
        reportZoom(
          'window-error',
          () => ({
            message: String(e.message || '').slice(0, 200),
            source: e.filename,
            line: e.lineno,
            ...photoSnapshot(scrollerRef.current, imgRef.current, scaleRef.current),
          }),
          true
        );
      };
      const onRejection = (e: PromiseRejectionEvent) => {
        reportZoom(
          'rejection',
          () => ({
            message: String(e.reason || '').slice(0, 200),
            ...photoSnapshot(scrollerRef.current, imgRef.current, scaleRef.current),
          }),
          true
        );
      };
      window.addEventListener('error', onError);
      window.addEventListener('unhandledrejection', onRejection);
      return () => {
        window.removeEventListener('error', onError);
        window.removeEventListener('unhandledrejection', onRejection);
      };
    }, []);

    // Diagnostics: the numbers the phone cannot show us when its screen is black.
    useEffect(() => {
      reportZoom('zoom', () =>
        photoSnapshot(scrollerRef.current, imgRef.current, scaleRef.current)
      );
    }, [scale]);

    const contentW = side.w * scale;
    const contentH = side.h * scale;
    const showLabels = scale >= 0.5;
    // When the board is smaller than the frame (desktop, or zoomed right out)
    // keep it centred; the margins are part of the scrollable area so nothing
    // can be scrolled out of reach.
    const padX = Math.max(0, (box.w - contentW) / 2);
    const padY = Math.max(0, (visibleHeight() - contentH) / 2);

    return (
      <div className="absolute inset-0 overflow-hidden bg-[#05070E]">
        <div
          ref={scrollerRef}
          data-photo-scroller
          dir="ltr"
          className="h-full w-full select-none overflow-auto"
          style={{
            touchAction: 'pan-x pan-y',
            overscrollBehavior: 'contain',
            scrollbarWidth: 'none',
          }}
          onClick={(e) => {
            if (!(e.target as HTMLElement).closest?.('[data-hotspot]')) onBackgroundTap?.();
          }}
        >
          <div
            style={{
              position: 'relative',
              width: contentW,
              height: contentH,
              marginLeft: padX,
              marginTop: padY,
            }}
          >
            <img
              ref={imgRef}
              data-photo-img
              src={side.src}
              alt="صورة اللوحة"
              draggable={false}
              onError={() =>
                reportZoom(
                  'img-error',
                  () => photoSnapshot(scrollerRef.current, imgRef.current, scaleRef.current),
                  true
                )
              }
              style={{
                display: 'block',
                width: '100%',
                height: '100%',
                userSelect: 'none',
              }}
            />

            {path?.self && path.nodes.length > 0 && (
              <svg
                className="pointer-events-none absolute inset-0 z-[5]"
                width={contentW}
                height={contentH}
                aria-hidden="true"
              >
                {path.nodes.map((n) => (
                  <line
                    key={n.designator}
                    x1={path.self!.x * scale}
                    y1={path.self!.y * scale}
                    x2={n.x * scale}
                    y2={n.y * scale}
                    stroke="#38e8ff"
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    opacity={0.9}
                  />
                ))}
              </svg>
            )}

            {side.hotspots.map((spot) => {
              const active = selectedDesignator === spot.designator;
              const linked = !active && !!path?.nodes.some((n) => n.designator === spot.designator);
              return (
                <button
                  key={spot.designator}
                  type="button"
                  data-hotspot
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(spot.designator);
                  }}
                  className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full outline-none"
                  style={{ left: spot.x * scale, top: spot.y * scale }}
                  aria-label={`${spot.designator} — ${spot.ar}`}
                >
                  <span
                    className={`block rounded-full border-2 transition ${
                      active
                        ? 'h-[22px] w-[22px] border-white bg-[#ff3d9a] shadow-[0_0_0_6px_rgba(255,61,154,0.28)]'
                        : linked
                          ? 'h-[18px] w-[18px] border-white bg-[#38e8ff] shadow-[0_0_0_5px_rgba(56,232,255,0.25)]'
                          : 'h-[16px] w-[16px] border-[#ffd166] bg-[#0b1220]/80 hover:bg-[#ffd166]/70'
                    }`}
                  />
                  {(showLabels || active) && (
                    <span
                      className={`whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                        active
                          ? 'bg-[#ff3d9a] text-white'
                          : linked
                            ? 'bg-[#38e8ff] text-[#04212b]'
                            : 'bg-black/70 text-[#ffe9b0]'
                      }`}
                      dir="ltr"
                    >
                      {spot.designator}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-black/55 px-2 py-1 text-[10px] font-semibold text-white/70">
          صورة اللوحة الأصلية من دليل الصيانة · اسحب للتحريك، اقرص للتكبير
        </div>
      </div>
    );
  }
);
