import { useEffect } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Barcode,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  CloudOff,
  CreditCard,
  FileSpreadsheet,
  Headphones,
  Layers,
  MessageCircle,
  MonitorSmartphone,
  PlayCircle,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Store,
  Truck,
  UserCheck,
  Users,
  Wallet,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { applySeoMetadata } from '../lib/seo';

interface ShopSystemPageProps {
  onNavigate: (path: string) => void;
}

const WHATSAPP_NUMBER = '201001676476';

const START_FREE_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
  'مرحبًا، أرغب في بدء تجربة سيستم إدارة محلات الموبايلات مجانًا.'
)}`;

const REQUEST_QUOTE_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
  'مرحبًا، أرغب في طلب عرض سعر لسيستم إدارة محلات الموبايلات.'
)}`;

const QUICK_PERKS = [
  { label: 'بدون تركيب', icon: CloudOff },
  { label: 'شغال على أي جهاز', icon: MonitorSmartphone },
  { label: 'بياناتك محفوظة', icon: ShieldCheck },
  { label: 'دعم على واتساب', icon: Headphones },
];

const SYSTEM_FEATURES = [
  {
    title: 'المبيعات والفواتير',
    description: 'إصدار فواتير بيع واضحة وطباعتها بسرعة مع تسجيل طريقة الدفع لكل عملية.',
    icon: Receipt,
    tone: 'bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300',
    ring: 'border-teal-500/20',
  },
  {
    title: 'المخزون والباركود',
    description: 'متابعة الكميات والأجهزة وقطع الغيار بمسح الباركود بدون جرد يدوي مرهق.',
    icon: Barcode,
    tone: 'bg-sky-500/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300',
    ring: 'border-sky-500/20',
  },
  {
    title: 'الصيانة وأوامر الشغل',
    description: 'تذكرة منظّمة لكل جهاز من لحظة الاستلام والفحص لحد التسليم للعميل.',
    icon: Wrench,
    tone: 'bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300',
    ring: 'border-amber-500/25',
  },
  {
    title: 'العملاء وسجل كل عميل',
    description: 'ملف متكامل لكل عميل يضم فواتيره السابقة وأجهزة الصيانة والملاحظات.',
    icon: Users,
    tone: 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
    ring: 'border-emerald-500/20',
  },
  {
    title: 'الموردين والمشتريات',
    description: 'تسجيل فواتير الشراء وحسابات الموردين وتحديث رصيد المخزن تلقائيًا.',
    icon: Truck,
    tone: 'bg-indigo-500/12 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300',
    ring: 'border-indigo-500/20',
  },
  {
    title: 'التقسيط والأقساط',
    description: 'جدولة الأقساط ومتابعة مواعيد السداد والمدفوع والمتبقي لكل عميل بدقة.',
    icon: CalendarClock,
    tone: 'bg-rose-500/12 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300',
    ring: 'border-rose-500/20',
  },
  {
    title: 'الخزينة والكاش',
    description: 'معرفة اللي دخل واللي خرج من الدرج لحظة بلحظة مع تسليم وردية واضح.',
    icon: Wallet,
    tone: 'bg-cyan-500/12 text-cyan-800 dark:bg-cyan-400/15 dark:text-cyan-300',
    ring: 'border-cyan-500/20',
  },
  {
    title: 'الديون والمستحقات',
    description: 'رؤية واضحة لفلوسك عند العملاء ومستحقات الموردين من شاشة واحدة.',
    icon: CreditCard,
    tone: 'bg-orange-500/12 text-orange-800 dark:bg-orange-400/15 dark:text-orange-300',
    ring: 'border-orange-500/20',
  },
  {
    title: 'المرتجعات والاستبدال',
    description: 'تسجيل المرتجع أو الاستبدال بسهولة مع تحديث المخزون والخزينة فورًا.',
    icon: RefreshCw,
    tone: 'bg-violet-500/12 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300',
    ring: 'border-violet-500/20',
  },
  {
    title: 'الموظفين والصلاحيات',
    description: 'تحديد اللي كل موظف يقدر يشوفه أو ينفّذه مع حفظ سجل كل حركة.',
    icon: UserCheck,
    tone: 'bg-teal-600/12 text-teal-800 dark:bg-teal-300/15 dark:text-teal-200',
    ring: 'border-teal-600/20',
  },
  {
    title: 'التقارير والأرباح',
    description: 'تقارير جاهزة للمبيعات والمصروفات وصافي الربح بدون حسابات يدوية.',
    icon: BarChart3,
    tone: 'bg-lime-600/12 text-lime-800 dark:bg-lime-400/15 dark:text-lime-300',
    ring: 'border-lime-600/20',
  },
  {
    title: 'الضمان والملحقات',
    description: 'متابعة فترات الضمان وتصنيف الإكسسوارات والملحقات لكل جهاز أو قطعة.',
    icon: ShieldCheck,
    tone: 'bg-emerald-600/12 text-emerald-800 dark:bg-emerald-300/15 dark:text-emerald-200',
    ring: 'border-emerald-600/20',
  },
];

