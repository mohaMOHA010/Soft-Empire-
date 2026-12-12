import { type CSSProperties, type FormEvent, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ChevronDown,
  Cpu,
  HardDrive,
  Microscope,
  Search,
  Server,
  ShieldCheck,
  Smartphone,
  Users,
  Wrench,
} from 'lucide-react';
import { HeroSlider } from '../components/HeroSlider';
import { VulnerabilitiesHomeBlock } from './VulnerabilitiesPage';
import { MaintenanceHomeBlock } from './MaintenancePage';
import {
  AnimatedCounter,
  CircuitBackdrop,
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
      {/* 5-Slide Responsive Hero Slider with Animated Canvas Dots */}
      <HeroSlider />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-sky-400/10">
        <CircuitBackdrop />

        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Hero Text Column */}
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm font-medium text-cyan-300">
                <span>تدريب عملي وأونلاين</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>مصر (كفر الشيخ - دسوق) والشرق الأوسط</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>شهادات ومناهج 2026</span>
              </div>

              <motion.h1
                initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0, ease: [0.16, 1, 0.3, 1] }}
                className="text-3xl sm:text-5xl lg:text-[3.5rem] font-extrabold leading-[1.2] tracking-tight text-white [text-wrap:balance]"
              >
                تعلّم صيانة الموبايل باحتراف
              </motion.h1>

              <motion.p
                initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                className="max-w-xl text-base sm:text-lg leading-8 text-slate-300"
              >
                ابدأ مسارك المهني في صيانة الهواتف الذكية مع Soft Empire (إمبراطورية السوفت) عبر مناهج تطبيقية متكاملة في السوفت وير أونلاين وأوفلاين، والهارد وير المجهري، ومخططات البورد فيو، وإدارة سيرفرات الموبايل لأشهر الماركات العالمية.
              </motion.p>

              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-wrap items-center gap-4 pt-2"
              >
                <button
                  type="button"
                  onClick={() => onNavigate('/courses')}
                  className="cursor-pointer inline-flex items-center gap-2 whitespace-nowrap rounded-2xl bg-[#2F6BFF] px-7 py-3.5 text-base font-bold text-white shadow-[0_0_28px_-4px_rgba(47,107,255,0.75)] hover:bg-[#2459DF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <span>ابدأ التعلّم</span>
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/servers')}
                  className="cursor-pointer inline-flex items-center gap-2 whitespace-nowrap rounded-2xl border border-sky-400/25 bg-slate-900/60 px-7 py-3.5 text-base font-semibold text-slate-100 hover:border-cyan-400/60 hover:bg-slate-800/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <span>تصفح الكورسات والسيرفرات</span>
                </button>
              </motion.div>
            </div>

            {/* Hero Media Column */}
            <div className="lg:col-span-6 relative flex items-stretch">
              <div className="relative w-full overflow-hidden rounded-3xl border border-sky-400/20 bg-slate-900/70 shadow-[0_24px_70px_-20px_rgba(47,107,255,0.35)]">
                <ResilientImage
                  src="/src/assets/images/hero_repair_lab_1796497857984.jpg"
                  alt="معمل صيانة الموبايل والميكروسولدرينج في Soft Empire (إمبراطورية السوفت)"
                  lazy={false}
                  className="h-72 sm:h-96 lg:h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0E1A]/85 via-transparent to-transparent" />

                {/* Floating domain icons */}
                <div
                  aria-hidden="true"
                  className="animate-float-slow pointer-events-none absolute top-5 left-5 hidden sm:flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-400/30 bg-[#0D1428]/85 backdrop-blur-md text-cyan-300 shadow-lg"
                >
                  <Cpu className="h-5 w-5" />
                </div>
                <div
                  aria-hidden="true"
                  className="animate-float-slow pointer-events-none absolute top-20 right-5 hidden sm:flex h-11 w-11 items-center justify-center rounded-2xl border border-[#2F6BFF]/40 bg-[#0D1428]/85 backdrop-blur-md text-[#60A5FA] shadow-lg"
                  style={{ animationDelay: '1.4s' }}
                >
                  <Smartphone className="h-5 w-5" />
                </div>

                <div className="absolute bottom-5 right-5 left-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0A0E1A]/80 px-5 py-3.5 backdrop-blur-md">
                  <div>
                    <p className="text-xs text-cyan-300 font-semibold">معمل دسوق التدريبي · كفر الشيخ</p>
                    <p className="text-sm font-bold text-white">تطبيق عملي على أحدث البوردات والبوكسات</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('/about')}
                    className="cursor-pointer whitespace-nowrap text-xs font-semibold text-sky-300 hover:text-white transition-colors"
                  >
                    استكشف المعمل
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Stats Counters Strip (4-column full width below split) */}
          <FadeSlideUp delay={0.1} className="mt-14">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="glass-card rounded-2xl p-6">
                <div className="flex items-center justify-between">
                  <span className="text-2xl sm:text-3xl font-extrabold text-white">
                    <AnimatedCounter target={4850} prefix="+" />
                  </span>
                  <Users className="h-5 w-5 text-[#2F6BFF]" />
                </div>
                <p className="mt-2 text-sm text-slate-400">متدرب في مصر والشرق الأوسط</p>
              </div>

              <div className="glass-card rounded-2xl p-6">
                <div className="flex items-center justify-between">
                  <span className="text-2xl sm:text-3xl font-extrabold text-white">
                    <AnimatedCounter target={courses.length || 4} />
                  </span>
                  <HardDrive className="h-5 w-5 text-cyan-400" />
                </div>
                <p className="mt-2 text-sm text-slate-400">مسارات تدريبية تخصصية</p>
              </div>

              <div className="glass-card rounded-2xl p-6">
                <div className="flex items-center justify-between">
                  <span className="text-2xl sm:text-3xl font-extrabold text-white">
                    <AnimatedCounter target={176} prefix="+" />
                  </span>
                  <Wrench className="h-5 w-5 text-violet-400" />
                </div>
                <p className="mt-2 text-sm text-slate-400">ساعة تدريب عملي وتطبيقي</p>
              </div>

              <div className="glass-card rounded-2xl p-6">
                <div className="flex items-center justify-between">
                  <span className="text-2xl sm:text-3xl font-extrabold text-white">
                    <AnimatedCounter target={brands.length || 12} />
                  </span>
                  <Server className="h-5 w-5 text-cyan-400" />
                </div>
                <p className="mt-2 text-sm text-slate-400">ماركة عالمية في كتالوج السيرفرات</p>
              </div>
            </div>
          </FadeSlideUp>
        </div>
      </section>

      {/* Our Services (خدماتنا) Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 border-b border-sky-400/10">
        <div className="mb-8 overflow-hidden rounded-2xl border border-sky-400/15">
          <ResponsiveBanner
            desktopSrc="https://files.catbox.moe/prkrre.png"
            mobileSrc="https://files.catbox.moe/verlsy.png"
            alt="بنر قسم خدماتنا – خدمات السوفت وير وتفعيل الأدوات في Soft Empire"
          />
        </div>

        <div className="space-y-6 mb-8">
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white">
              خدماتنا
            </h2>
            <p className="text-sm sm:text-base text-slate-300">
              كل خدمات السوفت وير للفنيين في مكان واحد
            </p>
          </div>

          <form
            onSubmit={handleServiceSearchSubmit}
            className="relative w-full"
          >
            <div className="relative flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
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
                  className="min-h-[48px] w-full rounded-2xl border border-[#1e293b] bg-[#0D1324]/90 py-3 pr-12 pl-4 text-sm sm:text-base text-white placeholder:text-slate-500 focus:border-[#22d3ee] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="cursor-pointer inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#2F6BFF] px-5 py-3 text-sm font-bold text-white hover:bg-[#2459DF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <span>بحث</span>
                <ArrowLeft className="h-4 w-4 hidden sm:inline" />
              </button>
            </div>

            {showSuggestions && searchSuggestions.length > 0 && (
              <div className="absolute right-0 left-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0D1324] shadow-2xl">
                {searchSuggestions.map((srv) => (
                  <button
                    key={srv.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setShowSuggestions(false);
                      onNavigate(`/services?q=${encodeURIComponent(srv.name)}`);
                    }}
                    className="cursor-pointer flex min-h-[44px] w-full items-center justify-between gap-3 border-b border-slate-800/70 px-4 py-2.5 text-right text-sm text-slate-200 last:border-b-0 hover:bg-slate-800/70"
                  >
                    <span className="truncate font-semibold" dir="auto">
                      {srv.name}
                    </span>
                    <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-cyan-300">
                      {formatCardPriceEgp(srv.price_egp)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </form>
        </div>

        {catalogLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 13 }).map((_, idx) => (
              <div
                key={idx}
                className="h-[158px] rounded-2xl border border-[#1e293b] bg-slate-900/40 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {catalogSections.map((sec) => (
              <a
                key={sec.id}
                href={`/services?section=${sec.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`/services?section=${sec.id}`);
                }}
                style={{ '--sec-accent': sec.accent } as CSSProperties}
                className="service-section-card group flex flex-col justify-between rounded-2xl border border-[#1e293b] bg-[#0D1324]/85 p-5 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <div className="space-y-3">
                  <div
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${sec.accent}1f` }}
                  >
                    <ServiceCategoryIcon
                      name={sec.icon}
                      color={sec.accent}
                      className="h-5 w-5"
                    />
                  </div>
                  <h3 className="text-[18px] font-bold leading-snug text-white group-hover:text-sky-200 transition-colors">
                    {sec.display_name_ar}
                  </h3>
                  <p className="text-[13px] leading-relaxed text-[#94a3b8] line-clamp-1">
                    {sec.tagline_ar}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800/70 pt-3">
                  <span
                    className="text-xs font-bold tabular-nums"
                    style={{ color: sec.accent }}
                  >
                    من {formatMinPriceEgp(sec.min_price_egp)}
                  </span>
                  <span className="text-xs font-medium text-slate-400 tabular-nums">
                    {sec.service_count} خدمة
                  </span>
                </div>
              </a>
            ))}
          </div>
        )}

        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => onNavigate('/services')}
            className="cursor-pointer inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#2F6BFF] px-7 py-3 text-sm font-bold text-white shadow-[0_0_24px_-6px_rgba(47,107,255,0.7)] hover:bg-[#2459DF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <span>كل الخدمات</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* Vulnerabilities (الثغرات) Block */}
      <VulnerabilitiesHomeBlock onNavigate={onNavigate} />

      {/* Maintenance Faults (أعطال الصيانة) Block */}
      <MaintenanceHomeBlock onNavigate={onNavigate} />

      {/* Featured Courses Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-8 overflow-hidden rounded-2xl border border-sky-400/15">
          <ResponsiveBanner
            desktopSrc="https://files.catbox.moe/r3l5wu.png"
            mobileSrc="https://files.catbox.moe/z3jn38.png"
            alt="بنر قسم الكورسات التدريبية الرئيسية في Soft Empire"
          />
        </div>

        <FadeSlideUp>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-sm font-semibold text-cyan-300">المسارات المعتمدة</p>
              <h2 className="mt-1 text-2xl sm:text-4xl font-extrabold text-white">
                الكورسات التدريبية الرئيسية
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/courses')}
              className="cursor-pointer inline-flex items-center gap-2 whitespace-nowrap text-sm font-semibold text-sky-300 hover:text-white transition-colors"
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
                className="glass-card h-80 rounded-2xl animate-pulse bg-slate-900/40"
              />
            ))}
          </div>
        ) : error ? (
          <div className="glass-card rounded-2xl p-8 text-center text-rose-300">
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
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0E1A] via-[#0A0E1A]/20 to-transparent" />
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-6 space-y-5">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className="text-cyan-300 font-semibold">
                          {COURSE_CATEGORY_LABELS[course.category] || course.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{course.duration}</span>
                        <span aria-hidden="true">·</span>
                        <span>{course.level}</span>
                      </div>

                      <h3 className="text-xl font-extrabold text-white group-hover:text-sky-300 transition-colors">
                        {course.title}
                      </h3>

                      <p className="text-sm leading-7 text-slate-300">
                        {course.shortDesc}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 border-t border-slate-800/80 pt-4">
                      <div>
                        <span className="text-xs text-slate-400 block">رسوم المسار</span>
                        <span className="text-lg font-extrabold text-white tabular-nums">
                          {course.price.toLocaleString('en-US')} {course.currency}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/courses/${course.slug}`)}
                        className="cursor-pointer whitespace-nowrap rounded-xl bg-[#2F6BFF] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#2459DF] transition-colors"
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
      <section className="border-y border-sky-400/10 bg-[#0D1222]/60 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 overflow-hidden rounded-2xl border border-sky-400/15">
            <ResponsiveBanner
              desktopSrc="https://files.catbox.moe/95d8sp.png"
              mobileSrc="https://files.catbox.moe/lzz1vb.png"
              alt="بنر قسم كتالوج سيرفرات الماركات العالمية في Soft Empire"
            />
          </div>

          <FadeSlideUp>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-sm font-semibold text-cyan-300">دعم شامل لجميع الأجهزة</p>
                <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-white">
                  كتالوج سيرفرات الماركات العالمية
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/servers')}
                className="cursor-pointer inline-flex items-center gap-2 whitespace-nowrap text-sm font-semibold text-sky-300 hover:text-white transition-colors"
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
                  className="glass-card glass-card-hover cursor-pointer flex w-full flex-col items-start justify-between rounded-2xl p-4 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]"
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: brand.accentColor }}
                    />
                    <span className="text-xs font-mono tabular-nums text-slate-400">
                      {brand.servicesCount || 0} خدمة
                    </span>
                  </div>
                  <div className="mt-4">
                    <div className="text-base font-extrabold text-white">
                      {brand.name}
                    </div>
                    <div className="text-xs text-slate-400">{brand.nameAr}</div>
                  </div>
                </button>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* Why Us Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-8 overflow-hidden rounded-2xl border border-sky-400/15">
          <ResponsiveBanner
            desktopSrc="https://files.catbox.moe/ypo1we.png"
            mobileSrc="https://files.catbox.moe/b8eda1.png"
            alt="بنر قسم لماذا تختار Soft Empire ومنهجية التدريب"
          />
        </div>

        <FadeSlideUp>
          <div className="max-w-2xl mb-10">
            <p className="text-sm font-semibold text-cyan-300">منهجية التدريب</p>
            <h2 className="mt-1 text-2xl sm:text-4xl font-extrabold text-white">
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
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#2F6BFF]/15 text-[#60A5FA]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-extrabold text-white">{item.title}</h3>
                  <p className="text-sm leading-7 text-slate-300">{item.desc}</p>
                </div>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </section>

      {/* Testimonials */}
      <section className="border-t border-sky-400/10 bg-[#0D1222]/50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <FadeSlideUp>
            <div className="max-w-2xl mb-10">
              <p className="text-sm font-semibold text-cyan-300">نتائج الخريجين</p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-white">
                تجارب فنيين وأصحاب مراكز صيانة
              </h2>
            </div>
          </FadeSlideUp>

          <StaggerGrid className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <StaggerItem key={t.name}>
                <blockquote className="glass-card flex h-full flex-col justify-between rounded-2xl p-6 space-y-5">
                  <p className="text-sm leading-7 text-slate-200">«{t.quote}»</p>
                  <footer className="border-t border-slate-800/80 pt-4">
                    <div className="text-sm font-bold text-white">{t.name}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{t.role}</div>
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
            <p className="text-sm font-semibold text-cyan-300">الأسئلة الشائعة</p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-white">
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
                  <span className="text-base font-bold text-white">{faq.q}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-cyan-300 transition-transform duration-200 ${
                      open ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {open && (
                  <div className="border-t border-slate-800/80 px-6 pb-5 pt-4 text-sm leading-7 text-slate-300">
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
