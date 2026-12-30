import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  FileText,
  History,
  Landmark,
  Maximize2,
  MessageCircle,
  Play,
  Receipt,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
  Warehouse,
  Wrench,
  X,
  Youtube,
  type LucideIcon,
} from 'lucide-react';
import { applySeoMetadata } from '../lib/seo';

interface HowItWorksPageProps {
  onNavigate: (path: string) => void;
}

interface TutorialItem {
  id: string;
  title: string;
  description?: string;
  videoId?: string;
  icon: LucideIcon;
  accentClass: string;
  comingSoon?: boolean;
}

const INTRO_VIDEO_ID = 'iDeUyNdO7A0';
const WHATSAPP_NUMBER = '201001676476';
const START_FREE_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
  'مرحبًا، أرغب في بدء تجربة سيستم إدارة محلات الموبايلات مجانًا.'
)}`;
const YOUTUBE_CHANNEL_URL =
  'https://www.youtube.com/results?search_query=Samphone+ERB';

const TUTORIAL_ITEMS: TutorialItem[] = [
  {
    id: 'pos-sales',
    title: 'المبيعات ونقطة البيع',
    description: 'طريقة تسجيل المبيعات وإصدار الفاتورة بسرعة من شاشة نقطة البيع.',
    videoId: '0l1XTY70RRo',
    icon: ShoppingCart,
    accentClass:
      'from-teal-500/18 to-emerald-500/10 text-teal-700 dark:text-teal-300 border-teal-500/25',
  },
  {
    id: 'inventory',
    title: 'المخزن',
    description: 'إضافة الأصناف ومتابعة الكميات والجرد اليومي بسهولة.',
    videoId: 'WNN6TC2HPT4',
    icon: Warehouse,
    accentClass:
      'from-sky-500/18 to-cyan-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25',
  },
  {
    id: 'customers',
    title: 'العملاء',
    description: 'حفظ بيانات كل عميل والرجوع لسجل معاملاته في ثوانٍ.',
    videoId: '4WtK7uo1YCg',
    icon: Users,
    accentClass:
      'from-emerald-500/18 to-teal-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  },
  {
    id: 'returns',
    title: 'المرتجعات والاستبدال',
    description: 'تسجيل المرتجع أو الاستبدال وتحديث المخزن والحساب تلقائيًا.',
    videoId: 'xtwgWfKlbf0',
    icon: RefreshCw,
    accentClass:
      'from-amber-500/20 to-orange-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25',
  },
  {
    id: 'suppliers',
    title: 'الموردين',
    description: 'إدارة حسابات الموردين ومتابعة التوريدات والمدفوعات.',
    videoId: 'uB3amfGte4U',
    icon: Truck,
    accentClass:
      'from-indigo-500/18 to-violet-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/25',
  },
  {
    id: 'maintenance',
    title: 'الصيانة وأوامر الشغل',
    icon: Wrench,
    accentClass: '',
    comingSoon: true,
  },
  {
    id: 'installments',
    title: 'التقسيط والأقساط',
    icon: CalendarClock,
    accentClass: '',
    comingSoon: true,
  },
  {
    id: 'wallets-treasury',
    title: 'المحافظ والخزينة',
    icon: Wallet,
    accentClass: '',
    comingSoon: true,
  },
  {
    id: 'credit-sales',
    title: 'الائتمان والبيع الآجل',
    icon: CreditCard,
    accentClass: '',
    comingSoon: true,
  },
  {
    id: 'debts',
    title: 'المديونيات',
    icon: Landmark,
    accentClass: '',
    comingSoon: true,
  },
  {
    id: 'activity-log',
    title: 'سجل الحركات',
    icon: History,
    accentClass: '',
    comingSoon: true,
  },
  {
    id: 'reports-profits',
    title: 'التقارير والأرباح',
    icon: BarChart3,
    accentClass: '',
    comingSoon: true,
  },
  {
    id: 'purchases',
    title: 'المشتريات',
    icon: ShoppingBag,
    accentClass: '',
    comingSoon: true,
  },
  {
    id: 'invoices',
    title: 'الفواتير',
    icon: Receipt,
    accentClass: '',
    comingSoon: true,
  },
];

interface SystemScreenshot {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  icon: LucideIcon;
}

const SYSTEM_SCREENSHOTS: SystemScreenshot[] = [
  {
    id: 'shot-sales',
    title: 'المبيعات ونقطة البيع',
    description: 'اختار الأصناف، اخصم، واطلع الفاتورة في ثواني.',
    imageUrl: 'https://samphone-shots.softe487.workers.dev/sales.png',
    icon: ShoppingCart,
  },
  {
    id: 'shot-inventory',
    title: 'المخزن وإدارة الأصناف',
    description: 'كل قطعة بعددها وقيمتها، وتنبيه لما الصنف يقرب يخلص.',
    imageUrl: 'https://samphone-shots.softe487.workers.dev/inventory.png',
    icon: Warehouse,
  },
  {
    id: 'shot-customers',
    title: 'العملاء',
    description: 'كل عميل وسجله ومديونيته في مكان واحد.',
    imageUrl: 'https://samphone-shots.softe487.workers.dev/customers.png',
    icon: Users,
  },
  {
    id: 'shot-returns',
    title: 'المرتجعات والاستبدال',
    description: 'ارجّع أو استبدل من غير ما تلخبط المخزن أو الخزينة.',
    imageUrl: 'https://samphone-shots.softe487.workers.dev/returns.png',
    icon: RefreshCw,
  },
  {
    id: 'shot-suppliers',
    title: 'الموردين',
    description: 'موردينك ومستحقاتهم وحساب كل واحد فيهم.',
    imageUrl: 'https://samphone-shots.softe487.workers.dev/suppliers.png',
    icon: Truck,
  },
  {
    id: 'shot-maintenance',
    title: 'الصيانة',
    description: 'استلم الجهاز، تابع حالته، وسلّمه للعميل.',
    imageUrl: 'https://samphone-shots.softe487.workers.dev/maintenance.png',
    icon: Wrench,
  },
  {
    id: 'shot-installments',
    title: 'التقسيط',
    description: 'خطة تقسيط واضحة بقسط شهري ومتبقي محسوب.',
    imageUrl: 'https://samphone-shots.softe487.workers.dev/installments.png',
    icon: CalendarClock,
  },
  {
    id: 'shot-treasury',
    title: 'الكاش والمحافظ',
    description: 'التدفق المالي بتاعك يوم بيوم.',
    imageUrl: 'https://samphone-shots.softe487.workers.dev/treasury.png',
    icon: Wallet,
  },
  {
    id: 'shot-credit',
    title: 'البيع الآجل',
    description: 'اللي اتباع آجل مسجّل ومتابع.',
    imageUrl: 'https://samphone-shots.softe487.workers.dev/credit.png',
    icon: CreditCard,
  },
  {
    id: 'shot-debts',
    title: 'الديون والمستحقات',
    description: 'مين له ومين عليه، والفرق بينهم في رقم واحد.',
    imageUrl: 'https://samphone-shots.softe487.workers.dev/debts.png',
    icon: Landmark,
  },
  {
    id: 'shot-activity',
    title: 'سجل المعاملات',
    description: 'كل حركة حصلت في المحل مسجّلة بالتاريخ.',
    imageUrl: 'https://samphone-shots.softe487.workers.dev/activity.png',
    icon: History,
  },
  {
    id: 'shot-reports',
    title: 'الفواتير والتقارير',
    description: 'تقارير جاهزة بدل الحساب بالورقة والقلم.',
    imageUrl: 'https://samphone-shots.softe487.workers.dev/reports.png',
    icon: BarChart3,
  },
];

function ScreenshotCard({
  shot,
  onOpen,
}: {
  shot: SystemScreenshot;
  onOpen: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const Icon = shot.icon;

  return (
    <article className="group flex flex-col rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 shadow-[var(--shadow)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--brand)]/60">
      <div className="mb-4 text-right px-0.5">
        <div className="flex items-center gap-2.5">
          <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--link-and-active)] border border-[var(--border)]">
            <Icon className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
          </div>
          <h3 className="text-lg sm:text-xl font-extrabold text-[var(--ink)] leading-snug">
            {shot.title}
          </h3>
        </div>
        <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
          {shot.description}
        </p>
      </div>

      <button
        type="button"
        onClick={onOpen}
        aria-label={`تكبير صورة ${shot.title}`}
        className="relative block w-full cursor-zoom-in overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
      >
        <div className="relative aspect-[1020/575] w-full overflow-hidden">
          {!failed ? (
            <img
              src={shot.imageUrl}
              alt={shot.title}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
              className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 bg-gradient-to-br from-[#07191C] via-[#0B2D31] to-[#11424A] px-4 text-center text-white">
              <Icon className="h-9 w-9 text-[#5EEAD4]" strokeWidth={1.8} aria-hidden="true" />
              <span className="text-sm font-bold text-[#DCECE8]">{shot.title}</span>
            </div>
          )}

          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 left-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#07191C]/75 text-white opacity-90 sm:opacity-0 backdrop-blur-xs transition-opacity duration-200 group-hover:opacity-100"
          >
            <Maximize2 className="h-4 w-4" strokeWidth={2} />
          </span>
        </div>
      </button>
    </article>
  );
}

function getYoutubeEmbedUrl(videoId: string) {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(
    videoId
  )}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
}

function getYoutubeThumbnailUrl(videoId: string) {
  return `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;
}