const BEFORE_POINTS = [
  'دفاتر ورقية بتضيع أو تتلخبط مع ضغط الشغل اليومي',
  'أجهزة صيانة بيتلخبط ميعاد تسليمها أو بيانات أصحابها',
  'صعوبة معرفة الربح الحقيقي بعد خصم التكلفة والمصروفات',
  'مفاجآت نفاد قطع الغيار والأصناف المطلوبة فجأة',
  'فلوس برّه ومواعيد أقساط بتتنسى من غير متابعة واضحة',
];

const AFTER_POINTS = [
  'كل فاتورة وعملية بيع وصيانة محفوظة ومنظّمة في مكان واحد',
  'متابعة حالة كل جهاز من الاستلام لحد التسليم باسم العميل',
  'تقارير واضحة بتعرض لك مبيعاتك ومصروفاتك وربحك الفعلي',
  'تنبيهات مبكرة قبل ما أي قطعة أو صنف يخلص من المخزن',
  'كشف كامل بالديون والمستحقات ومواعيد الأقساط بضغطة واحدة',
];

const START_STEPS = [
  {
    number: '٠١',
    title: 'سجّل حسابك',
    description: 'افتح حساب محلك في خطوة بسيطة بدون تركيب برامج أو إعدادات معقدة.',
    icon: Store,
  },
  {
    number: '٠٢',
    title: 'ظبّط بيانات محلك',
    description: 'أضف اسم المحل وشعاره وتفاصيل الفاتورة والأصناف الأساسية عشان يبدأ شغلك مظبوط.',
    icon: Layers,
  },
  {
    number: '٠٣',
    title: 'سجّل أول فاتورة',
    description: 'ابدأ فورًا بتسجيل مبيعاتك أو أوامر الصيانة واطبع أول فاتورة منظّمة لعميلك.',
    icon: FileSpreadsheet,
  },
];

function HeroWorkflowVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[520px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 rounded-[36px] bg-gradient-to-br from-[#14A89A]/20 via-transparent to-[#F5C451]/18 blur-2xl"
      />
      <svg
        viewBox="0 0 520 400"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="رسم توضيحي لمراحل إدارة شغل محل الموبايل من استلام الجهاز حتى طباعة الفاتورة"
        className="relative z-10 h-auto w-full drop-shadow-[0_20px_40px_rgba(7,25,28,0.16)]"
      >
        <defs>
          <linearGradient id="ss-panel" x1="0" y1="0" x2="520" y2="400" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#092124" />
            <stop offset="55%" stopColor="#0D3439" />
            <stop offset="100%" stopColor="#12484E" />
          </linearGradient>
          <linearGradient id="ss-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F5C451" />
            <stop offset="100%" stopColor="#E6A928" />
          </linearGradient>
          <linearGradient id="ss-teal" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2DD4BF" />
            <stop offset="100%" stopColor="#0E7C71" />
          </linearGradient>
        </defs>

        {/* Outer board */}
        <rect x="14" y="16" width="492" height="368" rx="28" fill="url(#ss-panel)" stroke="#2DD4BF" strokeOpacity="0.28" strokeWidth="1.5" />

        {/* Subtle geometric rings */}
        <circle cx="445" cy="70" r="85" stroke="#5EEAD4" strokeOpacity="0.09" strokeWidth="1.5" />
        <circle cx="72" cy="340" r="95" stroke="#F5C451" strokeOpacity="0.09" strokeWidth="1.5" />

        {/* Window top bar */}
        <rect x="38" y="40" width="444" height="38" rx="12" fill="#FFFFFF" fillOpacity="0.06" />
        <circle cx="456" cy="59" r="5" fill="#F5C451" />
        <circle cx="438" cy="59" r="5" fill="#2DD4BF" />
        <circle cx="420" cy="59" r="5" fill="#FFFFFF" fillOpacity="0.35" />
        <rect x="60" y="53" width="110" height="12" rx="6" fill="#FFFFFF" fillOpacity="0.16" />
        <rect x="182" y="53" width="60" height="12" rx="6" fill="#2DD4BF" fillOpacity="0.32" />

        {/* Step 1 (Right in RTL): Device intake */}
        <g transform="translate(332, 102)">
          <rect width="144" height="148" rx="20" fill="#FFFFFF" fillOpacity="0.08" stroke="#5EEAD4" strokeOpacity="0.25" />
          <rect x="44" y="20" width="56" height="92" rx="10" fill="#0A1F22" stroke="#5EEAD4" strokeWidth="2.2" />
          <rect x="62" y="27" width="20" height="4" rx="2" fill="#5EEAD4" fillOpacity="0.65" />
          <rect x="53" y="40" width="38" height="52" rx="5" fill="#14A89A" fillOpacity="0.28" />
          <path d="M64 66L70 72L82 58" stroke="#F5C451" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="72" cy="102" r="3" fill="#5EEAD4" fillOpacity="0.7" />
          <rect x="26" y="124" width="92" height="9" rx="4.5" fill="#E9F2EE" fillOpacity="0.78" />
        </g>

        {/* Connector arrow 1 (Right -> Middle, RTL) */}
        <path d="M324 176H298M306 168L298 176L306 184" stroke="#F5C451" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

        {/* Step 2 (Middle): Inventory & Barcode */}
        <g transform="translate(188, 102)">
          <rect width="102" height="148" rx="20" fill="#FFFFFF" fillOpacity="0.08" stroke="#F5C451" strokeOpacity="0.32" />
          <rect x="18" y="26" width="66" height="48" rx="10" fill="url(#ss-teal)" fillOpacity="0.28" stroke="#5EEAD4" strokeWidth="1.6" />
          <path d="M28 50H74" stroke="#F5C451" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="30" y="37" width="4" height="26" rx="1.5" fill="#FFFFFF" fillOpacity="0.85" />
          <rect x="38" y="37" width="2.5" height="26" rx="1" fill="#FFFFFF" fillOpacity="0.75" />
          <rect x="44" y="37" width="6" height="26" rx="1.5" fill="#FFFFFF" fillOpacity="0.9" />
          <rect x="54" y="37" width="3" height="26" rx="1" fill="#FFFFFF" fillOpacity="0.75" />
          <rect x="61" y="37" width="5" height="26" rx="1.5" fill="#FFFFFF" fillOpacity="0.85" />
          <rect x="70" y="37" width="3" height="26" rx="1" fill="#FFFFFF" fillOpacity="0.7" />
          <rect x="18" y="88" width="66" height="10" rx="5" fill="#FFFFFF" fillOpacity="0.2" />
          <rect x="18" y="106" width="44" height="10" rx="5" fill="#5EEAD4" fillOpacity="0.45" />
          <rect x="20" y="124" width="62" height="9" rx="4.5" fill="#E9F2EE" fillOpacity="0.78" />
        </g>

        {/* Connector arrow 2 (Middle -> Left, RTL) */}
        <path d="M180 176H154M162 168L154 176L162 184" stroke="#F5C451" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

        {/* Step 3 (Left in RTL): Printed Invoice */}
        <g transform="translate(44, 102)">
          <rect width="102" height="148" rx="20" fill="#FFFFFF" fillOpacity="0.95" />
          <rect x="18" y="20" width="66" height="10" rx="5" fill="#0B2D31" />
          <rect x="18" y="42" width="66" height="6" rx="3" fill="#CBD5D1" />
          <rect x="34" y="56" width="50" height="6" rx="3" fill="#CBD5D1" />
          <rect x="18" y="70" width="66" height="6" rx="3" fill="#CBD5D1" />
          <line x1="18" y1="88" x2="84" y2="88" stroke="#DCE5E0" strokeWidth="2" strokeDasharray="4 4" />
          <rect x="18" y="98" width="66" height="18" rx="6" fill="url(#ss-gold)" />
          <path d="M40 107H62" stroke="#0B1F1C" strokeWidth="3" strokeLinecap="round" />
          <path d="M14 134L22 128L30 134L38 128L46 134L54 128L62 134L70 128L78 134L86 128L88 134" stroke="#0E7C71" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>

        {/* Bottom overview ribbon (abstract bars, zero fake numbers) */}
        <g transform="translate(44, 276)">
          <rect width="432" height="82" rx="20" fill="#FFFFFF" fillOpacity="0.07" stroke="#FFFFFF" strokeOpacity="0.12" />
          {/* Bar chart illustration */}
          <rect x="28" y="48" width="18" height="20" rx="5" fill="#2DD4BF" fillOpacity="0.45" />
          <rect x="54" y="34" width="18" height="34" rx="5" fill="#2DD4BF" fillOpacity="0.72" />
          <rect x="80" y="24" width="18" height="44" rx="5" fill="#F5C451" />
          <rect x="106" y="16" width="18" height="52" rx="5" fill="#2DD4BF" />
          {/* Abstract status rows on right */}
          <rect x="164" y="22" width="238" height="11" rx="5.5" fill="#FFFFFF" fillOpacity="0.16" />
          <rect x="248" y="22" width="154" height="11" rx="5.5" fill="url(#ss-teal)" />
          <rect x="164" y="46" width="238" height="11" rx="5.5" fill="#FFFFFF" fillOpacity="0.16" />
          <rect x="296" y="46" width="106" height="11" rx="5.5" fill="url(#ss-gold)" />
        </g>
      </svg>
    </div>
  );
}

