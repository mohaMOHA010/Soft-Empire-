import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  Cpu,
  Microscope,
  Package,
  PlayCircle,
  Receipt,
  Search,
  Server,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { HeroSlider } from '../components/HeroSlider';
import { VulnerabilitiesHomeBlock } from './VulnerabilitiesPage';
import { MaintenanceHomeBlock } from './MaintenancePage';
import {
  AnimatedCounter,
  FadeSlideUp,
  ResilientImage,
  StaggerGrid,
  StaggerItem,
} from '../components/MotionPrimitives';
import { ServiceCategoryIcon } from '../components/ServiceIcon';
import { apiRequest } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import {
  type CatalogSection,
  type CatalogService,
  formatCardPriceEgp,
  formatMinPriceEgp,
  loadServicesCatalog,
} from '../lib/servicesCatalog';
import { Brand, COURSE_CATEGORY_LABELS, Course } from '../types';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

function ResponsiveBanner({
  desktopSrc,
  mobileSrc,
  alt,
  eager = false,
}: {
  desktopSrc: string;
  mobileSrc: string;
  alt: string;
  eager?: boolean;
}) {
  return (
    <picture className="block w-full">
      <source media="(min-width: 768px)" srcSet={desktopSrc} />
      <source media="(max-width: 767px)" srcSet={mobileSrc} />
      <img
        src={desktopSrc}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding={eager ? 'sync' : 'async'}
        fetchPriority={eager ? 'high' : undefined}
        referrerPolicy="no-referrer"
        className="block w-full h-auto"
      />
    </picture>
  );
}

const WHY_US = [
  {
    icon: Microscope,
    title: '01. معامل مجهزة بأحدث الميكروسكوبات',
    desc: 'تدريب فعلي على أجهزة حديثة وبوردات حقيقية تحت إشراف مهندسين ممارسين في سوق الصيانة المصري والعربي.',
  },
  {
    icon: Cpu,
    title: '02. مناهج محدثة لأجهزة 2026',
    desc: 'تغطية شاملة لأحدث معالجات Snapdragon و Dimensity و Apple Silicon وبروتوكولات التفليش والحماية.',
  },
  {
    icon: Server,
    title: '03. ربط مباشر مع عالم السيرفرات',
    desc: 'لا نكتفي بالشرح النظري بل ندربك على آلية التسعير وطلب خدمات IMEI و Auth و FRP لمركزك التجاري.',
  },
  {
    icon: ShieldCheck,
    title: '04. متابعة فنية بعد التخرج',
    desc: 'انضمام لمجتمع خريجي Soft Empire (إمبراطورية السوفت) للحصول على استشارات الأعطال الصعبة وتحديثات المخططات والأدوات.',
  },
];

const TESTIMONIALS = [
  {
    name: 'كريم عبد الحميد',
    role: 'صاحب مركز الفهد لصيانة المحمول · المنصورة',
    quote:
      'كنت أرسل أجهزة الميكروسولدرينج والبوت الميت لمراكز أخرى. بعد كورس الهارد وير والسوفت وير أوفلاين أصبحت أنفذ 90% من هذه الأعطال داخل ورشتي خلال شهرين.',
  },
  {
    name: 'ياسر الدوسري',
    role: 'فني سوفت وير وسيرفرات · الرياض',
    quote:
      'كورس السيرفرات وأونلاين وفّر عليّ خسائر كثيرة بسبب الطلبات الخاطئة. تعلمت قراءة تقارير GSX وتحديد السيرفر الصحيح لكل موديل بدقة.',
  },
  {
    name: 'محمود سليم',
    role: 'مهندس صيانة معتمد · الإسكندرية',
    quote:
      'أسلوب شرح المخططات وتتبع مسارات التغذية بالباور سبلاي جعل تشخيص أعطال الباور والشحن يستغرق دقائق بدل ساعات من التجربة العشوائية.',
  },
];

