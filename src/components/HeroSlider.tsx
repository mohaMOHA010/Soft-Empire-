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
    desktop: 'https://files.catbox.moe/rnkrjl.png',
    mobile: 'https://files.catbox.moe/0ygk4w.png',
    alt: 'Soft Empire إمبراطورية السوفت – تدريب صيانة الموبايل والسوفت وير والسيرفرات',
  },
  {
    id: 2,
    desktop: 'https://files.catbox.moe/8sn6hm.png',
    mobile: 'https://files.catbox.moe/zihkhm.png',
    alt: 'خدمات السوفت وير وفك الشفرات وتفعيل الأدوات في Soft Empire',
  },
  {
    id: 3,
    desktop: 'https://files.catbox.moe/ia6sto.png',
    mobile: 'https://files.catbox.moe/k9ix19.png',
    alt: 'كورسات صيانة الهواتف أونلاين وأوفلاين في معامل Soft Empire',
  },
  {
    id: 4,
    desktop: 'https://files.catbox.moe/peyy15.png',
    mobile: 'https://files.catbox.moe/mfoix3.png',
    alt: 'مكتبة مخططات البورد فيو وتشخيص أعطال الهارد وير في Soft Empire',
  },
  {
    id: 5,
    desktop: 'https://files.catbox.moe/8fakux.png',
    mobile: 'https://files.catbox.moe/vvf9ps.png',
    alt: 'سيرفرات الهواتف المحمولة والطلب المباشر في Soft Empire',
  },
  {
    id: 6,
    desktop: 'https://files.catbox.moe/0cvk2a.jpg',
    mobile: 'https://files.catbox.moe/0ssqq3.jpg',
    alt: 'شعار Soft Empire: تاج ذهبي فوق حرفي SE بالفضي والأزرق، وكلمة SOFT EMPIRE بخط أبيض وذهبي، وعلى اليسار هاتف أبيض بثلاث كاميرات وعلى اليمين مجسم أندرويد أخضر بنظارة شمسية، وحلقة كهرباء زرقاء حول الشعار مع عبارة عالم التقنية بين يديك',
  },
];

const AUTO_ADVANCE_MS = 5000;
const RESUME_DELAY_MS = 4000;

export function HeroSlider() {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [activeIndex, setActiveIndex] = useState(0);
  const [previousIndex, setPreviousIndex] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);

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

  const handleMouseEnter = () => {
    isHoveredRef.current = true;
    clearResumeTimer();
    setIsPaused(true);
  };

  const handleMouseLeave = () => {
    isHoveredRef.current = false;
    scheduleResume();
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
      aria-label="معرض بنرات Soft Empire الرئيسي"
      onMouseLeave={handleMouseLeave}
      className="relative w-full overflow-hidden border-b border-[var(--divider)] bg-[var(--bg)] py-4 sm:py-6"
    >
      <div className="relative mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        <div
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          style={{ touchAction: 'pan-y' }}
          className="relative aspect-[2/1] w-full overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--brand-dark)] shadow-[var(--shadow)] select-none"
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

          <button
            type="button"
            onClick={() => handleArrowClick('prev')}
            aria-label="السلايد السابق"
            className="hidden md:flex cursor-pointer absolute right-4 top-1/2 z-20 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow)] hover:border-[var(--brand)] hover:text-[var(--link-and-active)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => handleArrowClick('next')}
            aria-label="السلايد التالي"
            className="hidden md:flex cursor-pointer absolute left-4 top-1/2 z-20 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow)] hover:border-[var(--brand)] hover:text-[var(--link-and-active)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div
            role="tablist"
            aria-label="التنقل بين الشرائح"
            className="absolute bottom-3 sm:bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/15 bg-[#07100E]/80 px-2.5 py-1"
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
                        ? 'w-5 bg-[var(--accent)]'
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