function EfficiencySvg({ variant }: { variant: 'cash' | 'time' | 'profit' | 'stock' }) {
  if (variant === 'cash') {
    return (
      <svg viewBox="0 0 220 120" fill="none" className="h-28 w-full max-w-[220px]" aria-hidden="true">
        <rect x="12" y="16" width="196" height="88" rx="16" fill="currentColor" fillOpacity="0.06" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.5" />
        <circle cx="164" cy="60" r="24" fill="#14A89A" fillOpacity="0.18" stroke="#0E7C71" strokeWidth="2" />
        <path d="M154 60L161 67L175 52" stroke="#0E7C71" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="34" y="34" width="90" height="10" rx="5" fill="currentColor" fillOpacity="0.22" />
        <rect x="52" y="54" width="72" height="10" rx="5" fill="#F5C451" fillOpacity="0.85" />
        <rect x="34" y="74" width="90" height="10" rx="5" fill="currentColor" fillOpacity="0.16" />
      </svg>
    );
  }
  if (variant === 'time') {
    return (
      <svg viewBox="0 0 220 120" fill="none" className="h-28 w-full max-w-[220px]" aria-hidden="true">
        <rect x="12" y="16" width="196" height="88" rx="16" fill="currentColor" fillOpacity="0.06" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.5" />
        <circle cx="160" cy="60" r="26" fill="#0EA5E9" fillOpacity="0.16" stroke="#0284C7" strokeWidth="2" />
        <path d="M160 44V60L149 67" stroke="#0284C7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="34" y="36" width="84" height="16" rx="8" fill="#0284C7" fillOpacity="0.8" />
        <path d="M56 44H96" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="34" y="66" width="84" height="16" rx="8" fill="currentColor" fillOpacity="0.14" />
        <path d="M62 74H96" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (variant === 'profit') {
    return (
      <svg viewBox="0 0 220 120" fill="none" className="h-28 w-full max-w-[220px]" aria-hidden="true">
        <rect x="12" y="16" width="196" height="88" rx="16" fill="currentColor" fillOpacity="0.06" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.5" />
        <rect x="148" y="64" width="18" height="24" rx="5" fill="#10B981" fillOpacity="0.45" />
        <rect x="120" y="50" width="18" height="38" rx="5" fill="#10B981" fillOpacity="0.72" />
        <rect x="92" y="36" width="18" height="52" rx="5" fill="#F5C451" />
        <rect x="64" y="28" width="18" height="60" rx="5" fill="#0E7C71" />
        <path d="M158 54L128 42L100 32L70 22" stroke="#0E7C71" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M76 20L68 21L72 29" stroke="#0E7C71" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 220 120" fill="none" className="h-28 w-full max-w-[220px]" aria-hidden="true">
      <rect x="12" y="16" width="196" height="88" rx="16" fill="currentColor" fillOpacity="0.06" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.5" />
      <rect x="34" y="34" width="110" height="14" rx="7" fill="currentColor" fillOpacity="0.14" />
      <rect x="64" y="34" width="80" height="14" rx="7" fill="#0E7C71" fillOpacity="0.82" />
      <rect x="34" y="56" width="110" height="14" rx="7" fill="currentColor" fillOpacity="0.14" />
      <rect x="108" y="56" width="36" height="14" rx="7" fill="#F59E0B" />
      <rect x="34" y="78" width="110" height="14" rx="7" fill="currentColor" fillOpacity="0.14" />
      <rect x="78" y="78" width="66" height="14" rx="7" fill="#14A89A" fillOpacity="0.72" />
      <circle cx="174" cy="63" r="19" fill="#F59E0B" fillOpacity="0.18" stroke="#D97706" strokeWidth="2" />
      <path d="M174 54V64M174 71H174.02" stroke="#D97706" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

const EFFICIENCY_BLOCKS = [
  {
    title: 'بيمنع تسريب الفلوس',
    description: 'كل حركة مالية مسجّلة، ومفيش فاتورة بتتنسى.',
    icon: ShieldCheck,
    iconTone: 'bg-teal-500/14 text-teal-700 dark:bg-teal-400/16 dark:text-teal-300',
    surfaceTone: 'from-teal-500/[0.06] to-transparent',
    variant: 'cash' as const,
  },
  {
    title: 'بيوفّر وقت الموظف',
    description: 'بدل الدفاتر، كل حاجة بضغطة.',
    icon: Zap,
    iconTone: 'bg-sky-500/14 text-sky-700 dark:bg-sky-400/16 dark:text-sky-300',
    surfaceTone: 'from-sky-500/[0.06] to-transparent',
    variant: 'time' as const,
  },
  {
    title: 'بيوريك أرباحك الحقيقية',
    description: 'تقارير جاهزة بدل الحساب اليدوي.',
    icon: BarChart3,
    iconTone: 'bg-emerald-500/14 text-emerald-700 dark:bg-emerald-400/16 dark:text-emerald-300',
    surfaceTone: 'from-emerald-500/[0.06] to-transparent',
    variant: 'profit' as const,
  },
  {
    title: 'بيمنع نفاد المخزون',
    description: 'تنبيه لما القطعة تقرب تخلص.',
    icon: BellRing,
    iconTone: 'bg-amber-500/16 text-amber-800 dark:bg-amber-400/16 dark:text-amber-300',
    surfaceTone: 'from-amber-500/[0.07] to-transparent',
    variant: 'stock' as const,
  },
];

function ActionButtons({
  onNavigate,
  centered = false,
}: {
  onNavigate: (path: string) => void;
  centered?: boolean;
}) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3.5 ${
        centered ? 'justify-center' : 'justify-start'
      }`}
    >
      <a
        href={START_FREE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="group inline-flex w-full sm:w-auto min-h-[54px] items-center justify-center gap-2.5 whitespace-nowrap rounded-2xl bg-[#F5C451] px-8 py-3.5 text-base font-extrabold text-[#0B1F1C] shadow-[0_12px_28px_-6px_rgba(245,196,81,0.5)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#FAD16B] hover:shadow-[0_16px_34px_-6px_rgba(245,196,81,0.68)] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B2D31]"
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
        onClick={() => onNavigate('/how-it-works')}
        className="cursor-pointer group inline-flex w-full sm:w-auto min-h-[54px] items-center justify-center gap-2.5 whitespace-nowrap rounded-2xl border border-white/30 bg-white/[0.08] px-8 py-3.5 text-base font-bold text-white backdrop-blur-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-white/55 hover:bg-white/[0.16] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B2D31]"
      >
        <PlayCircle
          className="h-5 w-5 text-[#5EEAD4] transition-transform duration-200 group-hover:scale-110"
          strokeWidth={2}
          aria-hidden="true"
        />
        <span>شرح السيستم</span>
      </button>

      <a
        href={REQUEST_QUOTE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="group inline-flex w-full sm:w-auto min-h-[54px] items-center justify-center gap-2.5 whitespace-nowrap rounded-2xl border border-white/30 bg-white/[0.08] px-8 py-3.5 text-base font-bold text-white backdrop-blur-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-white/60 hover:bg-white/[0.16] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B2D31]"
      >
        <MessageCircle className="h-5 w-5 text-[#5EEAD4]" strokeWidth={2} aria-hidden="true" />
        <span>اطلب عرض سعر</span>
      </a>
    </div>
  );
}

export function ShopSystemPage({ onNavigate }: ShopSystemPageProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  useEffect(() => {
    applySeoMetadata({
      title: 'سيستم إدارة محلات الموبايلات | Soft Empire (إمبراطورية السوفت)',
      description:
        'كل شغل محل الموبايل في مكان واحد — مبيعات، فواتير، مخزون وباركود، صيانة وأوامر شغل، عملاء، موردين، أقساط، خزينة وتقارير أرباح.',
      path: '/shop-system',
    });
  }, []);

  const reveal = (delay = 0) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 18 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.18 },
          transition: { duration: 0.45, delay, ease: [0.16, 1, 0.3, 1] as const },
        };

  return (
    <div className="relative overflow-x-clip bg-[var(--bg)] text-[var(--ink)]">
      {/* 1) Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#07191C] via-[#0B2D31] to-[#11424A] text-white">
        {/* Subtle geometric shapes in background */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 600"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
          preserveAspectRatio="xMidYMid slice"
        >
          <circle cx="140" cy="110" r="170" stroke="#5EEAD4" strokeWidth="1" fill="none" opacity="0.3" />
          <circle cx="1080" cy="510" r="210" stroke="#F5C451" strokeWidth="1" fill="none" opacity="0.28" />
          <rect x="920" y="60" width="120" height="120" rx="28" stroke="#5EEAD4" strokeWidth="1" fill="none" opacity="0.22" transform="rotate(16 980 120)" />
          <rect x="160" y="390" width="140" height="140" rx="32" stroke="#F5C451" strokeWidth="1" fill="none" opacity="0.18" transform="rotate(-14 230 460)" />
        </svg>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-28 h-80 w-80 rounded-full bg-teal-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-[#F5C451]/14 blur-3xl"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="mb-8">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="cursor-pointer inline-flex items-center gap-2 text-sm font-semibold text-[#C8E4DE] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5EEAD4] rounded-lg px-1 py-0.5"
            >
              <ArrowRight className="h-4 w-4 text-[#F5C451]" aria-hidden="true" />
              <span>العودة للرئيسية</span>
            </button>
          </div>

          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6 text-right">
              <p className="text-sm font-bold text-[#F5C451] tracking-wide">
                إمبراطورية السوفت · حلول إدارة المحلات
              </p>
              <h1
                className="mt-3 text-3xl sm:text-5xl lg:text-[3.35rem] font-extrabold leading-[1.24] text-white"
                style={{ textWrap: 'balance' }}
              >
                سيستم إدارة محلات الموبايلات
              </h1>
              <p className="mt-5 max-w-xl text-base sm:text-xl leading-8 text-[#D3E5E1]">
                كل شغل المحل في مكان واحد — من أول ما الجهاز يدخل لحد ما الفاتورة تتطبع.
              </p>

              <div className="mt-8 sm:mt-10">
                <ActionButtons onNavigate={onNavigate} />
              </div>
            </div>

            <div className="lg:col-span-6">
              <HeroWorkflowVisual />
            </div>
          </div>
        </div>
      </section>

      {/* 2) Quick 4-Perks Strip */}
      <section aria-label="أبرز مزايا التشغيل" className="border-b border-[var(--divider)] bg-[var(--surface)]">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {QUICK_PERKS.map((perk) => {
              const Icon = perk.icon;
              return (
                <div
                  key={perk.label}
                  className="flex items-center justify-start gap-3.5 rounded-2xl bg-[var(--surface-muted)]/60 px-5 py-4"
                >
                  <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--link-and-active)] border border-[var(--border)]">
                    <Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                  </div>
                  <span className="text-base font-bold text-[var(--ink)]">{perk.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3) 12-Feature Grid */}
      <section className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-24 left-0 h-64 w-64 rounded-full bg-[var(--brand)]/6 blur-3xl"
        />

        <motion.div {...reveal()} className="relative z-10 mx-auto max-w-3xl text-center mb-12">
          <p className="text-sm font-bold text-[var(--link-and-active)]">كل أدوات المحل اليومية</p>
          <h2
            className="mt-2 text-2xl sm:text-4xl font-extrabold text-[var(--ink)]"
            style={{ textWrap: 'balance' }}
          >
            أقسام منظّمة بتغطّي كل تفاصيل شغلك
          </h2>
          <p className="mt-3 text-base sm:text-lg leading-8 text-[var(--text-muted)]">
            بدل ما تعتمد على دفاتر متفرقة أو برامج منفصلة، كل قسم مترابط مع التاني داخل شاشة واحدة سهلة.
          </p>
        </motion.div>

        <div className="relative z-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {SYSTEM_FEATURES.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <motion.article
                key={feature.title}
                {...reveal(Math.min(idx * 0.03, 0.24))}
                className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow)] transition-transform duration-200 hover:-translate-y-1 hover:border-[var(--brand)]"
              >
                <div
                  className={`inline-flex h-13 w-13 items-center justify-center rounded-2xl border ${feature.ring} ${feature.tone}`}
                >
                  <Icon className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
                </div>
                <h3 className="mt-5 text-lg font-extrabold text-[var(--ink)]">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm sm:text-[15px] leading-7 text-[var(--text-muted)]">
                  {feature.description}
                </p>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* 4) How It Boosts Shop Efficiency (4 large visual blocks) */}
      <section className="border-y border-[var(--divider)] bg-[var(--surface)] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div {...reveal()} className="mx-auto max-w-3xl text-center mb-12">
            <p className="text-sm font-bold text-[var(--link-and-active)]">تأثير مباشر على يومك</p>
            <h2
              className="mt-2 text-2xl sm:text-4xl font-extrabold text-[var(--ink)]"
              style={{ textWrap: 'balance' }}
            >
              إزاي السيستم بيرفع كفاءة شغلك
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {EFFICIENCY_BLOCKS.map((block, idx) => {
              const Icon = block.icon;
              return (
                <motion.div
                  key={block.title}
                  {...reveal(idx * 0.06)}
                  className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 rounded-[24px] border border-[var(--border)] bg-gradient-to-br ${block.surfaceTone} bg-[var(--bg)] p-6 sm:p-8 shadow-[var(--shadow)]`}
                >
                  <div className="flex-1 text-right">
                    <div
                      className={`inline-flex h-14 w-14 items-center justify-center rounded-2xl ${block.iconTone}`}
                    >
                      <Icon className="h-7 w-7" strokeWidth={2} aria-hidden="true" />
                    </div>
                    <h3 className="mt-5 text-xl sm:text-2xl font-extrabold text-[var(--ink)]">
                      {block.title}
                    </h3>
                    <p className="mt-2.5 text-base leading-8 text-[var(--text-muted)]">
                      {block.description}
                    </p>
                  </div>

                  <div className="w-full sm:w-[210px] shrink-0 flex justify-center text-[var(--ink)]">
                    <EfficiencySvg variant={block.variant} />
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5) Before & After Comparison */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <motion.div {...reveal()} className="mx-auto max-w-3xl text-center mb-12">
          <p className="text-sm font-bold text-[var(--link-and-active)]">الفرق العملي جوه المحل</p>
          <h2
            className="mt-2 text-2xl sm:text-4xl font-extrabold text-[var(--ink)]"
            style={{ textWrap: 'balance' }}
          >
            قبل وبعد ما تشتغل بالسيستم
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
          {/* Before */}
          <motion.div
            {...reveal(0)}
            className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-9 shadow-[var(--shadow)]"
          >
            <div className="flex items-center gap-3 pb-5 border-b border-[var(--divider)]">
              <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)]">
                <X className="h-6 w-6" strokeWidth={2.4} aria-hidden="true" />
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-[var(--ink)]">
                قبل السيستم
              </h3>
            </div>
            <ul className="mt-6 space-y-4">
              {BEFORE_POINTS.map((point) => (
                <li key={point} className="flex items-start gap-3 text-base leading-7 text-[var(--text-muted)]">
                  <span className="mt-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--danger-bg)] text-[var(--danger)]">
                    <X className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </motion.div>

          {/* After */}
          <motion.div
            {...reveal(0.08)}
            className="rounded-[24px] border border-[var(--brand)]/40 bg-gradient-to-br from-[#07191C] via-[#0B2D31] to-[#11424A] p-6 sm:p-9 text-white shadow-[0_20px_50px_-15px_rgba(7,25,28,0.4)]"
          >
            <div className="flex items-center gap-3 pb-5 border-b border-white/15">
              <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F5C451] text-[#0B1F1C]">
                <CheckCircle2 className="h-6 w-6" strokeWidth={2.3} aria-hidden="true" />
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-white">
                بعد السيستم
              </h3>
            </div>
            <ul className="mt-6 space-y-4">
              {AFTER_POINTS.map((point) => (
                <li key={point} className="flex items-start gap-3 text-base leading-7 text-[#E2EFEC]">
                  <span className="mt-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2DD4BF]/20 text-[#5EEAD4]">
                    <Check className="h-3.5 w-3.5" strokeWidth={2.6} aria-hidden="true" />
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      </section>

      {/* 6) How to Start (3 Steps) */}
      <section className="border-t border-[var(--divider)] bg-[var(--surface)] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div {...reveal()} className="mx-auto max-w-3xl text-center mb-12">
            <p className="text-sm font-bold text-[var(--link-and-active)]">بداية سريعة وسهلة</p>
            <h2
              className="mt-2 text-2xl sm:text-4xl font-extrabold text-[var(--ink)]"
              style={{ textWrap: 'balance' }}
            >
              إزاي تبدأ في ٣ خطوات
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {START_STEPS.map((step, idx) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.number}
                  {...reveal(idx * 0.07)}
                  className="relative rounded-[24px] border border-[var(--border)] bg-[var(--bg)] p-7 sm:p-8 shadow-[var(--shadow)]"
                >
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-5xl sm:text-6xl font-extrabold leading-none text-[var(--brand)] tabular-nums">
                      {step.number}
                    </span>
                    <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface-muted)] text-[var(--link-and-active)] border border-[var(--border)]">
                      <Icon className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
                    </div>
                  </div>

                  <h3 className="mt-6 text-xl font-extrabold text-[var(--ink)]">{step.title}</h3>
                  <p className="mt-2.5 text-base leading-7 text-[var(--text-muted)]">
                    {step.description}
                  </p>

                  {idx < START_STEPS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="hidden lg:inline-flex absolute top-1/2 -left-4 -translate-y-1/2 z-10 h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--link-and-active)] shadow-sm"
                    >
                      <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
                    </span>
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7) Closing Call to Action */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <motion.div
          {...reveal()}
          className="relative overflow-hidden rounded-[28px] border border-teal-400/25 bg-gradient-to-br from-[#07191C] via-[#0B2D31] to-[#11424A] px-6 py-12 sm:px-12 sm:py-16 text-center text-white shadow-[0_24px_60px_-15px_rgba(7,25,28,0.48)]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-teal-400/18 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-[#F5C451]/14 blur-3xl"
          />

          <div className="relative z-10 mx-auto max-w-2xl">
            <div className="mx-auto mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.1] border border-white/15 text-[#F5C451]">
              <Smartphone className="h-7 w-7" strokeWidth={2} aria-hidden="true" />
            </div>
            <h2
              className="text-2xl sm:text-4xl lg:text-[2.65rem] font-extrabold leading-[1.3] text-white"
              style={{ textWrap: 'balance' }}
            >
              جرّب السيستم مجانًا النهارده
            </h2>
            <p className="mt-4 text-base sm:text-lg leading-8 text-[#D0E2DE]">
              ابدأ بتنظيم مبيعاتك ومخزونك وصيانتك في مكان واحد، وفريقنا معاك على واتساب في أي وقت.
            </p>
            <div className="mt-9">
              <ActionButtons onNavigate={onNavigate} centered />
            </div>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