const FAQS = [
  {
    q: 'هل الكورسات مناسبة للمبتدئين بدون خبرة سابقة في الصيانة؟',
    a: 'نعم، تبدأ المسارات من الأساسيات التأسيسية مثل مكونات البوردة واستخدام الملتيميتر وأوضاع التفليش الأساسية، ثم تتدرج نحو الأعطال المتقدمة.',
  },
  {
    q: 'ما الفرق بين كورس السوفت وير أونلاين وكورس السوفت وير أوفلاين؟',
    a: 'مسار الأونلاين يركز على العمل عن بُعد، التفليش الرسمي، أوامر ADB/Fastboot، وحل أعطال النظام بالبرامج. أما الأوفلاين فيتضمن تدريباً معملياً مباشراً على البوكسات والدونجلات وتوصيلات ISP وإحياء البوت الميت.',
  },
  {
    q: 'هل تتوفر شهادات وإمكانية مراجعة الدروس بعد انتهاء التدريب؟',
    a: 'يحصل الطالب على حساب دائم في لوحة الطالب لمراجعة الدروس المسجلة والملفات المرفقة وتحديثات الأدوات بشكل مستمر.',
  },
  {
    q: 'كيف أطلب خدمة سيرفر من كتالوج الماركات؟',
    a: 'يمكنك تصفح صفحة السيرفرات واختيار الماركة المطلوبة لمعرفة السعر وزمن التنفيذ، ثم التواصل مباشرة عبر زر الواتساب لتأكيد رقم الـ IMEI وتنفيذ الطلب.',
  },
];

