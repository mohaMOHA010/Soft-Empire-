import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Minus, Plus, X } from 'lucide-react';
import type { GuideFigure as GuideFigureType } from '../../types/guide';

/**
 * Figure with a lightbox. Board photos and service-manual flow charts are read
 * by zooming, so the overlay supports wheel zoom, drag pan, double-click zoom
 * and stepping through the figures of the same topic.
 */
export function GuideFigure({
  figures,
  index,
}: {
  figures: GuideFigureType[];
  index: number;
}) {
  const [open, setOpen] = useState(false);
  if (!figures.length) return null;
  const fig = figures[Math.min(index, figures.length - 1)];
  // Portrait figures (service-manual flow charts) need real height to be readable
  // before zooming; landscape board photos stay capped.
  const portrait = Boolean(fig.h && fig.w && fig.h > fig.w);
  return (
    <>
      <figure className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group relative block w-full cursor-zoom-in bg-[var(--surface-muted)]"
          aria-label={`تكبير الصورة: ${fig.caption}`}
        >
          <img
            src={fig.src}
            alt={fig.caption}
            loading="lazy"
            className={`mx-auto block w-auto max-w-full object-contain transition group-hover:opacity-95 ${
              portrait ? 'max-h-[46rem]' : 'max-h-[26rem]'
            }`}
          />
          <span className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-lg bg-[var(--brand-dark)]/85 px-2 py-1 text-[10px] font-bold text-[var(--on-dark)] opacity-0 transition group-hover:opacity-100">
            <Maximize2 className="h-3 w-3" />
            تكبير
          </span>
        </button>
        <figcaption className="border-t border-[var(--divider)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-faint)] sm:text-xs">
          {fig.caption}
        </figcaption>
      </figure>
      {open && (
        <GuideLightbox
          figures={figures}
          startIndex={index}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function GuideLightbox({
  figures,
  startIndex,
  onClose,
}: {
  figures: GuideFigureType[];
  startIndex: number;
  onClose: () => void;
}) {
  const [idx, setIdx] = useState(startIndex);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const fig = figures[idx];

  const reset = useCallback(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  const step = useCallback(
    (dir: number) => {
      setIdx((current) => {
        const next = (current + dir + figures.length) % figures.length;
        return next;
      });
      reset();
    },
    [figures.length, reset]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') step(-1);
      if (e.key === 'ArrowLeft') step(1);
      if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(4, z + 0.5));
      if (e.key === '-') setZoom((z) => Math.max(1, z - 0.5));
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, step]);

  return (
    <div
      className="fixed inset-0 z-[80] flex flex-col bg-[#04100D]/92 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={fig.caption}
      onClick={onClose}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0 text-xs font-semibold text-[var(--on-dark-muted)] sm:text-sm">
          <span className="truncate">{fig.caption}</span>
          {figures.length > 1 && (
            <span className="ms-2 font-mono text-[11px] text-[var(--on-dark-muted)]/70">
              {idx + 1}/{figures.length}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, z - 0.5))}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:bg-white/20"
            aria-label="تصغير"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-12 text-center font-mono text-[11px] text-white/80">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, z + 0.5))}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:bg-white/20"
            aria-label="تكبير"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="ms-1 flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:bg-white/20"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        className="relative flex flex-1 items-center justify-center overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => {
          e.preventDefault();
          setZoom((z) =>
            Math.min(4, Math.max(1, z + (e.deltaY < 0 ? 0.25 : -0.25)))
          );
        }}
        onPointerDown={(e) => {
          if (zoom === 1) return;
          drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          setOffset({
            x: drag.current.ox + (e.clientX - drag.current.x),
            y: drag.current.oy + (e.clientY - drag.current.y),
          });
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        {figures.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => step(-1)}
              className="absolute right-2 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white transition hover:bg-black/60"
              aria-label="الصورة السابقة"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              className="absolute left-2 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white transition hover:bg-black/60"
              aria-label="الصورة التالية"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          </>
        )}
        <img
          src={fig.src}
          alt={fig.caption}
          draggable={false}
          onDoubleClick={() => {
            if (zoom > 1) reset();
            else setZoom(2);
          }}
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
            cursor: zoom > 1 ? 'grab' : 'zoom-in',
          }}
          className="max-h-full max-w-full select-none object-contain transition-transform duration-100"
        />
      </div>
      <p className="px-4 pb-3 text-center text-[11px] text-[var(--on-dark-muted)]/70">
        عجلة الماوس أو + / − للتكبير · اسحب للتحريك · دبل كليك للتكبير السريع
      </p>
    </div>
  );
}
