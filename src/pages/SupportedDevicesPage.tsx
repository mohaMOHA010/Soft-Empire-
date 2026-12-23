import { useEffect, useMemo, useState } from 'react';
import { resolveApiUrl } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import { Check, Cpu, MessageCircle, Search, Smartphone, Wrench, X } from 'lucide-react';

type DeviceItem = {
  id: string;
  brand: string;
  modelName: string;
  codes: string[];
  chipset: string;
  chipsetFamily: string;
  tool: string;
  operations: string[];
  notes: string;
};

type OperationFilter = { key: string; labelAr: string; categorySlug: string; count: number };

type Props = { onNavigate: (path: string, options?: { replace?: boolean }) => void };

const WHATSAPP_NUMBER = '201001676476';

function deviceWhatsAppHref(item: { brand: string; modelName: string; codes: string[] }) {
  const text = [
    'مرحبًا، عايز أعرف العمليات المدعومة للجهاز ده:',
    `${item.brand} ${item.modelName}`,
    item.codes.length ? `الكود: ${item.codes.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join(' — ');
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

// sectionId 11 = «التفعيل والكريديت» في خريطة سلاچز المتجر
const TOOL_META: Record<string, { label: string; page: string }> = {
  unlocktool: { label: 'UnlockTool', page: '/services?section=11&q=UnlockTool' },
  umt: { label: 'UMT', page: '/services?section=11&q=UMT' },
  chimera: { label: 'Chimera Tool', page: '/services?section=11&q=Chimera' },
  tft: { label: 'TFT Unlock Tool', page: '/services?section=11&q=TFT' },
  hydra: { label: 'Hydra Tool', page: '/services?section=11&q=Hydra' },
  cm2: { label: 'Infinity CM2', page: '/services?section=11&q=CM2' },
  octoplus: { label: 'Octoplus', page: '/services?section=11&q=Octoplus' },
  z3x: { label: 'Z3X', page: '/services?section=11&q=Z3X' },
};

function toolMeta(key: string): { label: string; page: string } {
  const raw = String(key || '').trim();
  if (!raw) return { label: '', page: '' };
  const known = TOOL_META[raw.toLowerCase()];
  if (known) return known;
  // أداة جديدة مش في الخريطة: اسمها بحرف كبير أول، ومن غير لينك لحد ما تتأكد إن ليها صفحة
  return { label: raw.charAt(0).toUpperCase() + raw.slice(1), page: '' };
}

export default function SupportedDevicesPage({ onNavigate }: Props) {
  const params =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams();
  const [queryInput, setQueryInput] = useState(params.get('q') || '');
  const [query, setQuery] = useState(params.get('q') || '');
  const [brand, setBrand] = useState(params.get('brand') || 'all');
  const [operation, setOperation] = useState(params.get('operation') || '');
  const [page, setPage] = useState(() => {
    const value = Number(params.get('page') || 1);
    return Number.isFinite(value) && value >= 1 ? Math.floor(value) : 1;
  });
  const [items, setItems] = useState<DeviceItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [brands, setBrands] = useState<Array<{ key: string; count: number }>>([]);
  const [operations, setOperations] = useState<OperationFilter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setQuery(queryInput);
      setPage(1);
    }, 180);
    return () => window.clearTimeout(handle);
  }, [queryInput]);

  useEffect(() => {
    if (typeof window === 'undefined' || window.location.pathname !== '/supported-devices') {
      return;
    }
    const search = new URLSearchParams();
    if (query.trim()) search.set('q', query.trim());
    if (brand !== 'all') search.set('brand', brand);
    if (operation) search.set('operation', operation);
    if (page > 1) search.set('page', String(page));
    const next = search.toString()
      ? `/supported-devices?${search.toString()}`
      : '/supported-devices';
    if (next !== window.location.pathname + window.location.search) {
      window.history.replaceState(window.history.state, '', next);
    }
  }, [query, brand, operation, page]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const search = new URLSearchParams({ page: String(page), limit: '24' });
    if (query.trim()) search.set('q', query.trim());
    if (brand !== 'all') search.set('brand', brand);
    if (operation) search.set('operation', operation);
    fetch(resolveApiUrl(`/api/support/devices?${search.toString()}`), {
      method: 'GET',
      credentials: 'include',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('تعذر تحميل قائمة الأجهزة');
        return response.json();
      })
      .then((data) => {
        setItems(Array.isArray(data?.items) ? data.items : []);
        setTotal(Number(data?.total || 0));
        setTotalPages(Number(data?.totalPages || 0));
        setBrands(Array.isArray(data?.filters?.brands) ? data.filters.brands : []);
        setOperations(
          Array.isArray(data?.filters?.operations) ? data.filters.operations : []
        );
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'تعذر تحميل قائمة الأجهزة');
        setItems([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query, brand, operation, page]);

  useEffect(() => {
    applySeoMetadata({
      title: 'الأجهزة المدعومة — هل جهازك مدعوم؟ | Soft Empire',
      description:
        'اعرف فورًا إذا كان جهازك مدعومًا: FRP، فورمات، فلاشة، iCloud، حساب شاومي، IMEI، حساب الشركة، وبوت لودر — بالبحث بالموديل أو الكود.',
      path: '/supported-devices',
      structuredData: [
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'الأجهزة المدعومة | Soft Empire',
          url: 'https://soft-empire.com/supported-devices',
        },
      ],
    });
  }, []);

  const activeOperation = useMemo(
    () => operations.find((entry) => entry.key === operation) || null,
    [operations, operation]
  );
  const hasFilters = query.trim().length > 0 || brand !== 'all' || Boolean(operation);
  const catalogueTotal = brands.reduce((sum, entry) => sum + entry.count, 0) || total;

  const whatsappHref = useMemo(() => {
    const parts = ['مرحبًا، عايز أعرف إذا كان جهازي مدعوم:'];
    if (query.trim()) parts.push(`الموديل/الكود: ${query.trim()}`);
    if (brand !== 'all') parts.push(`الماركة: ${brand}`);
    if (activeOperation) parts.push(`المشكلة: ${activeOperation.labelAr}`);
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(parts.join(' — '))}`;
  }, [query, brand, activeOperation]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pb-28 pt-6 sm:px-6 sm:pb-24 sm:pt-8 lg:px-8">
      <nav aria-label="مسار التنقل" className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="cursor-pointer rounded hover:text-[var(--ink)] transition-colors"
        >
          الرئيسية
        </button>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-[var(--link-and-active)]">الأجهزة المدعومة</span>
      </nav>

      <header className="relative overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--brand-dark)] p-6 text-[var(--on-dark)] sm:p-8">
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-2">
            <h1 className="text-3xl font-extrabold tracking-tight text-[var(--on-dark)] sm:text-4xl [text-wrap:balance]">
              الأجهزة المدعومة
            </h1>
            <p className="text-sm leading-7 text-[var(--on-dark-muted)] sm:text-base">
              اكتب موديل جهازك أو كود الموديل، اختار الماركة والمشكلة، واعرف العمليات المدعومة والخدمة المناسبة في نفس الصفحة.
            </p>
          </div>
          <div className="shrink-0 space-y-1 text-right sm:text-left">
            <span className="block text-xs text-[var(--on-dark-muted)]">أجهزة في القائمة</span>
            <span className="flex items-baseline justify-end gap-1.5 sm:justify-start">
              <span className="font-mono text-2xl font-extrabold tabular-nums text-[var(--accent)]">
                {catalogueTotal.toLocaleString('en-US')}
              </span>
              <span className="text-xs font-semibold text-[var(--on-dark-muted)]">جهاز</span>
            </span>
          </div>
        </div>
      </header>

      <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
            <input
              type="search"
              value={queryInput}
              onChange={(event) => setQueryInput(event.target.value)}
              placeholder="اكتب اسم الموديل أو الكود (مثال: A207F أو Camon 30)..."
              aria-label="ابحث باسم الموديل أو الكود"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pr-10 pl-4 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
            />
          </div>
          <select
            value={brand}
            onChange={(event) => {
              setBrand(event.target.value);
              setPage(1);
            }}
            aria-label="فلتر الماركة"
            className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          >
            <option value="all">
              كل الماركات ({brands.reduce((sum, entry) => sum + entry.count, 0)})
            </option>
            {brands.map((entry) => (
              <option key={entry.key} value={entry.key.toLowerCase()}>
                {entry.key} ({entry.count})
              </option>
            ))}
          </select>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setQueryInput('');
                setQuery('');
                setBrand('all');
                setOperation('');
                setPage(1);
              }}
              className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-xs font-semibold text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]"
            >
              <X className="h-3.5 w-3.5" />
              <span>مسح</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setOperation('');
              setPage(1);
            }}
            className={`min-h-[40px] shrink-0 cursor-pointer whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              operation === ''
                ? 'border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--link-and-active)]'
                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]'
            }`}
          >
            كل المشاكل
          </button>
          {operations.map((entry) => (
            <button
              key={entry.key}
              type="button"
              onClick={() => {
                setOperation(entry.key);
                setPage(1);
              }}
              className={`inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                operation === entry.key
                  ? 'border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--link-and-active)]'
                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]'
              }`}
            >
              <span>{entry.labelAr}</span>
              <span className="font-mono text-[10px] text-[var(--text-faint)]">
                {entry.count.toLocaleString('en-US')}
              </span>
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-sm text-[var(--danger)]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-44 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-[var(--shadow)]">
          <Smartphone className="mx-auto h-10 w-10 text-[var(--link-and-active)]" aria-hidden="true" />
          <p className="text-lg font-extrabold text-[var(--ink)]">الجهاز ده مش في القائمة</p>
          <p className="mx-auto max-w-xl text-sm leading-7 text-[var(--text-muted)]">
            {hasFilters
              ? 'مفيش جهاز مطابق للبحث ده. جرّب كود الموديل أو اسم الماركة، أو ابعتلنا صورة إعدادات الجهاز على واتساب ونجاوبك بنفس اليوم.'
              : 'لسه مفيش أجهزة مضافة. كلّمنا على واتساب وقولنا موديل جهازك.'}
          </p>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-bold text-[var(--on-dark)] hover:bg-[var(--brand-hover)]"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>اسأل على واتساب</span>
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <article
              key={item.id}
              className="flex h-full flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-right shadow-[var(--shadow)]"
            >
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--link-and-active)]">
                  {item.brand}
                </span>
                <h2 dir="auto" className="text-base font-extrabold leading-6 text-[var(--ink)]">
                  {item.modelName}
                </h2>
              </div>

              {toolMeta(item.tool).label &&
                (toolMeta(item.tool).page ? (
                  <button
                    type="button"
                    onClick={() => onNavigate(toolMeta(item.tool).page)}
                    className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 self-start rounded-lg border border-[var(--brand)] bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-bold text-[var(--link-and-active)] hover:underline"
                  >
                    <Wrench className="h-3 w-3" aria-hidden="true" />
                    <span>مدعوم على {toolMeta(item.tool).label}</span>
                  </button>
                ) : (
                  <span className="inline-flex min-h-[32px] items-center gap-1.5 self-start rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-muted)]">
                    <Wrench className="h-3 w-3" aria-hidden="true" />
                    <span>مدعوم على {toolMeta(item.tool).label}</span>
                  </span>
                ))}

              {item.codes.length > 0 && (
                <div className="flex flex-wrap gap-1.5" dir="ltr">
                  {item.codes.map((code) => (
                    <span
                      key={code}
                      className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--text-muted)]"
                    >
                      {code}
                    </span>
                  ))}
                </div>
              )}

              {(item.chipset || item.chipsetFamily) && (
                <p
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-faint)]"
                  dir="ltr"
                >
                  <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                  {[item.chipsetFamily, item.chipset].filter(Boolean).join(' · ')}
                </p>
              )}

              <div className="flex flex-wrap gap-1.5">
                {item.operations.map((key) => {
                  const meta = operations.find((entry) => entry.key === key);
                  const label = meta?.labelAr || key;
                  const categorySlug = meta?.categorySlug || '';
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => categorySlug && onNavigate(`/services/${categorySlug}`)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-1 text-[11px] font-bold text-[var(--success)] hover:border-[var(--brand)]"
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              {item.operations.length === 0 && !toolMeta(item.tool).page ? (
                <a
                  href={deviceWhatsAppHref(item)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-auto inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[var(--brand)] bg-[var(--bg)] px-4 text-sm font-bold text-[var(--link-and-active)]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>اسأل عن الجهاز ده</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const toolPage = toolMeta(item.tool).page;
                    if (toolPage) {
                      onNavigate(toolPage);
                      return;
                    }
                    const first = item.operations
                      .map((key) => operations.find((entry) => entry.key === key)?.categorySlug)
                      .find((slug) => Boolean(slug));
                    onNavigate(first ? `/services/${first}` : '/services');
                  }}
                  className="mt-auto inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-bold text-[var(--on-dark)] hover:bg-[var(--brand-hover)]"
                >
                  {toolMeta(item.tool).page
                    ? `اطلب تفعيل ${toolMeta(item.tool).label}`
                    : 'اطلب الخدمة'}
                </button>
              )}
            </article>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => setPage((value) => Math.max(1, value - 1))}
            disabled={page <= 1}
            className="min-h-[44px] cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            السابق
          </button>
          <span className="font-mono text-sm tabular-nums text-[var(--text-muted)]">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
            disabled={page >= totalPages}
            className="min-h-[44px] cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            التالي
          </button>
        </div>
      )}
    </div>
  );
}
