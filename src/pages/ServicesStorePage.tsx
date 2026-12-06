import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Search,
  Sparkles,
  Timer,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  FadeSlideUp,
  StaggerGrid,
  StaggerItem,
} from '../components/MotionPrimitives';
import {
  ServiceCategoryIcon,
  STORE_SECTION_CARDS,
} from '../components/ServiceIcon';
import { ServiceOrderModal } from '../components/ServiceOrderModal';
import { apiRequest } from '../lib/api';
import { ServiceCategory, ServiceMetadata, StoreService } from '../types';

const FRP_BRANDS = [
  'Samsung',
  'Xiaomi',
  'Oppo',
  'Realme',
  'Infinix',
  'Tecno',
  'Vivo',
  'Huawei',
  'Honor',
  'Motorola',
];

const ANDROID_VERSIONS = [
  'Android 11',
  'Android 12',
  'Android 13',
  'Android 14',
  'Android 15',
];

const SECURITY_PATCHES = ['All Binary', 'تحديث 2024', 'تحديث 2025', 'تحديث 2026'];

const IPHONE_MODELS = [
  'جميع موديلات iPhone & iPad',
  'iPhone 11 - 16 Pro Max',
  'iPhone X - XS Max',
  'iPad',
];

const ICLOUD_TYPES = [
  { id: 'all', label: 'كل خدمات iCloud' },
  { id: 'check', label: 'فحص GSX & التقرير' },
  { id: 'activation_status', label: 'حالة التفعيل' },
  { id: 'fmi_off', label: 'إزالة FMI Off Clean' },
];

const UNLOCK_NETWORKS = [
  'AT&T USA',
  'T-Mobile USA',
  'Vodafone UK',
  'STC / Mobily الخليج',
  'أوروبا العام',
];

const SUBSCRIPTION_TYPES = ['يومي', 'شهري', 'سنوي', 'كريديت'];

const CHIPSETS = ['Qualcomm', 'MediaTek', 'Apple Silicon', 'Exynos', 'UFS / NAND'];

const GAMING_PLATFORMS = [
  'PUBG Mobile',
  'Free Fire',
  'Call of Duty Mobile',
  'Roblox',
  'Google Play',
  'Apple iTunes',
  'Steam & PlayStation & Xbox',
];

