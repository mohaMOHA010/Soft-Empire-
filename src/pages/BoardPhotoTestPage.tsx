import { useEffect, useRef, useState } from 'react';
import { photoSnapshot, reportZoom } from '../lib/zoomDiag';

const SRC = '/assets/boardviews/a12/pba-top.webp';
const W = 978;
const H = 720;
const MIN = 0.3;
const MAX = 4;

/**
 * Stripped test page: the A12 top board photo inside a plain scroll container,
 * with no viewer shell, no toolbar, no markers and no guide data. Its only job
 * is to separate "our viewer breaks on this phone" from "this phone cannot show
 * this image when zoomed".
 */
export function BoardPhotoTestPage() {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [scale, setScale] = useState(1);
  const [readout, setReadout] = useState('');

  const zoomTo = (next: number) => {
    const el = scrollerRef.current;
    const clamped = Math.max(MIN, Math.min(MAX, next));
    if (el) {
      const cx = el.scrollLeft + el.clientWidth / 2;
      const cy = el.scrollTop + el.clientHeight / 2;
      const k = clamped / scale;
      requestAnimationFrame(() => {
        el.scrollLeft = cx * k - el.clientWidth / 2;
        el.scrollTop = cy * k - el.clientHeight / 2;
      });
    }
    setScale(clamped);
  };

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow, noarchive';
    document.head.appendChild(meta);
    return () => {
      meta.remove();
    };
  }, []);

  // Heartbeat: proves whether the page is still running while the screen is black.
  useEffect(() => {
    const beat = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      reportZoom('heartbeat', () =>
        photoSnapshot(scrollerRef.current, imgRef.current, scale)
      );
    }, 5000);
    return () => window.clearInterval(beat);
  }, [scale]);

  useEffect(() => {
    reportZoom('test-page', () =>
      photoSnapshot(scrollerRef.current, imgRef.current, scale)
    );
    const t = window.setInterval(() => {
      const el = scrollerRef.current;
      const img = imgRef.current;
      const vv = window.visualViewport;
      setReadout(
        [
          `zoom ${scale.toFixed(2)}`,
          `scroll ${el ? `${el.scrollLeft}/${el.scrollWidth}/${el.clientWidth}` : '-'}`,
          `img ${img ? `${img.complete ? 'ok' : 'loading'} ${img.naturalWidth}x${img.naturalHeight}` : '-'}`,
          `vv ${vv ? vv.scale.toFixed(2) : '-'}`,
          `dpr ${window.devicePixelRatio}`,
        ].join(' · ')
      );
    }, 500);
    return () => window.clearInterval(t);
  }, [scale]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const spread = (t: TouchList) =>
      Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    let start: { dist: number; scale: number } | null = null;
    const onStart = (e: TouchEvent) => {
      if (e.touches.length === 2) start = { dist: spread(e.touches), scale };
    };
    const onMove = (e: TouchEvent) => {
      if (!start || e.touches.length < 2) return;
      e.preventDefault();
      const d = spread(e.touches);
      if (!start.dist || !d) return;
      zoomTo(start.scale * (d / start.dist));
    };
    const onEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) start = null;
    };
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, [scale]);

  return (
    <div className="flex h-[100dvh] w-full flex-col bg-[#05070E] text-white">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
        <span className="text-xs font-bold">اختبار صورة اللوحة فقط</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="تصغير"
            onClick={() => zoomTo(scale / 1.4)}
            className="h-10 w-10 rounded-xl border border-white/20 bg-white/10 text-lg font-bold"
          >
            −
          </button>
          <button
            type="button"
            aria-label="تكبير"
            onClick={() => zoomTo(scale * 1.4)}
            className="h-10 w-10 rounded-xl border border-white/20 bg-white/10 text-lg font-bold"
          >
            +
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        dir="ltr"
        className="flex-1 overflow-auto"
        style={{ touchAction: 'pan-x pan-y', overscrollBehavior: 'contain' }}
      >
        <div
          style={{
            position: 'relative',
            width: W * scale,
            height: H * scale,
            margin: 'auto',
          }}
        >
          <img
            ref={imgRef}
            src={SRC}
            alt="A12 top"
            draggable={false}
            onError={() =>
              reportZoom(
                'test-img-error',
                () => photoSnapshot(scrollerRef.current, imgRef.current, scale),
                true
              )
            }
            style={{ display: 'block', width: '100%', height: '100%' }}
          />
        </div>
      </div>

      <div className="border-t border-white/10 px-3 py-2 text-[10px] font-mono text-white/70">
        {readout}
      </div>
    </div>
  );
}