function LazyShortPlayer({
  videoId,
  title,
  icon: Icon,
  isActive,
  onPlay,
  isHero = false,
}: {
  videoId: string;
  title: string;
  icon: LucideIcon;
  isActive: boolean;
  onPlay: () => void;
  isHero?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(isHero);
  const [thumbFailed, setThumbFailed] = useState(false);

  useEffect(() => {
    if (isHero || inView) return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [isHero, inView]);

  return (
    <div
      ref={containerRef}
      className="relative aspect-[9/16] w-full overflow-hidden rounded-[20px] bg-[#081C1F]"
    >
      {isActive ? (
        <iframe
          src={getYoutubeEmbedUrl(videoId)}
          title={title}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="h-full w-full border-0"
        />
      ) : (
        <button
          type="button"
          onClick={onPlay}
          aria-label={`تشغيل فيديو: ${title}`}
          className="group relative flex h-full w-full cursor-pointer items-center justify-center overflow-hidden bg-gradient-to-br from-[#07191C] via-[#0D3237] to-[#134D53] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451] focus-visible:ring-inset"
        >
          {inView && !thumbFailed ? (
            <img
              src={getYoutubeThumbnailUrl(videoId)}
              alt={`غلاف فيديو ${title}`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setThumbFailed(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 px-6 text-center">
              <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-[#5EEAD4]">
                <Icon className="h-8 w-8" strokeWidth={1.8} aria-hidden="true" />
              </div>
              <span className="text-sm font-bold text-[#DCECE8]">{title}</span>
            </div>
          )}

          {/* Contrast scrim for play control */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/15 transition-opacity duration-200 group-hover:from-black/55"
          />

          {/* Centered play button */}
          <span
            aria-hidden="true"
            className={`relative z-10 inline-flex items-center justify-center rounded-full bg-[#F5C451] text-[#0B1F1C] shadow-[0_12px_30px_rgba(0,0,0,0.45)] transition-transform duration-200 group-hover:scale-110 ${
              isHero ? 'h-20 w-20' : 'h-16 w-16'
            }`}
          >
            <Play
              className={`fill-current -translate-x-0.5 ${
                isHero ? 'h-8 w-8' : 'h-6 w-6'
              }`}
              aria-hidden="true"
            />
          </span>

          {/* Bottom hint text */}
          <span className="pointer-events-none absolute bottom-4 right-4 left-4 z-10 flex items-center justify-between text-xs font-bold text-white/95">
            <span>اضغط للتشغيل</span>
            <span className="inline-flex items-center gap-1 rounded-md bg-black/45 px-2 py-0.5 text-[11px] font-semibold backdrop-blur-xs">
              Shorts
            </span>
          </span>
        </button>
      )}
    </div>
  );
}

export function HowItWorksPage({ onNavigate }: HowItWorksPageProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    applySeoMetadata({
      title: 'شرح السيستم بالفيديو | Soft Empire (إمبراطورية السوفت)',
      description:
        'فيديوهات قصيرة عملية تشرح سيستم إدارة محلات الموبايلات خطوة بخطوة: المبيعات ونقطة البيع، المخزن، العملاء، المرتجعات، الموردين والمزيد.',
      path: '/how-it-works',
    });
  }, []);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((curr) =>
          curr === null ? null : (curr + 1) % SYSTEM_SCREENSHOTS.length
        );
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((curr) =>
          curr === null
            ? null
            : (curr - 1 + SYSTEM_SCREENSHOTS.length) % SYSTEM_SCREENSHOTS.length
        );
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxIndex]);

  const activeShot =
    lightboxIndex !== null ? SYSTEM_SCREENSHOTS[lightboxIndex] : null;

  const reveal = (delay = 0) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 16 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.15 },
          transition: { duration: 0.42, delay, ease: [0.16, 1, 0.3, 1] as const },
        };

  return (
    <div className="bg-[var(--bg)] text-[var(--ink)]">
      {/* Page Header */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#07191C] via-[#0B2D31] to-[#11424A] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-teal-400/18 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#F5C451]/14 blur-3xl"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="cursor-pointer inline-flex items-center gap-2 text-sm font-semibold text-[#C8E4DE] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5EEAD4] rounded-lg px-1 py-0.5"
            >
              <ArrowRight className="h-4 w-4 text-[#F5C451]" aria-hidden="true" />
              <span>العودة للرئيسية</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/shop-system')}
              className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/[0.08] px-4 py-2 text-xs sm:text-sm font-bold text-white transition-colors hover:bg-white/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451]"
            >
              <span>تعرّف على كل مميزات السيستم</span>
              <ArrowLeft className="h-4 w-4 text-[#F5C451]" aria-hidden="true" />
            </button>
          </div>

          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-bold text-[#F5C451]">فيديوهات الشرح العملية</p>
            <h1
              className="mt-2 text-3xl sm:text-5xl font-extrabold leading-[1.25] text-white"
              style={{ textWrap: 'balance' }}
            >
              شرح السيستم بالفيديو
            </h1>
            <p className="mt-4 text-base sm:text-lg leading-8 text-[#D0E2DE]">
              مقاطع قصيرة وسريعة تشوف فيها كل جزء من السيستم شغال فعليًا خطوة بخطوة.
            </p>

            <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5">
              <a
                href={START_FREE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex w-full sm:w-auto min-h-[52px] items-center justify-center gap-2.5 whitespace-nowrap rounded-2xl bg-[#F5C451] px-8 py-3 text-base font-extrabold text-[#0B1F1C] shadow-[0_12px_28px_-6px_rgba(245,196,81,0.5)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#FAD16B] hover:shadow-[0_16px_34px_-6px_rgba(245,196,81,0.68)] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B2D31]"
              >
                <span>ابدأ مجانًا</span>
                <ArrowLeft
                  className="h-5 w-5 transition-transform duration-200 group-hover:-translate-x-1"
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
              </a>

              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="cursor-pointer group inline-flex w-full sm:w-auto min-h-[52px] items-center justify-center gap-2.5 whitespace-nowrap rounded-2xl border border-white/30 bg-white/[0.08] px-8 py-3 text-base font-bold text-white backdrop-blur-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-white/60 hover:bg-white/[0.16] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B2D31]"
              >
                <MessageCircle
                  className="h-5 w-5 text-[#5EEAD4]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <span>تواصل معنا</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 1) Featured Intro Video Section */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <motion.div
          {...reveal()}
          className="relative overflow-hidden rounded-[28px] border border-[var(--border)] bg-gradient-to-br from-[#07191C] via-[#0B2D31] to-[#11424A] px-4 py-8 sm:px-10 sm:py-12 shadow-[0_24px_60px_-18px_rgba(7,25,28,0.42)]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -left-20 h-64 w-64 rounded-full bg-[#F5C451]/12 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -right-24 h-64 w-64 rounded-full bg-teal-400/18 blur-3xl"
          />

          <div className="relative z-10 flex flex-col items-center">
            <div className="w-full max-w-[360px] rounded-[24px] p-1.5 border border-white/15 bg-white/[0.06] shadow-2xl">
              <LazyShortPlayer
                videoId={INTRO_VIDEO_ID}
                title="فيديو تعريفي بسيستم إدارة محلات الموبايلات"
                icon={FileText}
                isActive={activeVideoId === INTRO_VIDEO_ID}
                onPlay={() => setActiveVideoId(INTRO_VIDEO_ID)}
                isHero
              />
            </div>

            <p className="mt-7 max-w-2xl text-center text-lg sm:text-2xl font-extrabold leading-relaxed text-white">
              المحل كله في شاشة واحدة — اتفرج على السيستم شغال.
            </p>
          </div>
        </motion.div>
      </section>

      {/* 2) Module Tutorials Grid */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8">
        <motion.div {...reveal()} className="mx-auto max-w-3xl text-center mb-10">
          <p className="text-sm font-bold text-[var(--link-and-active)]">شروح قصيرة ومباشرة</p>
          <h2
            className="mt-1.5 text-2xl sm:text-4xl font-extrabold text-[var(--ink)]"
            style={{ textWrap: 'balance' }}
          >
            شروح الأجزاء
          </h2>
          <p className="mt-3 text-sm sm:text-base leading-7 text-[var(--text-muted)]">
            اضغط على أي جزء متاح عشان يشتغل الفيديو جوّه الكارت مباشرة من غير ما تخرج من الصفحة.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {TUTORIAL_ITEMS.map((item, idx) => {
            const Icon = item.icon;

            if (item.comingSoon || !item.videoId) {
              return (
                <motion.article
                  key={item.id}
                  {...reveal(Math.min(idx * 0.025, 0.2))}
                  className="flex flex-col items-center justify-center rounded-[24px] border border-dashed border-[var(--border)] bg-[var(--surface)]/75 px-6 py-10 text-center min-h-[220px]"
                >
                  <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--surface-muted)] text-[var(--text-faint)]">
                    <Icon className="h-7 w-7" strokeWidth={1.8} aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-[var(--ink)]/85">
                    {item.title}
                  </h3>
                  <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-muted)]">
                    <Clock className="h-4 w-4 text-[var(--text-faint)]" aria-hidden="true" />
                    <span>قريبًا</span>
                  </span>
                </motion.article>
              );
            }

            const isActive = activeVideoId === item.videoId;

            return (
              <motion.article
                key={item.id}
                {...reveal(Math.min(idx * 0.04, 0.2))}
                className={`flex flex-col rounded-[24px] border bg-[var(--surface)] p-3.5 shadow-[var(--shadow)] transition-all duration-200 ${
                  isActive
                    ? 'border-[var(--brand)] ring-2 ring-[var(--brand)]/20'
                    : 'border-[var(--border)] hover:-translate-y-1 hover:border-[var(--brand)]/70'
                }`}
              >
                <div className="mx-auto w-full max-w-[320px]">
                  <LazyShortPlayer
                    videoId={item.videoId}
                    title={item.title}
                    icon={Icon}
                    isActive={isActive}
                    onPlay={() => setActiveVideoId(item.videoId!)}
                  />
                </div>

                <div className="flex flex-1 flex-col px-1.5 pt-4 pb-2 text-right">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br ${item.accentClass}`}
                    >
                      <Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                    </div>
                    <h3 className="text-base sm:text-lg font-extrabold text-[var(--ink)] leading-snug">
                      {item.title}
                    </h3>
                  </div>

                  {item.description && (
                    <p className="mt-2.5 text-sm leading-6 text-[var(--text-muted)]">
                      {item.description}
                    </p>
                  )}

                  <div className="mt-auto pt-3 flex items-center gap-2 text-xs font-semibold text-[var(--text-faint)]">
                    <span>فيديو عملي قصير</span>
                    <span aria-hidden="true">·</span>
                    <span>Shorts</span>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>

        {/* Bottom channel subscription banner */}
        <motion.div
          {...reveal(0.08)}
          className="mt-12 flex flex-col sm:flex-row items-center justify-between gap-5 rounded-[24px] border border-[var(--border)] bg-gradient-to-l from-[var(--surface)] via-[var(--surface)] to-[var(--surface-muted)] px-6 py-7 sm:px-9 shadow-[var(--shadow)] text-center sm:text-right"
        >
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-red-600/12 text-red-600 dark:bg-red-500/18 dark:text-red-400">
              <Youtube className="h-7 w-7" strokeWidth={2} aria-hidden="true" />
            </div>
            <div>
              <p className="text-lg sm:text-xl font-extrabold text-[var(--ink)]">
                فيديوهات جديدة بتنزل كل يوم ٨ مساءً
              </p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                تابع قناة Samphone ERB على يوتيوب ليصلك شرح كل جزء أول بأول.
              </p>
            </div>
          </div>

          <a
            href={YOUTUBE_CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full sm:w-auto min-h-[50px] shrink-0 items-center justify-center gap-2.5 whitespace-nowrap rounded-2xl bg-red-600 px-7 py-3 text-sm sm:text-base font-extrabold text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-red-700 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
          >
            <Youtube className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            <span>اشترك في القناة</span>
          </a>
        </motion.div>
      </section>

      {/* 3) Inside the System Screenshots Gallery */}
      <section
        aria-labelledby="system-screenshots-heading"
        className="border-t border-[var(--divider)] bg-[var(--surface)]/55 py-16 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div {...reveal()} className="mx-auto max-w-3xl text-center mb-12">
            <p className="text-sm font-bold text-[var(--link-and-active)]">
              لقطات حقيقية من واجهات النظام
            </p>
            <h2
              id="system-screenshots-heading"
              className="mt-1.5 text-2xl sm:text-4xl font-extrabold text-[var(--ink)]"
              style={{ textWrap: 'balance' }}
            >
              شوف السيستم من جوه
            </h2>
            <p className="mt-3 text-sm sm:text-base leading-7 text-[var(--text-muted)]">
              اضغط على أي صورة لتكبيرها ومشاهدة تفاصيل الشاشة بوضوح من غير ما تخرج من الصفحة.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-7">
            {SYSTEM_SCREENSHOTS.map((shot, idx) => (
              <motion.div key={shot.id} {...reveal(Math.min((idx % 2) * 0.06, 0.12))}>
                <ScreenshotCard
                  shot={shot}
                  onOpen={() => setLightboxIndex(idx)}
                />
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {activeShot && lightboxIndex !== null && (
          <motion.div
            key="screenshot-lightbox"
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.18 }}
            role="dialog"
            aria-modal="true"
            aria-label={activeShot.title}
            onClick={() => setLightboxIndex(null)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#041012]/90 p-3 sm:p-6 backdrop-blur-xs"
          >
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-5xl overflow-hidden rounded-[24px] border border-white/15 bg-[#081C1F] text-white shadow-2xl"
            >
              <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3.5 sm:px-6">
                <div className="min-w-0 text-right">
                  <h3 className="text-base sm:text-lg font-extrabold text-white truncate">
                    {activeShot.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#C8DDD8] truncate">
                    {activeShot.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  aria-label="إغلاق الصورة"
                  className="cursor-pointer inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451]"
                >
                  <X className="h-5 w-5" strokeWidth={2.2} />
                </button>
              </div>

              <div className="relative bg-[#051214]">
                <img
                  src={activeShot.imageUrl}
                  alt={activeShot.title}
                  referrerPolicy="no-referrer"
                  className="mx-auto block max-h-[72vh] w-full object-contain"
                />

                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex(
                      (lightboxIndex - 1 + SYSTEM_SCREENSHOTS.length) %
                        SYSTEM_SCREENSHOTS.length
                    )
                  }
                  aria-label="الصورة السابقة"
                  className="cursor-pointer absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-[#07191C]/80 text-white transition-colors hover:bg-[#0E7C71] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451]"
                >
                  <ChevronRight className="h-5 w-5" strokeWidth={2.4} />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex(
                      (lightboxIndex + 1) % SYSTEM_SCREENSHOTS.length
                    )
                  }
                  aria-label="الصورة التالية"
                  className="cursor-pointer absolute left-3 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-[#07191C]/80 text-white transition-colors hover:bg-[#0E7C71] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451]"
                >
                  <ChevronLeft className="h-5 w-5" strokeWidth={2.4} />
                </button>
              </div>

              <div className="flex items-center justify-center border-t border-white/10 px-4 py-2.5 text-xs font-semibold text-[#B9CEC9] tabular-nums">
                {lightboxIndex + 1} / {SYSTEM_SCREENSHOTS.length}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
