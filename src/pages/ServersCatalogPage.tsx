import { useEffect, useState } from 'react';
import { ArrowLeft, Clock, MessageCircle, Search, Server } from 'lucide-react';
import {
  FadeSlideUp,
  StaggerGrid,
  StaggerItem,
} from '../components/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { requireAuth } from '../lib/accessGate';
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
  const { user, loading: authLoading } = useAuth();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [services, setServices] = useState<ServerService[]>([]);
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [serviceType, setServiceType] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!requireAuth('servicePages', Boolean(user), onNavigate)) return;
    apiRequest<Brand[]>('/api/brands')
      .then(setBrands)
      .catch(() => {});
  }, [authLoading, onNavigate, user]);

  useEffect(() => {
    if (authLoading) return;
    if (!requireAuth('servicePages', Boolean(user), onNavigate)) return;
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
  }, [authLoading, onNavigate, search, selectedBrand, serviceType, user]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      <FadeSlideUp>
        <div className="max-w-3xl space-y-3">
          <p className="text-sm font-semibold text-[var(--link-and-active)]">الكتالوج المعتمد</p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--ink)]">
            سيرفرات الهواتف المحمولة حسب الماركة
          </h1>
          <p className="text-base leading-7 text-[var(--text-muted)]">
            تصفح خدمات تخطي الحمايات، فك الشفرات، وتصاريح التفليش الرسمية لـ 12 ماركة عالمية مع الأسعار وزمن التنفيذ المباشر.
          </p>
        </div>
      </FadeSlideUp>

      {/* Brand Quick Grid */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-[var(--ink)]">تصفح صفحة كل ماركة</h2>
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
                <ArrowLeft className="h-3.5 w-3.5 text-[var(--text-faint)]" />
              </div>
              <div className="mt-3">
                <div className="text-sm font-extrabold text-[var(--ink)]">{brand.name}</div>
                <div className="text-xs text-[var(--text-muted)]">{brand.nameAr}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Search + Brand & Type Filter Bar */}
      <section className="glass-card rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="relative md:col-span-7">
            <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--text-faint)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم الخدمة أو الموديل (مثال: FRP, Mi Account, Auth, GSX)..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-3 pr-12 pl-4 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
          </div>

          <div className="md:col-span-5">
            <select
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              aria-label="تصفية حسب الماركة"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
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
                    ? 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
                    : 'border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]'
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
            <div key={i} className="glass-card h-56 rounded-2xl animate-pulse bg-[var(--surface-muted)]" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-8 text-center text-[var(--danger)]">
          {error}
        </div>
      ) : services.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center space-y-2">
          <Server className="mx-auto h-8 w-8 text-[var(--text-faint)]" />
          <p className="text-lg font-bold text-[var(--ink)]">لا توجد خدمات مطابقة للتصفية</p>
          <p className="text-sm text-[var(--text-muted)]">جرّب تغيير الماركة أو نوع الخدمة.</p>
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
                      className="cursor-pointer font-bold text-[var(--link-and-active)] hover:underline"
                    >
                      {srv.brandName} · {srv.brandNameAr}
                    </button>
                    <span className="font-mono text-[var(--text-muted)]">{srv.serviceType}</span>
                  </div>

                  <h3 className="text-base font-extrabold text-[var(--ink)]" dir="auto">
                    {srv.name}
                  </h3>

                  <p className="text-sm leading-6 text-[var(--text-muted)]">
                    {srv.description}
                  </p>
                </div>

                <div className="space-y-4 border-t border-[var(--divider)] pt-4">
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-[var(--link-and-active)]" />
                      <span>{srv.deliveryTime}</span>
                    </span>
                    <span className="text-base font-extrabold text-[var(--ink)] tabular-nums">
                      {srv.priceLabel}
                    </span>
                  </div>

                  <a
                    href={`https://wa.me/201001676476?text=${encodeURIComponent(
                      `مرحباً، أرغب في طلب خدمة السيرفر: ${srv.name} (${srv.brandName})`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm font-bold text-[var(--link-and-active)] hover:bg-[var(--brand)] hover:text-[var(--on-dark)] dark:hover:text-[#07100E] hover:border-[var(--brand)] transition-colors"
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
