import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useReducedMotion } from 'motion/react';

interface HeroSlide {
  id: number;
  desktop: string;
  mobile: string;
  alt: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 1,
    desktop: 'https://i.img402.dev/8qcdpvr3an.png',
    mobile: 'https://i.img402.dev/sl129grf5r.png',
    alt: 'Soft Empire إمبراطورية السوفت – تدريب صيانة الموبايل والسوفت وير والسيرفرات',
  },
  {
    id: 2,
    desktop: 'https://i.img402.dev/h5sbhpbir9.png',
    mobile: 'https://i.img402.dev/q0jmf3g3od.png',
    alt: 'خدمات السوفت وير وفك الشفرات وتفعيل الأدوات في Soft Empire',
  },
  {
    id: 3,
    desktop: 'https://files.catbox.moe/n6ld6j.png',
    mobile: 'https://files.catbox.moe/x98zuq.png',
    alt: 'كورسات صيانة الهواتف أونلاين وأوفلاين في معامل Soft Empire',
  },
  {
    id: 4,
    desktop: 'https://i.img402.dev/mtp1y5a4ga.png',
    mobile: 'https://i.img402.dev/u51bt4yh75.png',
    alt: 'مكتبة مخططات البورد فيو وتشخيص أعطال الهارد وير في Soft Empire',
  },
  {
    id: 5,
    desktop: 'https://files.catbox.moe/og07ym.png',
    mobile: 'https://files.catbox.moe/93vrxm.png',
    alt: 'سيرفرات الهواتف المحمولة والطلب المباشر في Soft Empire',
  },
];

const AUTO_ADVANCE_MS = 5000;
const RESUME_DELAY_MS = 4000;

interface Particle {
  bx: number;
  by: number;
  orbitR: number;
  angle: number;
  speed: number;
  size: number;
  alpha: number;
  ox: number;
  oy: number;
}

