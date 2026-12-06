import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Cpu,
  HardDrive,
  Microscope,
  Server,
  ShieldCheck,
  Smartphone,
  Users,
  Wrench,
} from 'lucide-react';
import {
  AnimatedCounter,
  CircuitBackdrop,
  FadeSlideUp,
  ResilientImage,
  StaggerGrid,
  StaggerItem,
} from '../components/MotionPrimitives';
import {
  ServiceCategoryIcon,
  STORE_SECTION_CARDS,
} from '../components/ServiceIcon';
import { apiRequest } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import { Brand, COURSE_CATEGORY_LABELS, Course } from '../types';

interface HomePageProps {
  onNavigate: (path: string) => void;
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
  const [courses, setCourses] = useState<Course[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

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
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div>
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

              <h1 className="text-3xl sm:text-5xl lg:text-[3.5rem] font-extrabold leading-[1.2] tracking-tight text-white [text-wrap:balance]">
                تعلّم صيانة الموبايل باحتراف
              </h1>

              <p className="max-w-xl text-base sm:text-lg leading-8 text-slate-300">
                ابدأ مسارك المهني في صيانة الهواتف الذكية مع Soft Empire (إمبراطورية السوفت) عبر مناهج تطبيقية متكاملة في السوفت وير أونلاين وأوفلاين، والهارد وير المجهري، ومخططات البورد فيو، وإدارة سيرفرات الموبايل لأشهر الماركات العالمية.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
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
              </div>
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

      {/* Featured Courses Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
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

      {/* Services Store 6-Card Grid Block */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <FadeSlideUp>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-sm font-semibold text-cyan-300">متجر الخدمات الرقمية</p>
              <h2 className="mt-1 text-2xl sm:text-4xl font-extrabold text-white">
                خدمات الصيانة الفورية والتفعيلات والبطاقات
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/services')}
              className="cursor-pointer inline-flex items-center gap-2 whitespace-nowrap text-sm font-semibold text-sky-300 hover:text-white transition-colors"
            >
              <span>دخول متجر الخدمات</span>
              <ArrowLeft className="h-4 w-4" />
            </button>
          </div>
        </FadeSlideUp>

        <StaggerGrid className="grid grid-cols-2 gap-4 lg:grid-cols-3 lg:gap-6">
          {STORE_SECTION_CARDS.map((sec) => (
            <StaggerItem key={sec.slug}>
              <button
                type="button"
                onClick={() => onNavigate(`/services/${sec.slug}`)}
                className="glass-card glass-card-hover group cursor-pointer flex h-full w-full flex-col justify-between rounded-2xl p-5 sm:p-6 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 group-hover:scale-105 transition-transform">
                      <ServiceCategoryIcon
                        name={sec.iconName}
                        color={sec.accentColor}
                        className="h-5 w-5"
                      />
                    </div>
                    <ArrowLeft className="h-4 w-4 text-slate-400 group-hover:text-cyan-300 transition-colors" />
                  </div>
                  <h3 className="text-base sm:text-lg font-extrabold text-white group-hover:text-sky-300 transition-colors">
                    {sec.name}
                  </h3>
                  <p className="text-xs sm:text-sm leading-6 text-slate-300">
                    {sec.description}
                  </p>
                </div>
                <div className="mt-5 pt-3 border-t border-slate-800/80 text-xs font-semibold text-cyan-300">
                  تصفح الخدمات والأسعار
                </div>
              </button>
            </StaggerItem>
          ))}
        </StaggerGrid>
      </section>

      {/* Supported Brands Strip */}
      <section className="border-y border-sky-400/10 bg-[#0D1222]/60 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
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
