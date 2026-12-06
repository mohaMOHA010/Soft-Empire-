import { useEffect, useState } from 'react';
import { ArrowLeft, Clock, MessageCircle, Search, Server } from 'lucide-react';
import {
  FadeSlideUp,
  StaggerGrid,
  StaggerItem,
} from '../components/MotionPrimitives';
import { apiRequest } from '../lib/api';
import { Brand, ServerService } from '../types';

const SERVICE_TYPES = [
  { id: 'all', label: 'كل الخدمات' },
  { id: 'FRP', label: 'تخطي FRP' },
  { id: 'IMEI', label: 'فك شفرات IMEI' },
  { id: 'Auth', label: 'تصاريح Auth' },
  { id: 'iCloud', label: 'خدمات Apple' },
  { id: 'Subscription', label: 'اشتراكات وكريدت' },
];

export function ServersCatalogPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [services, setServices] = useState<ServerService[]>([]);
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [serviceType, setServiceType] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<Brand[]>('/api/brands')
      .then(setBrands)
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (selectedBrand !== 'all') params.set('brand', selectedBrand);
    if (serviceType !== 'all') params.set('type', serviceType);
    if (search.trim()) params.set('search', search.trim());

    apiRequest<ServerService[]>(`/api/servers?${params.toString()}`)
      .then((data) => {
        if (!active) return;
        setServices(data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'تعذر تحميل خدمات السيرفرات');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedBrand, serviceType, search]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      <FadeSlideUp>
        <div className="max-w-3xl space-y-3">
          <p className="text-sm font-semibold text-cyan-300">الكتالوج المعتمد</p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white">
            سيرفرات الهواتف المحمولة حسب الماركة
          </h1>
          <p className="text-base leading-7 text-slate-300">
            تصفح خدمات تخطي الحمايات، فك الشفرات، وتصاريح التفليش الرسمية لـ 12 ماركة عالمية مع الأسعار وزمن التنفيذ المباشر.
          </p>
        </div>
      </FadeSlideUp>

      {/* Brand Quick Grid */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-white">تصفح صفحة كل ماركة</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {brands.map((brand) => (
            <button
              key={brand.id}
              type="button"
              onClick={() => onNavigate(`/servers/${brand.slug}`)}
              className="glass-card glass-card-hover cursor-pointer flex flex-col justify-between rounded-2xl p-4 text-right"
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: brand.accentColor }}
                />
                <ArrowLeft className="h-3.5 w-3.5 text-slate-400" />
              </div>
              <div className="mt-3">
                <div className="text-sm font-extrabold text-white">{brand.name}</div>
                <div className="text-xs text-slate-400">{brand.nameAr}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Search + Brand & Type Filter Bar */}
      <section className="glass-card rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="relative md:col-span-7">
            <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم الخدمة أو الموديل (مثال: FRP, Mi Account, Auth, GSX)..."
              className="w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 py-3 pr-12 pl-4 text-sm text-white placeholder:text-slate-500 focus:border-[#2F6BFF] focus:outline-none"
            />
          </div>

          <div className="md:col-span-5">
            <select
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              aria-label="تصفية حسب الماركة"
              className="w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 px-4 py-3 text-sm text-white focus:border-[#2F6BFF] focus:outline-none"
            >
              <option value="all">جميع الماركات (12 ماركة)</option>
              {brands.map((b) => (
                <option key={b.id} value={b.slug}>
                  {b.name} — {b.nameAr}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {SERVICE_TYPES.map((t) => {
            const active = serviceType === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setServiceType(t.id)}
                className={`cursor-pointer whitespace-nowrap shrink-0 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[#2F6BFF] text-white'
                    : 'bg-slate-900/70 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Services Results */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="glass-card h-56 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="glass-card rounded-2xl p-8 text-center text-rose-300">
          {error}
        </div>
      ) : services.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center space-y-2">
          <p className="text-lg font-bold text-white">لا توجد خدمات مطابقة للتصفية</p>
          <p className="text-sm text-slate-400">جرّب تغيير الماركة أو نوع الخدمة.</p>
        </div>
      ) : (
        <StaggerGrid className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {services.map((srv) => (
            <StaggerItem key={srv.id}>
              <div className="glass-card glass-card-hover flex h-full flex-col justify-between rounded-2xl p-6 space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/servers/${srv.brandSlug}`)}
                      className="cursor-pointer font-bold text-cyan-300 hover:underline"
                    >
                      {srv.brandName} · {srv.brandNameAr}
                    </button>
                    <span className="font-mono text-slate-400">{srv.serviceType}</span>
                  </div>

                  <h3 className="text-base font-extrabold text-white" dir="auto">
                    {srv.name}
                  </h3>

                  <p className="text-sm leading-6 text-slate-300">
                    {srv.description}
                  </p>
                </div>

                <div className="space-y-4 border-t border-slate-800/80 pt-4">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-cyan-400" />
                      <span>{srv.deliveryTime}</span>
                    </span>
                    <span className="text-base font-extrabold text-white tabular-nums">
                      {srv.priceLabel}
                    </span>
                  </div>

                  <a
                    href={`https://wa.me/201001676476?text=${encodeURIComponent(
                      `مرحباً، أرغب في طلب خدمة السيرفر: ${srv.name} (${srv.brandName})`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2F6BFF]/15 border border-[#2F6BFF]/40 px-4 py-2.5 text-sm font-bold text-sky-300 hover:bg-[#2F6BFF] hover:text-white transition-colors"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>طلب الخدمة عبر واتساب</span>
                  </a>
                </div>
              </div>
            </StaggerItem>
          ))}
        </StaggerGrid>
      )}
    </div>
  );
}