export function HomePage({ onNavigate }: HomePageProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [courses, setCourses] = useState<Course[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [catalogSections, setCatalogSections] = useState<CatalogSection[]>([]);
  const [catalogServices, setCatalogServices] = useState<CatalogService[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [serviceQuery, setServiceQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    applySeoMetadata({
      title: 'Soft Empire (إمبراطورية السوفت) – احتراف صيانة الهواتف والسوفت وير',
      description:
        'منصة Soft Empire (إمبراطورية السوفت) لتعلّم صيانة الموبايل باحتراف في مصر والشرق الأوسط: كورسات سوفت وير أونلاين وأوفلاين، هارد وير وميكروسولدرينج، ومكتبة مخططات وسيرفرات الهواتف المحمولة.',
      path: '/',
    });
    let scrollTimer: number | undefined;
    let settleTimer: number | undefined;
    let userInteracted = false;
    const cancelAutoScroll = () => {
      userInteracted = true;
    };
    const pendingTarget = window.sessionStorage.getItem('se_scroll_to');
    if (pendingTarget === 'mobile-shop-system' || window.location.hash === '#mobile-shop-system') {
      if (pendingTarget) window.sessionStorage.removeItem('se_scroll_to');
      window.addEventListener('touchstart', cancelAutoScroll, { passive: true, once: true });
      window.addEventListener('wheel', cancelAutoScroll, { passive: true, once: true });

      const scrollPrecisely = (behavior: ScrollBehavior) => {
        if (userInteracted) return;
        const target = document.getElementById('mobile-shop-system');
        if (!target) return;
        const header = document.querySelector('header');
        const headerHeight = header
          ? Math.min(header.getBoundingClientRect().height, 100)
          : 68;
        const targetPaddingTop =
          Number.parseFloat(window.getComputedStyle(target).paddingTop) || 0;
        const top =
          target.getBoundingClientRect().top +
          targetPaddingTop +
          window.scrollY -
          headerHeight -
          12;
        window.scrollTo({ top: Math.max(0, top), behavior });
      };

      // Wait for AnimatePresence route transition and sticky header collapse.
      scrollTimer = window.setTimeout(() => {
        scrollPrecisely('smooth');
        // Re-align once if async sections above shifted layout height.
        settleTimer = window.setTimeout(() => {
          const target = document.getElementById('mobile-shop-system');
          if (!target || userInteracted) return;
          const header = document.querySelector('header');
          const headerHeight = header
            ? Math.min(header.getBoundingClientRect().height, 100)
            : 68;
          const targetPaddingTop =
            Number.parseFloat(window.getComputedStyle(target).paddingTop) || 0;
          const delta =
            target.getBoundingClientRect().top +
            targetPaddingTop -
            (headerHeight + 12);
          if (Math.abs(delta) > 36) {
            scrollPrecisely('smooth');
          }
        }, 550);
      }, 280);
    }
    let mounted = true;
    Promise.all([
      apiRequest<Course[]>('/api/courses'),
      apiRequest<Brand[]>('/api/brands'),
    ])
      .then(([coursesData, brandsData]) => {
        if (!mounted) return;
        setCourses(coursesData);
        setBrands(brandsData);
        setError(null);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'تعذر تحميل البيانات');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    loadServicesCatalog()
      .then((catalog) => {
        if (!mounted) return;
        setCatalogSections(catalog.sections);
        setCatalogServices(catalog.services);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setCatalogLoading(false);
      });

    return () => {
      mounted = false;
      if (scrollTimer !== undefined) window.clearTimeout(scrollTimer);
      if (settleTimer !== undefined) window.clearTimeout(settleTimer);
      window.removeEventListener('touchstart', cancelAutoScroll);
      window.removeEventListener('wheel', cancelAutoScroll);
    };
  }, []);

  const searchSuggestions = useMemo(() => {
    const q = serviceQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return catalogServices
      .filter((srv) => srv.name.toLowerCase().includes(q))
      .slice(0, 6);
  }, [serviceQuery, catalogServices]);

  const handleServiceSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = serviceQuery.trim();
    setShowSuggestions(false);
    onNavigate(q ? `/services?q=${encodeURIComponent(q)}` : '/services');
  };

  return (
    <div>
      {/* 5-Slide Responsive Hero Slider */}
      <HeroSlider />

      {/* Emerald Ink Hero Card */}
      <section className="border-b border-[var(--divider)] bg-[var(--bg)] py-8 sm:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-[28px] border border-[var(--border)] bg-[var(--brand-dark)] p-6 sm:p-10 lg:p-12 shadow-[var(--shadow)] text-[var(--on-dark)]">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
              {/* Hero Text Column */}
              <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                <div className="inline-flex w-fit items-center gap-2 rounded-full bg-white/[0.08] px-3.5 py-1.5 text-xs font-semibold text-[var(--on-dark)]">
                  <span className="h-2 w-2 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                  <span>تدريب عملي وأونلاين · 2026</span>
                </div>

                <motion.h1
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0, ease: [0.16, 1, 0.3, 1] }}
                  className="text-[34px] sm:text-5xl lg:text-[3.25rem] font-extrabold leading-[1.2] tracking-tight text-[var(--on-dark)] [text-wrap:balance]"
                >
                  تعلّم صيانة الموبايل{' '}
                  <span className="text-[var(--accent)]">باحتراف</span>
                </motion.h1>

                <motion.p
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="max-w-xl text-sm sm:text-base leading-8 text-[var(--on-dark-muted)]"
                >
                  ابدأ مسارك المهني في صيانة الهواتف الذكية مع Soft Empire (إمبراطورية السوفت) عبر مناهج تطبيقية متكاملة في السوفت وير أونلاين وأوفلاين، والهارد وير المجهري، ومخططات البورد فيو، وإدارة سيرفرات الموبايل لأشهر الماركات العالمية.
                </motion.p>

                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-wrap items-center gap-3 pt-1"
                >
                  <button
                    type="button"
                    onClick={() => onNavigate('/courses')}
                    className="cursor-pointer inline-flex min-h-[46px] items-center gap-2 whitespace-nowrap rounded-2xl bg-[var(--accent)] px-6 py-3 text-sm sm:text-base font-extrabold text-[var(--accent-ink)] hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <span>ابدأ التعلّم</span>
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/services')}
                    className="cursor-pointer inline-flex min-h-[46px] items-center gap-2 whitespace-nowrap rounded-2xl border border-white/[0.28] bg-transparent px-6 py-3 text-sm sm:text-base font-semibold text-[var(--on-dark)] hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                  >
                    <span>تصفح الخدمات</span>
                  </button>
                </motion.div>
              </div>

              {/* Hero Media Column */}
              <div className="lg:col-span-6">
                <div className="relative w-full overflow-hidden rounded-2xl border border-white/15 bg-black/25">
                  <ResilientImage
                    src="/src/assets/images/hero_repair_lab_1796497857984.jpg"
                    alt="معمل صيانة الموبايل والميكروسولدرينج في Soft Empire (إمبراطورية السوفت)"
                    lazy={false}
                    className="h-64 sm:h-80 lg:h-[340px] w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <div className="absolute bottom-4 right-4 left-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-[#07100E]/90 px-4 py-3">
                    <div>
                      <p className="text-xs font-semibold text-[var(--accent)]">
                        معمل دسوق التدريبي · كفر الشيخ
                      </p>
                      <p className="text-sm font-bold text-[var(--on-dark)]">
                        تطبيق عملي على أحدث البوردات والبوكسات
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('/about')}
                      className="cursor-pointer whitespace-nowrap text-xs font-bold text-[var(--on-dark)] hover:text-[var(--accent)] transition-colors"
                    >
                      استكشف المعمل
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Integrated Stats Strip with 12% white dividers */}
            <FadeSlideUp delay={0.08} className="mt-8 border-t border-white/[0.12] pt-6">
              <div className="grid grid-cols-2 gap-y-5 lg:grid-cols-4 lg:divide-x lg:divide-x-reverse divide-white/[0.12]">
                <div className="px-3 sm:px-5 text-center sm:text-right border-l border-white/[0.12] lg:border-l-0">
                  <div className="text-2xl sm:text-3xl font-extrabold text-[var(--on-dark)]">
                    <AnimatedCounter target={4850} prefix="+" />
                  </div>
                  <p className="mt-1 text-xs sm:text-sm text-[var(--on-dark-muted)]">
                    متدرب في مصر والشرق الأوسط
                  </p>
                </div>

                <div className="px-3 sm:px-5 text-center sm:text-right">
                  <div className="text-2xl sm:text-3xl font-extrabold text-[var(--on-dark)]">
                    <AnimatedCounter target={176} prefix="+" />
                  </div>
                  <p className="mt-1 text-xs sm:text-sm text-[var(--on-dark-muted)]">
                    ساعة تدريب عملي وتطبيقي
                  </p>
                </div>

                <div className="px-3 sm:px-5 text-center sm:text-right border-l border-white/[0.12] lg:border-l-0">
                  <div className="text-2xl sm:text-3xl font-extrabold text-[var(--on-dark)]">
                    <AnimatedCounter target={brands.length || 12} />
                  </div>
                  <p className="mt-1 text-xs sm:text-sm text-[var(--on-dark-muted)]">
                    ماركة عالمية في كتالوج السيرفرات
                  </p>
                </div>

                <div className="px-3 sm:px-5 text-center sm:text-right">
                  <div className="text-2xl sm:text-3xl font-extrabold text-[var(--on-dark)]">
                    <AnimatedCounter target={courses.length || 4} />
                  </div>
                  <p className="mt-1 text-xs sm:text-sm text-[var(--on-dark-muted)]">
                    مسارات تدريبية تخصصية
                  </p>
                </div>
              </div>
            </FadeSlideUp>
          </div>
        </div>
      </section>

      {/* Our Services (خدماتنا) Section */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 border-b border-[var(--divider)] space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--ink)]">
              خدماتنا
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-muted)]">
              كل خدمات السوفت وير للفنيين في مكان واحد
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/services')}
            className="cursor-pointer inline-flex items-center gap-1.5 text-sm font-bold text-[var(--link-and-active)] hover:text-[var(--brand-hover)] transition-colors"
          >
            <span>عرض الكل</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleServiceSearchSubmit} className="relative w-full">
          <div className="relative flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--text-faint)]" />
              <input
                type="search"
                value={serviceQuery}
                onChange={(e) => {
                  setServiceQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => {
                  window.setTimeout(() => setShowSuggestions(false), 160);
                }}
                placeholder="ابحث باسم الخدمة أو الأداة أو الموديل (مثال: UnlockTool, Chimera, iCloud)..."
                aria-label="ابحث في خدماتنا"
                className="min-h-[48px] w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] py-3 pr-12 pl-4 text-sm sm:text-base text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="cursor-pointer inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-5 py-3 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
            >
              <span>بحث</span>
              <ArrowLeft className="h-4 w-4 hidden sm:inline" />
            </button>
          </div>

          {showSuggestions && searchSuggestions.length > 0 && (
            <div className="absolute right-0 left-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
              {searchSuggestions.map((srv) => (
                <button
                  key={srv.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setShowSuggestions(false);
                    onNavigate(`/services?q=${encodeURIComponent(srv.name)}`);
                  }}
                  className="cursor-pointer flex min-h-[44px] w-full items-center justify-between gap-3 border-b border-[var(--divider)] px-4 py-2.5 text-right text-sm text-[var(--ink)] last:border-b-0 hover:bg-[var(--surface-muted)]"
                >
                  <span className="truncate font-semibold" dir="auto">
                    {srv.name}
                  </span>
                  <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-[var(--link-and-active)]">
                    {formatCardPriceEgp(srv.price_egp)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </form>

        {catalogLoading ? (
          <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--divider)] overflow-hidden">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="flex items-center gap-3.5 p-4 animate-pulse">
                <div className="h-11 w-11 rounded-xl bg-[var(--surface-muted)] shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-40 rounded bg-[var(--surface-muted)]" />
                  <div className="h-3 w-56 rounded bg-[var(--surface-muted)]" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)] overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-2">
              {catalogSections.map((sec) => (
                <a
                  key={sec.id}
                  href={`/services?section=${sec.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/services?section=${sec.id}`);
                  }}
                  className="se-theme-transition group flex items-center justify-between gap-3.5 border-b border-[var(--divider)] md:odd:border-l md:odd:border-[var(--divider)] px-4 sm:px-5 py-4 text-right hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brand)]"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--link-and-active)]">
                      <ServiceCategoryIcon name={sec.icon} className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <h3 className="text-base font-bold leading-snug text-[var(--ink)] group-hover:text-[var(--link-and-active)] transition-colors truncate">
                        {sec.display_name_ar}
                      </h3>
                      <p className="text-xs text-[var(--text-muted)] line-clamp-1">
                        {sec.tagline_ar}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] font-semibold tabular-nums text-[var(--text-muted)]">
                        <span className="text-[var(--link-and-active)]">
                          من {formatMinPriceEgp(sec.min_price_egp)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{sec.service_count} خدمة</span>
                      </div>
                    </div>
                  </div>
                  <ChevronLeft className="h-4 w-4 shrink-0 text-[var(--text-faint)] group-hover:text-[var(--link-and-active)] transition-colors" />
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="pt-2 flex justify-center">
          <button
            type="button"
            onClick={() => onNavigate('/services')}
            className="cursor-pointer inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-7 py-3 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
          >
            <span>كل الخدمات</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* Boardview Promo Card */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="rounded-[24px] bg-[var(--brand-card)] p-6 sm:p-8 shadow-[var(--shadow)] text-[var(--on-dark)]">
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--on-dark)]">
                  مخططات الهواتف
                </h2>
                <span className="inline-flex items-center rounded-lg border border-white/20 bg-white/15 px-3 py-1 text-xs font-bold text-white">
                  Boardview
                </span>
              </div>
              <p className="text-sm sm:text-base leading-7 text-[var(--on-dark-muted)]">
                الجهاز ← الدائرة ← القسم، واضغط أي قطعة لإظهار مساراتها.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('/boardviews')}
                  className="cursor-pointer inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-extrabold text-[#0B1F1C] hover:bg-white/95 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <span>افتح المخططات</span>
                  <ArrowLeft className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-white/15 bg-[#0B1F1C] p-4 sm:p-5">
                <svg
                  viewBox="0 0 360 110"
                  className="w-full h-24 sm:h-28"
                  aria-hidden="true"
                >
                  {/* Circuit traces */}
                  <path
                    d="M 106 55 H 158 M 106 43 H 136 L 146 33 H 214 M 214 33 H 254 M 106 67 H 136 L 146 77 H 214 M 214 77 H 286 M 192 55 H 286"
                    fill="none"
                    stroke="#F5C451"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 40 30 H 72 M 40 80 H 72 M 286 33 H 322 M 286 55 H 322"
                    fill="none"
                    stroke="#2DD4BF"
                    strokeWidth="1.5"
                    strokeOpacity="0.6"
                  />
                  {/* U201 IC package */}
                  <rect
                    x="46"
                    y="28"
                    width="60"
                    height="54"
                    rx="6"
                    fill="#111E1B"
                    stroke="#F5C451"
                    strokeWidth="2"
                  />
                  <text
                    x="76"
                    y="59"
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="12"
                    fontWeight="bold"
                    fontFamily="monospace"
                  >
                    U201
                  </text>
                  {/* Gold SMD pads & components */}
                  <rect x="158" y="45" width="34" height="20" rx="3" fill="#F5C451" />
                  <rect x="214" y="25" width="24" height="16" rx="2" fill="#F5C451" />
                  <rect x="214" y="69" width="24" height="16" rx="2" fill="#14A89A" />
                  <rect x="254" y="25" width="32" height="16" rx="3" fill="#16302B" stroke="#2DD4BF" strokeWidth="1.5" />
                  <rect x="254" y="47" width="32" height="16" rx="3" fill="#16302B" stroke="#F5C451" strokeWidth="1.5" />
                  <rect x="286" y="69" width="26" height="16" rx="2" fill="#F5C451" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Vulnerabilities (الثغرات) Block */}
      <VulnerabilitiesHomeBlock onNavigate={onNavigate} />

      {/* Maintenance Faults (أعطال الصيانة) Block */}
      <MaintenanceHomeBlock onNavigate={onNavigate} />

      {/* Mobile Shop Management System Promo Section */}
      <section
        id="mobile-shop-system"
        aria-labelledby="mobile-shop-system-heading"
        className="scroll-mt-[84px] mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8"
      >
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="relative overflow-hidden rounded-[28px] border border-teal-400/25 bg-gradient-to-br from-[#07191C] via-[#0B2D31] to-[#11424A] px-6 py-10 sm:px-10 sm:py-14 lg:px-16 lg:py-16 text-center shadow-[0_24px_60px_-15px_rgba(7,25,28,0.48)]"
        >
          {/* Subtle ambient radial glows */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-teal-400/18 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-[#F5C451]/14 blur-3xl"
          />

          <div className="relative z-10 mx-auto max-w-3xl">
            {/* Subtle feature icons */}
            <div className="mb-6 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.08] px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#C8F5EC]">
                <Smartphone className="h-4 w-4 text-[#F5C451]" strokeWidth={2} aria-hidden="true" />
                <span>مبيعات وصيانة</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.08] px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#C8F5EC]">
                <Package className="h-4 w-4 text-[#5EEAD4]" strokeWidth={2} aria-hidden="true" />
                <span>إدارة المخزون</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.08] px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#C8F5EC]">
                <Receipt className="h-4 w-4 text-[#F5C451]" strokeWidth={2} aria-hidden="true" />
                <span>فواتير وتقارير</span>
              </span>
            </div>

            <h2
              id="mobile-shop-system-heading"
              className="text-2xl sm:text-4xl lg:text-[2.65rem] font-extrabold leading-[1.3] tracking-tight text-white"
            >
              نظّم شغلك وجرّب السيستم بتاعنا دلوقتي مجانًا
            </h2>

            <p className="mx-auto mt-5 max-w-2xl text-sm sm:text-lg leading-8 text-[#D0E2DE]">
              سيستم إدارة محلات الموبايلات — مبيعات، مخزون، صيانة، فواتير وتقارير في مكان واحد.
            </p>

            <div className="mt-8 sm:mt-10 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 sm:gap-4">
              <button
                type="button"
                onClick={() => onNavigate('/shop-system')}
                className="cursor-pointer group inline-flex w-full sm:w-auto min-h-[54px] items-center justify-center gap-2.5 rounded-2xl bg-[#F5C451] px-8 py-3.5 text-base font-extrabold text-[#0B1F1C] shadow-[0_12px_28px_-6px_rgba(245,196,81,0.55)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#FAD16B] hover:shadow-[0_16px_34px_-6px_rgba(245,196,81,0.7)] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B2D31]"
              >
                <span>جرّب دلوقتي</span>
                <ArrowLeft
                  className="h-5 w-5 transition-transform duration-200 group-hover:-translate-x-1"
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('/how-it-works')}
                className="cursor-pointer group inline-flex w-full sm:w-auto min-h-[54px] items-center justify-center gap-2.5 rounded-2xl border border-white/30 bg-white/[0.08] px-8 py-3.5 text-base font-bold text-white backdrop-blur-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-white/55 hover:bg-white/[0.16] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B2D31]"
              >
                <PlayCircle
                  className="h-5 w-5 text-[#5EEAD4] transition-transform duration-200 group-hover:scale-110"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <span>شرح السيستم</span>
              </button>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Featured Courses Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-8 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
          <ResponsiveBanner
            desktopSrc="https://files.catbox.moe/r3l5wu.png"
            mobileSrc="https://files.catbox.moe/z3jn38.png"
            alt="بنر قسم الكورسات التدريبية الرئيسية في Soft Empire"
          />
        </div>

        <FadeSlideUp>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-sm font-semibold text-[var(--link-and-active)]">
                المسارات المعتمدة
              </p>
              <h2 className="mt-1 text-2xl sm:text-4xl font-extrabold text-[var(--ink)]">
                الكورسات التدريبية الرئيسية
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/courses')}
              className="cursor-pointer inline-flex items-center gap-2 whitespace-nowrap text-sm font-bold text-[var(--link-and-active)] hover:text-[var(--brand-hover)] transition-colors"
            >
              <span>عرض جميع الكورسات</span>
              <ArrowLeft className="h-4 w-4" />
            </button>
          </div>
        </FadeSlideUp>

        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="glass-card h-80 rounded-2xl animate-pulse bg-[var(--surface-muted)]"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-8 text-center text-[var(--danger)]">
            {error}
          </div>
        ) : (
          <StaggerGrid className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {courses.map((course) => (
              <StaggerItem key={course.id}>
                <article className="glass-card glass-card-hover group flex h-full flex-col overflow-hidden rounded-2xl">
                  <div className="relative aspect-[16/10] w-full overflow-hidden">
                    <ResilientImage
                      src={course.imageUrl}
                      alt={course.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-6 space-y-5">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                        <span className="text-[var(--link-and-active)] font-bold">
                          {COURSE_CATEGORY_LABELS[course.category] || course.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{course.duration}</span>
                        <span aria-hidden="true">·</span>
                        <span>{course.level}</span>
                      </div>

                      <h3 className="text-xl font-extrabold text-[var(--ink)] group-hover:text-[var(--link-and-active)] transition-colors">
                        {course.title}
                      </h3>

                      <p className="text-sm leading-7 text-[var(--text-muted)]">
                        {course.shortDesc}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 border-t border-[var(--divider)] pt-4">
                      <div>
                        <span className="text-xs text-[var(--text-muted)] block">رسوم المسار</span>
                        <span className="text-lg font-extrabold text-[var(--ink)] tabular-nums">
                          {course.price.toLocaleString('en-US')} {course.currency}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/courses/${course.slug}`)}
                        className="cursor-pointer whitespace-nowrap rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
                      >
                        تفاصيل الكورس
                      </button>
                    </div>
                  </div>
                </article>
              </StaggerItem>
            ))}
          </StaggerGrid>
        )}
      </section>

      {/* Supported Brands Strip */}
      <section className="border-y border-[var(--divider)] bg-[var(--surface-muted)] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
            <ResponsiveBanner
              desktopSrc="https://files.catbox.moe/95d8sp.png"
              mobileSrc="https://files.catbox.moe/lzz1vb.png"
              alt="بنر قسم كتالوج سيرفرات الماركات العالمية في Soft Empire"
            />
          </div>

          <FadeSlideUp>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-sm font-semibold text-[var(--link-and-active)]">
                  دعم شامل لجميع الأجهزة
                </p>
                <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-[var(--ink)]">
                  كتالوج سيرفرات الماركات العالمية
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/servers')}
                className="cursor-pointer inline-flex items-center gap-2 whitespace-nowrap text-sm font-bold text-[var(--link-and-active)] hover:text-[var(--brand-hover)] transition-colors"
              >
                <span>تصفح جميع السيرفرات</span>
                <ArrowLeft className="h-4 w-4" />
              </button>
            </div>
          </FadeSlideUp>

          <StaggerGrid className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {brands.map((brand) => (
              <StaggerItem key={brand.id}>
                <button
                  type="button"
                  onClick={() => onNavigate(`/servers/${brand.slug}`)}
                  className="glass-card glass-card-hover cursor-pointer flex w-full flex-col items-start justify-between rounded-2xl p-4 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: brand.accentColor }}
                    />
                    <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                      {brand.servicesCount || 0} خدمة
                    </span>
                  </div>
                  <div className="mt-4">
                    <div className="text-base font-extrabold text-[var(--ink)]">
                      {brand.name}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">{brand.nameAr}</div>
                  </div>
                </button>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* Why Us Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-8 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
          <ResponsiveBanner
            desktopSrc="https://files.catbox.moe/ypo1we.png"
            mobileSrc="https://files.catbox.moe/b8eda1.png"
            alt="بنر قسم لماذا تختار Soft Empire ومنهجية التدريب"
          />
        </div>

        <FadeSlideUp>
          <div className="max-w-2xl mb-10">
            <p className="text-sm font-semibold text-[var(--link-and-active)]">
              منهجية التدريب
            </p>
            <h2 className="mt-1 text-2xl sm:text-4xl font-extrabold text-[var(--ink)]">
              لماذا يختار المحترفون Soft Empire (إمبراطورية السوفت)
            </h2>
          </div>
        </FadeSlideUp>

        <StaggerGrid className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {WHY_US.map((item) => {
            const Icon = item.icon;
            return (
              <StaggerItem key={item.title}>
                <div className="glass-card rounded-2xl p-7 h-full space-y-3">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--link-and-active)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-extrabold text-[var(--ink)]">{item.title}</h3>
                  <p className="text-sm leading-7 text-[var(--text-muted)]">{item.desc}</p>
                </div>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </section>

      {/* Testimonials */}
      <section className="border-t border-[var(--divider)] bg-[var(--surface-muted)] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <FadeSlideUp>
            <div className="max-w-2xl mb-10">
              <p className="text-sm font-semibold text-[var(--link-and-active)]">
                نتائج الخريجين
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-[var(--ink)]">
                تجارب فنيين وأصحاب مراكز صيانة
              </h2>
            </div>
          </FadeSlideUp>

          <StaggerGrid className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <StaggerItem key={t.name}>
                <blockquote className="glass-card flex h-full flex-col justify-between rounded-2xl p-6 space-y-5">
                  <p className="text-sm leading-7 text-[var(--ink)]">«{t.quote}»</p>
                  <footer className="border-t border-[var(--divider)] pt-4">
                    <div className="text-sm font-bold text-[var(--ink)]">{t.name}</div>
                    <div className="text-xs text-[var(--text-muted)] mt-0.5">{t.role}</div>
                  </footer>
                </blockquote>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <FadeSlideUp>
          <div className="text-center mb-10">
            <p className="text-sm font-semibold text-[var(--link-and-active)]">
              الأسئلة الشائعة
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-[var(--ink)]">
              كل ما تحتاج معرفته قبل البدء
            </h2>
          </div>
        </FadeSlideUp>

        <div className="space-y-3">
          {FAQS.map((faq, idx) => {
            const open = openFaq === idx;
            return (
              <div key={faq.q} className="glass-card rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? null : idx)}
                  aria-expanded={open}
                  className="cursor-pointer flex w-full items-center justify-between gap-4 px-6 py-5 text-right"
                >
                  <span className="text-base font-bold text-[var(--ink)]">{faq.q}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-[var(--link-and-active)] transition-transform duration-200 ${
                      open ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {open && (
                  <div className="border-t border-[var(--divider)] px-6 pb-5 pt-4 text-sm leading-7 text-[var(--text-muted)]">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
