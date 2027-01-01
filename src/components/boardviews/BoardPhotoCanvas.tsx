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
 * The manual photograph is 978px wide, so anything past ~3x is pure
 * interpolation. The cap also keeps the painted board small: every pixel of
 * extra scale is raster the phone's GPU has to allocate, and Android Chrome
 * stops painting the page when that allocation fails (the black screen).
 */
const MAX_SCALE = 3;

/**
 * Photo-first board map: the service manual's own PBA photograph, pannable and
 * zoomable, with a tappable marker on every designator the manual annotates.
 *
 * Markers live in screen space (not inside the transformed layer) so they stay
 * the same size at any zoom and never blur.
 */
export const BoardPhotoCanvas = forwardRef<BoardPhotoCanvasHandle, Props>(
  function BoardPhotoCanvas(
    { side, bottomInset = 0, selectedDesignator, onSelect, onBackgroundTap, path },
    ref
  ) {
    const stageRef = useRef<HTMLDivElement | null>(null);
    const [stage, setStage] = useState({ w: 0, h: 0 });
    const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
    const viewRef = useRef(view);
    viewRef.current = view;
    const pointers = useRef<Map<number, { x: number; y: number }>>(new Map());
    const pinch = useRef<{ dist: number; scale: number; cx: number; cy: number } | null>(null);
    const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);

    const visibleHeight = useCallback(() => Math.max(120, stage.h - bottomInset), [stage.h, bottomInset]);

    const fit = useCallback(() => {
      if (!stage.w || !stage.h) return;
      const vh = visibleHeight();
      const pad = stage.w < 560 ? 8 : 28;
      const contain = Math.min((stage.w - pad * 2) / side.w, (vh - pad * 2) / side.h);
      // A board is wider than a phone is tall. Fitting the whole width would
      // leave the board a letterboxed strip, so on a narrow screen fill the
      // height and let the technician pan sideways.
      const landscape = side.w / side.h > 1.05;
      const scale = stage.w < 560 && landscape ? ((vh - pad * 2) / side.h) * 0.92 : contain;
      const s = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale));
      setView({
        scale: s,
        x: (stage.w - side.w * s) / 2,
        y: (vh - side.h * s) / 2,
      });
    }, [stage.w, stage.h, side.w, side.h, visibleHeight]);

    useLayoutEffect(() => {
      const el = stageRef.current;
      if (!el) return;
      const measure = () => setStage({ w: el.clientWidth, h: el.clientHeight });
      measure();
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    // Re-fit whenever the image or the stage changes.
    useEffect(() => {
      fit();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [side.src, stage.w, stage.h]);

    const clampPan = useCallback(
      (next: { scale: number; x: number; y: number }) => {
        const vh = visibleHeight();
        const w = side.w * next.scale;
        const h = side.h * next.scale;
        const marginX = Math.min(stage.w, w) * 0.5;
        const marginY = Math.min(vh, h) * 0.5;
        const minX = Math.min(stage.w - w, 0) - marginX * 0;
        const maxX = Math.max(stage.w - w, 0) + marginX * 0;
        if (![next.scale, next.x, next.y].every(Number.isFinite)) {
          return { scale: next.scale, x: next.x, y: next.y };
        }
        return {
          scale: next.scale,
          x: Math.min(Math.max(next.x, minX - marginX), maxX + marginX),
          y: Math.min(Math.max(next.y, -h + marginY), vh - marginY),
        };
      },
      [stage.w, side.w, side.h, visibleHeight]
    );

    const zoomAt = useCallback(
      (factor: number, cx: number, cy: number) => {
        setView((prev) => {
          const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, prev.scale * factor));
          if (!Number.isFinite(nextScale) || !Number.isFinite(prev.scale) || prev.scale <= 0) return prev;
          const k = nextScale / prev.scale;
          const next = clampPan({
            scale: nextScale,
            x: cx - (cx - prev.x) * k,
            y: cy - (cy - prev.y) * k,
          });
          // A degenerate gesture (zero finger distance, lost pointer) can produce
          // a non-finite view; keep the last good one instead of blanking the board.
          return [next.scale, next.x, next.y].every(Number.isFinite) ? next : prev;
        });
      },
      [clampPan]
    );

    const focusDesignator = useCallback(
      (designator: string) => {
        const spot = side.hotspots.find((h) => h.designator === designator);
        if (!spot || !stage.w) return;
        const vh = visibleHeight();
        // The manual photograph is 978px wide, so pushing past ~1.3x just
        // magnifies blur. Keep the part readable and in view, no further.
        const scale = Math.max(viewRef.current.scale, stage.w < 560 ? 1.25 : 1.1);
        setView(
          clampPan({
            scale,
            x: stage.w / 2 - spot.x * scale,
            y: vh / 2 - spot.y * scale,
          })
        );
      },
      [side.hotspots, stage.w, visibleHeight, clampPan]
    );

    useImperativeHandle(
      ref,
      () => ({
        zoomIn: () => zoomAt(1.35, stage.w / 2, visibleHeight() / 2),
        zoomOut: () => zoomAt(1 / 1.35, stage.w / 2, visibleHeight() / 2),
        reset: fit,
        focusDesignator,
      }),
      [zoomAt, fit, focusDesignator, stage.w, visibleHeight]
    );

    // Keep the selected marker in the strip above the sheet.
    useEffect(() => {
      if (!selectedDesignator) return;
      const t = window.setTimeout(() => focusDesignator(selectedDesignator), 60);
      return () => window.clearTimeout(t);
    }, [selectedDesignator, focusDesignator]);

    const onWheel = (e: React.WheelEvent) => {
      e.preventDefault();
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return;
      zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - rect.left, e.clientY - rect.top);
    };

    const onPointerDown = (e: React.PointerEvent) => {
      // A pointer that already ended throws here on real devices, and the throw
      // would abort the whole handler and drop the gesture.
      try {
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      } catch {
        /* pointer already released */
      }
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.current.size === 2) {
        const [a, b] = Array.from(pointers.current.values());
        pinch.current = {
          dist: Math.hypot(a.x - b.x, a.y - b.y),
          scale: viewRef.current.scale,
          cx: (a.x + b.x) / 2,
          cy: (a.y + b.y) / 2,
        };
        drag.current = null;
      } else {
        drag.current = { x: e.clientX, y: e.clientY, vx: viewRef.current.x, vy: viewRef.current.y, moved: false };
      }
    };

    const onPointerMove = (e: React.PointerEvent) => {
      if (!pointers.current.has(e.pointerId)) return;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return;
      if (pinch.current && pointers.current.size >= 2) {
        const [a, b] = Array.from(pointers.current.values());
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const cx = (a.x + b.x) / 2 - rect.left;
        const cy = (a.y + b.y) / 2 - rect.top;
        const target = Math.max(MIN_SCALE, Math.min(MAX_SCALE, (pinch.current.scale * dist) / (pinch.current.dist || 1)));
        if (!Number.isFinite(target) || target <= 0) return;
        const k = target / viewRef.current.scale;
        setView((prev) => {
          const next = clampPan({ scale: target, x: cx - (cx - prev.x) * k, y: cy - (cy - prev.y) * k });
          return [next.scale, next.x, next.y].every(Number.isFinite) ? next : prev;
        });
        return;
      }
      if (drag.current) {
        const dx = e.clientX - drag.current.x;
        const dy = e.clientY - drag.current.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) drag.current.moved = true;
        setView((prev) => clampPan({ scale: prev.scale, x: drag.current!.vx + dx, y: drag.current!.vy + dy }));
      }
    };

    const endPointer = (e: React.PointerEvent) => {
      pointers.current.delete(e.pointerId);
      if (pointers.current.size < 2) pinch.current = null;
      const wasDrag = drag.current?.moved;
      drag.current = null;
      const target = e.target as HTMLElement | null;
      if (!wasDrag && !target?.closest?.('[data-hotspot]')) onBackgroundTap?.();
    };

    const scale = view.scale;
    const vh = visibleHeight();
    const showLabels = scale >= 0.5;

    return (
      <div
        ref={stageRef}
        className="absolute inset-0 overflow-hidden bg-[#05070E] touch-none select-none"
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
      >
        {/*
         * The photograph keeps its natural pixel size and is scaled only by the
         * CSS transform. Sizing the element itself (width = side.w * scale) grew
         * it to thousands of CSS pixels at high zoom, and iOS Safari stops
         * painting an image that large, so the board went blank on the phone
         * while every other layer stayed visible.
         */}
        <img
          src={side.src}
          alt="صورة اللوحة"
          draggable={false}
          width={side.w}
          height={side.h}
          className="pointer-events-none absolute origin-top-left"
          style={{
            left: 0,
            top: 0,
            width: side.w,
            height: side.h,
            maxWidth: 'none',
            maxHeight: 'none',
            transformOrigin: '0 0',
            transform: `translate(${view.x}px, ${view.y}px) scale(${scale})`,
          }}
        />

        {path?.self && path.nodes.length > 0 && (
          <svg
            className="pointer-events-none absolute inset-0 z-[5]"
            width={stage.w}
            height={vh}
            aria-hidden="true"
          >
            {path.nodes.map((n) => (
              <line
                key={n.designator}
                x1={view.x + path.self!.x * scale}
                y1={view.y + path.self!.y * scale}
                x2={view.x + n.x * scale}
                y2={view.y + n.y * scale}
                stroke="#38e8ff"
                strokeWidth={2}
                strokeDasharray="6 4"
                opacity={0.9}
              />
            ))}
          </svg>
        )}

        {side.hotspots.map((spot) => {
          const sx = view.x + spot.x * scale;
          const sy = view.y + spot.y * scale;
          if (sx < -60 || sy < -60 || sx > stage.w + 60 || sy > vh + 60) return null;
          const active = selectedDesignator === spot.designator;
          const linked = !active && !!path?.nodes.some((n) => n.designator === spot.designator);
          return (
            <button
              key={spot.designator}
              type="button"
              data-hotspot
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(spot.designator);
              }}
              className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full outline-none"
              style={{ left: sx, top: sy }}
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

        <div className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-black/55 px-2 py-1 text-[10px] font-semibold text-white/70">
          صورة اللوحة الأصلية من دليل الصيانة · اسحب للتحريك، اقرص للتكبير
        </div>
      </div>
    );
  }
);