export function HeroSlider() {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [activeIndex, setActiveIndex] = useState(0);
  const [previousIndex, setPreviousIndex] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  const containerRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -9999,
    y: -9999,
    active: false,
  });

  const resumeTimerRef = useRef<number | null>(null);
  const prevClearTimerRef = useRef<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const isHoveredRef = useRef(false);

  const clearResumeTimer = () => {
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
  };

  const scheduleResume = useCallback(() => {
    clearResumeTimer();
    resumeTimerRef.current = window.setTimeout(() => {
      if (!isHoveredRef.current) {
        setIsPaused(false);
      }
    }, RESUME_DELAY_MS);
  }, []);

  const goToSlide = useCallback((targetIndex: number) => {
    setActiveIndex((current) => {
      const normalized =
        ((targetIndex % HERO_SLIDES.length) + HERO_SLIDES.length) %
        HERO_SLIDES.length;
      if (normalized === current) return current;
      setPreviousIndex(current);
      if (prevClearTimerRef.current !== null) {
        window.clearTimeout(prevClearTimerRef.current);
      }
      prevClearTimerRef.current = window.setTimeout(() => {
        setPreviousIndex(null);
      }, 750);
      return normalized;
    });
  }, []);

  const goNext = useCallback(() => {
    goToSlide(activeIndex + 1);
  }, [activeIndex, goToSlide]);

  const goPrev = useCallback(() => {
    goToSlide(activeIndex - 1);
  }, [activeIndex, goToSlide]);

  // Autoplay every 5 seconds unless paused or tab hidden
  useEffect(() => {
    if (isPaused) return;

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setActiveIndex((current) => {
          const next = (current + 1) % HERO_SLIDES.length;
          setPreviousIndex(current);
          if (prevClearTimerRef.current !== null) {
            window.clearTimeout(prevClearTimerRef.current);
          }
          prevClearTimerRef.current = window.setTimeout(() => {
            setPreviousIndex(null);
          }, 750);
          return next;
        });
      }
    }, AUTO_ADVANCE_MS);

    return () => window.clearInterval(timer);
  }, [isPaused]);

  useEffect(() => {
    return () => {
      clearResumeTimer();
      if (prevClearTimerRef.current !== null) {
        window.clearTimeout(prevClearTimerRef.current);
      }
    };
  }, []);

  // Animated Canvas Particles behind the slider
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let particles: Particle[] = [];
    let rafId: number | null = null;
    let lastTime = performance.now();
    let isVisibleInViewport = true;

    const createParticles = (w: number, h: number): Particle[] => {
      const count = w < 640 ? 28 : 44;
      const list: Particle[] = [];
      for (let i = 0; i < count; i += 1) {
        list.push({
          bx: Math.random() * w,
          by: Math.random() * h,
          orbitR: 8 + Math.random() * 18,
          angle: Math.random() * Math.PI * 2,
          speed: (0.00025 + Math.random() * 0.00045) * (i % 2 === 0 ? 1 : -1),
          size: 1.2 + Math.random() * 1.4,
          alpha: 0.35 + Math.random() * 0.45,
          ox: 0,
          oy: 0,
        });
      }
      return list;
    };

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = createParticles(width, height);
    };

    const drawStaticFrame = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        const px = p.bx + Math.cos(p.angle) * p.orbitR;
        const py = p.by + Math.sin(p.angle) * p.orbitR;
        const verticalFade = Math.max(0, 1 - py / Math.max(1, height));
        const alpha = p.alpha * verticalFade;
        if (alpha <= 0.01) continue;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(125, 211, 252, ${alpha.toFixed(3)})`;
        ctx.fill();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(50, now - lastTime);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);
      const pointer = pointerRef.current;
      const repelRadius = 130;

      for (const p of particles) {
        p.angle += p.speed * dt;
        const baseX = p.bx + Math.cos(p.angle) * p.orbitR;
        const baseY = p.by + Math.sin(p.angle) * p.orbitR;

        let targetOx = 0;
        let targetOy = 0;
        if (pointer.active) {
          const dx = baseX - pointer.x;
          const dy = baseY - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.5 && dist < repelRadius) {
            const strength = ((repelRadius - dist) / repelRadius) * 28;
            targetOx = (dx / dist) * strength;
            targetOy = (dy / dist) * strength;
          }
        }

        p.ox += (targetOx - p.ox) * 0.1;
        p.oy += (targetOy - p.oy) * 0.1;

        const px = baseX + p.ox;
        const py = baseY + p.oy;

        // Fade dots out toward the bottom edge
        const verticalFade = Math.max(0, 1 - Math.max(0, py) / Math.max(1, height));
        const alpha = p.alpha * verticalFade;
        if (alpha <= 0.01) continue;

        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(125, 211, 252, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      if (
        !prefersReducedMotion &&
        isVisibleInViewport &&
        document.visibilityState === 'visible'
      ) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const startLoop = () => {
      if (prefersReducedMotion) {
        drawStaticFrame();
        return;
      }
      if (
        rafId === null &&
        isVisibleInViewport &&
        document.visibilityState === 'visible'
      ) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    resize();
    startLoop();

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (prefersReducedMotion) drawStaticFrame();
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisibleInViewport = entries.some((e) => e.isIntersecting);
        if (isVisibleInViewport) startLoop();
        else stopLoop();
      },
      { threshold: 0.01 }
    );
    intersectionObserver.observe(container);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        stopLoop();
      } else {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      stopLoop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [prefersReducedMotion]);

  const handleMouseEnter = () => {
    isHoveredRef.current = true;
    clearResumeTimer();
    setIsPaused(true);
  };

  const handleMouseLeave = () => {
    isHoveredRef.current = false;
    pointerRef.current.active = false;
    scheduleResume();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || prefersReducedMotion) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    };
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    clearResumeTimer();
    setIsPaused(true);
    if (e.touches.length === 1) {
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartRef.current && e.changedTouches.length === 1) {
      const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
      const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) {
          goNext();
        } else {
          goPrev();
        }
      }
    }
    touchStartRef.current = null;
    scheduleResume();
  };

  const handleArrowClick = (dir: 'prev' | 'next') => {
    setIsPaused(true);
    if (dir === 'next') goNext();
    else goPrev();
    scheduleResume();
  };

  const handleDotClick = (idx: number) => {
    setIsPaused(true);
    goToSlide(idx);
    scheduleResume();
  };

  return (
    <section
      ref={containerRef}
      aria-label="معرض بنرات Soft Empire الرئيسي"
      onPointerMove={handlePointerMove}
      onPointerLeave={handleMouseLeave}
      className="relative w-full overflow-hidden border-b border-sky-400/10 bg-[#0A0E1A] py-4 sm:py-6"
    >
      {/* Animated Canvas Dots Backdrop */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Slider Frame (24px radius, 2:1 aspect ratio, full width inside edge padding or full width) */}
      <div className="relative mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        <div
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          style={{ touchAction: 'pan-y' }}
          className="relative aspect-[2/1] w-full overflow-hidden rounded-[24px] border border-sky-400/20 bg-[#0D1324] shadow-[0_24px_64px_-20px_rgba(47,107,255,0.35)] select-none"
        >
          {HERO_SLIDES.map((slide, idx) => {
            const isActive = idx === activeIndex;
            const isFadingOut = idx === previousIndex;
            const shouldZoom = isActive && !prefersReducedMotion;
            const holdZoom = isFadingOut && !prefersReducedMotion;

            return (
              <div
                key={slide.id}
                aria-hidden={!isActive}
                className={`absolute inset-0 ${
                  prefersReducedMotion
                    ? ''
                    : 'transition-opacity duration-700 ease-in-out'
                } ${
                  isActive
                    ? 'opacity-100 z-10'
                    : isFadingOut
                      ? 'opacity-0 z-0'
                      : 'opacity-0 z-0 pointer-events-none'
                }`}
              >
                <picture className="block h-full w-full">
                  <source media="(min-width: 768px)" srcSet={slide.desktop} />
                  <source media="(max-width: 767px)" srcSet={slide.mobile} />
                  <img
                    src={slide.desktop}
                    alt={slide.alt}
                    loading={idx === 0 ? 'eager' : 'lazy'}
                    decoding={idx === 0 ? 'sync' : 'async'}
                    fetchPriority={idx === 0 ? 'high' : undefined}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    style={
                      holdZoom ? { transform: 'scale(1.04)' } : undefined
                    }
                    className={`block h-full w-full object-cover ${
                      shouldZoom ? 'hero-slide-zoom' : ''
                    }`}
                  />
                </picture>
              </div>
            );
          })}

          {/* Desktop Navigation Arrows ONLY */}
          <button
            type="button"
            onClick={() => handleArrowClick('prev')}
            aria-label="السلايد السابق"
            className="hidden md:flex cursor-pointer absolute right-4 top-1/2 z-20 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#0A0E1A]/65 text-white backdrop-blur-md hover:border-cyan-400/60 hover:bg-[#0A0E1A]/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => handleArrowClick('next')}
            aria-label="السلايد التالي"
            className="hidden md:flex cursor-pointer absolute left-4 top-1/2 z-20 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#0A0E1A]/65 text-white backdrop-blur-md hover:border-cyan-400/60 hover:bg-[#0A0E1A]/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          {/* Bottom-Center Pagination Dots */}
          <div
            role="tablist"
            aria-label="التنقل بين الشرائح"
            className="absolute bottom-3 sm:bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/10 bg-[#0A0E1A]/55 px-2.5 py-1 backdrop-blur-md"
          >
            {HERO_SLIDES.map((slide, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`الانتقال إلى السلايد ${idx + 1}`}
                  onClick={() => handleDotClick(idx)}
                  className="cursor-pointer flex h-6 w-6 items-center justify-center focus-visible:outline-none"
                >
                  <span
                    className={`block h-2 rounded-full transition-all duration-300 ${
                      active
                        ? 'w-5 bg-cyan-300'
                        : 'w-2 bg-white/45 hover:bg-white/80'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