export function ServicesStorePage({
  sectionSlug,
  onNavigate,
}: {
  sectionSlug?: string;
  onNavigate: (path: string) => void;
}) {
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [services, setServices] = useState<StoreService[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Common Filters
  const [currency, setCurrency] = useState<'EGP' | 'USD'>('EGP');
  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('all');
  const [serviceTypeFilter, setServiceTypeFilter] = useState('all');
  const [priceRange, setPriceRange] = useState<'all' | 'under300' | '300to1000' | 'over1000'>('all');
  const [deliveryFilter, setDeliveryFilter] = useState<'all' | 'instant' | 'fast'>('all');
  const [sortBy, setSortBy] = useState<'popular' | 'cheapest' | 'fastest'>('popular');

  // Section-specific filters
  const [androidFilter, setAndroidFilter] = useState('all');
  const [patchFilter, setPatchFilter] = useState('all');
  const [iphoneModelFilter, setIphoneModelFilter] = useState('all');
  const [icloudTypeFilter, setIcloudTypeFilter] = useState('all');
  const [networkRegionFilter, setNetworkRegionFilter] = useState('all');
  const [subTypeFilter, setSubTypeFilter] = useState('all');
  const [chipsetFilter, setChipsetFilter] = useState('all');

  // Order Modal
  const [selectedService, setSelectedService] = useState<StoreService | null>(null);

  const activeCategory = useMemo(() => {
    if (!sectionSlug) return null;
    return (
      categories.find((c) => c.slug === sectionSlug) ||
      STORE_SECTION_CARDS.find((c) => c.slug === sectionSlug) ||
      null
    );
  }, [sectionSlug, categories]);

  // Reset section-specific filters on section change & update dynamic SEO tags
  useEffect(() => {
    setBrandFilter('all');
    setServiceTypeFilter('all');
    setAndroidFilter('all');
    setPatchFilter('all');
    setIphoneModelFilter('all');
    setIcloudTypeFilter('all');
    setNetworkRegionFilter('all');
    setSubTypeFilter('all');
    setChipsetFilter('all');
  }, [sectionSlug]);

  useEffect(() => {
    const titleText = activeCategory
      ? `${activeCategory.name} – متجر خدمات Soft Empire (إمبراطورية السوفت)`
      : 'متجر الخدمات الرقمية – Soft Empire (إمبراطورية السوفت)';
    const descText = activeCategory
      ? activeCategory.description
      : 'خدمات FRP، خدمات iCloud، فك الشفرة، تفعيلات أدوات السوفت وير والهارد وير، وشحن الألعاب والبطاقات بأفضل أسعار السوق المصري.';

    document.title = titleText;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', descText);
  }, [activeCategory]);

  useEffect(() => {
    apiRequest<ServiceCategory[]>('/api/store/categories')
      .then(setCategories)
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (sectionSlug) params.set('category', sectionSlug);
    if (brandFilter !== 'all') params.set('brand', brandFilter);
    if (serviceTypeFilter !== 'all') params.set('type', serviceTypeFilter);
    if (deliveryFilter !== 'all') params.set('delivery', deliveryFilter);
    if (sortBy) params.set('sort', sortBy);
    if (search.trim()) params.set('search', search.trim());
    if (priceRange === 'under300') params.set('maxPrice', '300');
    if (priceRange === '300to1000') {
      params.set('minPrice', '300');
      params.set('maxPrice', '1000');
    }
    if (priceRange === 'over1000') params.set('minPrice', '1000');

    apiRequest<StoreService[]>(`/api/store/services?${params.toString()}`)
      .then((data) => {
        if (!active) return;
        setServices(data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'تعذر تحميل الخدمات');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    sectionSlug,
    brandFilter,
    serviceTypeFilter,
    priceRange,
    deliveryFilter,
    sortBy,
    search,
  ]);

  const filteredServices = useMemo(() => {
    return services.filter((srv) => {
      let meta: ServiceMetadata = {};
      try {
        meta = JSON.parse(srv.metadataJson || '{}') as ServiceMetadata;
      } catch {
        meta = {};
      }
      if (
        sectionSlug === 'frp' &&
        androidFilter !== 'all' &&
        !meta.androidVersions?.includes(androidFilter)
      ) {
        return false;
      }
      if (
        sectionSlug === 'frp' &&
        patchFilter !== 'all' &&
        !meta.securityPatches?.includes(patchFilter)
      ) {
        return false;
      }
      if (
        sectionSlug === 'icloud' &&
        iphoneModelFilter !== 'all' &&
        !meta.iphoneModels?.includes(iphoneModelFilter)
      ) {
        return false;
      }
      if (
        sectionSlug === 'icloud' &&
        icloudTypeFilter !== 'all' &&
        meta.icloudServiceType !== icloudTypeFilter
      ) {
        return false;
      }
      if (
        sectionSlug === 'unlock' &&
        networkRegionFilter !== 'all' &&
        !meta.networkRegions?.includes(networkRegionFilter)
      ) {
        return false;
      }
      if (
        (sectionSlug === 'software-tools' || sectionSlug === 'hardware-tools') &&
        subTypeFilter !== 'all' &&
        !meta.subscriptionTypes?.includes(subTypeFilter)
      ) {
        return false;
      }
      if (
        sectionSlug === 'hardware-tools' &&
        chipsetFilter !== 'all' &&
        !meta.supportedChipsets?.includes(chipsetFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [
    services,
    sectionSlug,
    androidFilter,
    patchFilter,
    iphoneModelFilter,
    icloudTypeFilter,
    networkRegionFilter,
    subTypeFilter,
    chipsetFilter,
  ]);

  const serviceTypes = useMemo(() => {
    const set = new Set(services.map((s) => s.serviceType));
    return Array.from(set);
  }, [services]);

  const availableBrands = useMemo(() => {
    if (sectionSlug === 'frp') return FRP_BRANDS;
    if (sectionSlug === 'gaming-cards') return GAMING_PLATFORMS;
    const set = new Set(services.map((s) => s.brandName).filter(Boolean));
    return Array.from(set);
  }, [sectionSlug, services]);

  const renderStatusIndicator = (status: string) => {
    if (status === 'available') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>متاح</span>
        </span>
      );
    }
    if (status === 'coming_soon') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
          <Timer className="h-3.5 w-3.5" />
          <span>قريبًا</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-300">
        <XCircle className="h-3.5 w-3.5" />
        <span>غير متاح</span>
      </span>
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      {/* Top Section Banner */}
      <FadeSlideUp>
        <div className="glass-card rounded-3xl p-6 sm:p-9 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="flex items-center gap-3">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-sky-400/20 bg-[#0A0E1A]/90">
                <ServiceCategoryIcon
                  name={activeCategory?.iconName || 'Layers'}
                  color={activeCategory?.accentColor || '#2F6BFF'}
                  className="h-5 w-5"
                />
              </div>
              <span className="text-xs sm:text-sm font-semibold text-cyan-300">
                متجر الخدمات الرقمية
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-white">
              {activeCategory ? activeCategory.name : 'جميع خدمات المتجر الرقمي'}
            </h1>
            <p className="text-sm sm:text-base leading-7 text-slate-300">
              {activeCategory
                ? activeCategory.description
                : 'اختر القسم المطلوب أو ابحث في جميع خدمات FRP و iCloud وفك الشفرة وتفعيلات الأدوات وشحن الألعاب والبطاقات.'}
            </p>
          </div>

          {/* EGP / USD Currency Switch */}
          <div className="flex items-center gap-1 self-start lg:self-center rounded-2xl border border-sky-400/20 bg-[#0A0E1A]/80 p-1.5">
            <button
              type="button"
              onClick={() => setCurrency('EGP')}
              className={`cursor-pointer whitespace-nowrap rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-colors ${
                currency === 'EGP'
                  ? 'bg-[#2F6BFF] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              جنيه مصري (EGP)
            </button>
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              className={`cursor-pointer whitespace-nowrap rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-colors ${
                currency === 'USD'
                  ? 'bg-[#2F6BFF] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              دولار (USD)
            </button>
          </div>
        </div>
      </FadeSlideUp>

      {/* Section Switcher Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => onNavigate('/services')}
          className={`cursor-pointer whitespace-nowrap shrink-0 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
            !sectionSlug
              ? 'bg-[#2F6BFF] text-white'
              : 'bg-slate-900/70 text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          كل الأقسام
        </button>
        {STORE_SECTION_CARDS.map((sec) => {
          const active = sectionSlug === sec.slug;
          return (
            <button
              key={sec.slug}
              type="button"
              onClick={() => onNavigate(`/services/${sec.slug}`)}
              className={`cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
                active
                  ? 'bg-[#2F6BFF] text-white shadow-[0_0_18px_-4px_rgba(47,107,255,0.7)]'
                  : 'bg-slate-900/70 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <ServiceCategoryIcon
                name={sec.iconName}
                color={active ? '#FFFFFF' : sec.accentColor}
                className="h-4 w-4"
              />
              <span>{sec.name}</span>
            </button>
          );
        })}
      </div>

      {/* Filters & Search Bar */}
      <section className="glass-card rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <Search className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم الخدمة أو الموديل أو الأداة..."
              className="w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 py-2.5 pr-11 pl-4 text-sm text-white placeholder:text-slate-500 focus:border-[#2F6BFF] focus:outline-none"
            />
          </div>

          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            aria-label="تصفية حسب الماركة"
            className="lg:col-span-2 rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 px-3 py-2.5 text-sm text-white focus:border-[#2F6BFF] focus:outline-none"
          >
            <option value="all">كل الماركات / المنصات</option>
            {availableBrands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            value={serviceTypeFilter}
            onChange={(e) => setServiceTypeFilter(e.target.value)}
            aria-label="تصفية حسب نوع الخدمة"
            className="lg:col-span-2 rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 px-3 py-2.5 text-sm text-white focus:border-[#2F6BFF] focus:outline-none"
          >
            <option value="all">كل أنواع الخدمات</option>
            {serviceTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={priceRange}
            onChange={(e) =>
              setPriceRange(
                e.target.value as 'all' | 'under300' | '300to1000' | 'over1000'
              )
            }
            aria-label="نطاق السعر"
            className="lg:col-span-2 rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 px-3 py-2.5 text-sm text-white focus:border-[#2F6BFF] focus:outline-none"
          >
            <option value="all">كل الأسعار</option>
            <option value="under300">أقل من 300 ج.م</option>
            <option value="300to1000">300 – 1,000 ج.م</option>
            <option value="over1000">أكثر من 1,000 ج.م</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'popular' | 'cheapest' | 'fastest')
            }
            aria-label="ترتيب النتائج"
            className="lg:col-span-2 rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 px-3 py-2.5 text-sm text-white focus:border-[#2F6BFF] focus:outline-none"
          >
            <option value="popular">الأكثر طلباً</option>
            <option value="cheapest">الأقل سعراً</option>
            <option value="fastest">الأسرع تنفيذاً</option>
          </select>
        </div>

        {/* Section-Specific Filter Row */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800/80">
          {/* Delivery quick filter */}
          {[
            { id: 'all', label: 'كل أوقات التسليم' },
            { id: 'instant', label: 'تنفيذ فوري' },
            { id: 'fast', label: 'خلال ساعات' },
          ].map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() =>
                setDeliveryFilter(d.id as 'all' | 'instant' | 'fast')
              }
              className={`cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                deliveryFilter === d.id
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                  : 'bg-slate-900/60 text-slate-400 hover:text-white'
              }`}
            >
              {d.label}
            </button>
          ))}

          {sectionSlug === 'frp' && (
            <>
              <select
                value={androidFilter}
                onChange={(e) => setAndroidFilter(e.target.value)}
                className="rounded-lg border border-sky-400/20 bg-[#0A0E1A]/80 px-3 py-1.5 text-xs text-white"
              >
                <option value="all">كل إصدارات Android</option>
                {ANDROID_VERSIONS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
              <select
                value={patchFilter}
                onChange={(e) => setPatchFilter(e.target.value)}
                className="rounded-lg border border-sky-400/20 bg-[#0A0E1A]/80 px-3 py-1.5 text-xs text-white"
              >
                <option value="all">كل التحديثات الأمنية</option>
                {SECURITY_PATCHES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </>
          )}

          {sectionSlug === 'icloud' && (
            <>
              <select
                value={iphoneModelFilter}
                onChange={(e) => setIphoneModelFilter(e.target.value)}
                className="rounded-lg border border-sky-400/20 bg-[#0A0E1A]/80 px-3 py-1.5 text-xs text-white"
              >
                <option value="all">كل موديلات الآيفون</option>
                {IPHONE_MODELS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                value={icloudTypeFilter}
                onChange={(e) => setIcloudTypeFilter(e.target.value)}
                className="rounded-lg border border-sky-400/20 bg-[#0A0E1A]/80 px-3 py-1.5 text-xs text-white"
              >
                {ICLOUD_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </>
          )}

          {sectionSlug === 'unlock' && (
            <select
              value={networkRegionFilter}
              onChange={(e) => setNetworkRegionFilter(e.target.value)}
              className="rounded-lg border border-sky-400/20 bg-[#0A0E1A]/80 px-3 py-1.5 text-xs text-white"
            >
              <option value="all">كل الشبكات / المناطق</option>
              {UNLOCK_NETWORKS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          )}

          {(sectionSlug === 'software-tools' ||
            sectionSlug === 'hardware-tools') && (
            <select
              value={subTypeFilter}
              onChange={(e) => setSubTypeFilter(e.target.value)}
              className="rounded-lg border border-sky-400/20 bg-[#0A0E1A]/80 px-3 py-1.5 text-xs text-white"
            >
              <option value="all">كل أنواع الاشتراك</option>
              {SUBSCRIPTION_TYPES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}

          {sectionSlug === 'hardware-tools' && (
            <select
              value={chipsetFilter}
              onChange={(e) => setChipsetFilter(e.target.value)}
              className="rounded-lg border border-sky-400/20 bg-[#0A0E1A]/80 px-3 py-1.5 text-xs text-white"
            >
              <option value="all">كل المعالجات والذواكر</option>
              {CHIPSETS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
        </div>
      </section>

      {/* Services Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="glass-card h-64 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="glass-card rounded-2xl p-8 text-center text-rose-300">
          {error}
        </div>
      ) : filteredServices.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center space-y-3">
          <Sparkles className="mx-auto h-9 w-9 text-[#2F6BFF]" />
          <p className="text-lg font-bold text-white">
            لا توجد خدمات مطابقة لاختيارات البحث الحالية
          </p>
          <p className="text-sm text-slate-400">
            يمكنك إعادة ضبط الفلاتر لعرض جميع الخدمات المتاحة في هذا القسم.
          </p>
        </div>
      ) : (
        <StaggerGrid className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredServices.map((srv) => {
            const isTool =
              srv.categorySlug === 'software-tools' ||
              srv.categorySlug === 'hardware-tools';
            const isInstant = srv.deliveryMinutes <= 15;

            return (
              <StaggerItem key={srv.id}>
                <article className="glass-card glass-card-hover flex h-full flex-col justify-between rounded-2xl p-6 space-y-5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-400/20 bg-[#0A0E1A]/90 text-xs font-extrabold font-mono text-cyan-300">
                          {srv.brandName.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="truncate text-xs font-bold text-slate-300">
                          {srv.brandName} · {srv.serviceType}
                        </span>
                      </div>
                      {renderStatusIndicator(srv.status)}
                    </div>

                    <h2
                      className="text-base sm:text-lg font-extrabold text-white leading-snug"
                      dir="auto"
                    >
                      {srv.name}
                    </h2>

                    <p className="text-sm leading-6 text-slate-300">
                      {srv.shortDesc}
                    </p>
                  </div>

                  <div className="space-y-4 border-t border-slate-800/80 pt-4">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-slate-300">
                        {isInstant ? (
                          <Zap className="h-3.5 w-3.5 text-cyan-400" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 text-sky-400" />
                        )}
                        <span>{srv.deliveryTime}</span>
                      </span>

                      <span className="text-lg font-extrabold text-white font-mono tabular-nums">
                        {currency === 'USD'
                          ? `$${srv.priceUsd}`
                          : `${srv.priceEgp.toLocaleString('en-US')} ج.م`}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedService(srv)}
                      className="cursor-pointer flex w-full items-center justify-center gap-2 rounded-xl bg-[#2F6BFF] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#2459DF] transition-colors"
                    >
                      <span>{isTool ? 'فعّل الآن' : 'اطلب الآن'}</span>
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      )}

      {/* Service Detail & Order Modal */}
      <ServiceOrderModal
        service={selectedService}
        currency={currency}
        onClose={() => setSelectedService(null)}
        onNavigate={onNavigate}
      />
    </div>
  );
}
