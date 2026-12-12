import { useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, Wrench } from 'lucide-react';
import { resolveApiUrl } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import type { MaintenanceFaultItem, MaintenanceSeverity } from '../types';

const BRAND_LABELS: Record<string, string> = {
  samsung: 'سامسونج',
  oppo: 'أوبو',
  huawei: 'هواوي',
  vivo: 'فيفو',
  xiaomi: 'شاومي',
  realme: 'ريلمي',
  sony: 'سوني',
  infinix: 'إنفينكس',
  apple: 'أبل',
  generic: 'أخرى',
  other: 'أخرى',
};

const DEVICE_TYPE_LABELS: Record<string, string> = {
  mobile: 'هواتف أندرويد',
  iphone: 'آيفون / iPad',
  laptop: 'لابتوب',
  tablet: 'تابلت',
  multi: 'متعدد الأجهزة',
};

const SEVERITY_LABELS: Record<MaintenanceSeverity, string> = {
  low: 'منخفض',
  medium: 'متوسط',
  high: 'عالي',
  critical: 'حرج',
};

const SEVERITY_CLASS: Record<MaintenanceSeverity, string> = {
  low: 'text-emerald-300',
  medium: 'text-amber-300',
  high: 'text-orange-300',
  critical: 'text-rose-300',
};

export function MaintenanceDetailPage({
  slug,
  onNavigate,
}: {
  slug: string;
  onNavigate: (path: string) => void;
}) {
  const [item, setItem] = useState<MaintenanceFaultItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetch(resolveApiUrl(`/api/maintenance/${encodeURIComponent(slug)}`), {
      method: 'GET',
      credentials: 'include',
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(
            (data as { error?: string })?.error || 'عطل الصيانة غير موجود.'
          );
        }
        return (await res.json()) as { item: MaintenanceFaultItem };
      })
      .then((data) => {
        setItem(data?.item || null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setItem(null);
        setError(err instanceof Error ? err.message : 'تعذر تحميل تفاصيل العطل.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [slug]);

  useEffect(() => {
    if (!item) return;
    applySeoMetadata({
      title: `${item.title} – أعطال الصيانة | Soft Empire`,
      description:
        item.summary ||
        item.description.slice(0, 155) ||
        'شرح تفصيلي لتشخيص وإصلاح العطل عبر Soft Empire.',
      path: `/maintenance/${encodeURIComponent(item.slug)}`,
      image: item.thumbnailUrl || undefined,
    });
  }, [item]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-10 w-48 animate-pulse rounded-xl bg-slate-900/60" />
        <div className="aspect-video w-full animate-pulse rounded-2xl border border-[#1e293b] bg-[#0D1324]" />
        <div className="h-48 animate-pulse rounded-2xl border border-[#1e293b] bg-[#0D1324]" />
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="space-y-5 rounded-3xl border border-amber-400/25 bg-[#0D1324]/90 p-8">
          <Wrench className="mx-auto h-11 w-11 text-amber-400" />
          <h1 className="text-2xl font-extrabold text-white">
            {error || 'عطل الصيانة غير موجود'}
          </h1>
          <p className="text-sm text-slate-400">
            قد يكون هذا الشرح محذوفاً أو ما زال قيد المراجعة.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/maintenance')}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            <ArrowRight className="h-4 w-4" />
            <span>العودة لقسم أعطال الصيانة</span>
          </button>
        </div>
      </div>
    );
  }

  const brandLabel =
    BRAND_LABELS[item.brand.toLowerCase()] || item.brand || 'أخرى';
  const deviceLabel =
    DEVICE_TYPE_LABELS[item.deviceType.toLowerCase()] ||
    item.deviceType ||
    'موبايل';
  const severityLabel =
    SEVERITY_LABELS[item.severity] || item.severity || 'متوسط';
  const severityClass = SEVERITY_CLASS[item.severity] || 'text-amber-300';

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pb-24 pt-6 sm:px-6 sm:pt-8 lg:px-8">
      {/* Breadcrumb + Back */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="مسار التنقل" className="flex items-center gap-2 text-xs text-slate-400">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="cursor-pointer rounded hover:text-white transition-colors"
          >
            الرئيسية
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => onNavigate('/maintenance')}
            className="cursor-pointer rounded hover:text-amber-300 transition-colors"
          >
            أعطال الصيانة
          </button>
          <span aria-hidden="true">/</span>
          <span className="line-clamp-1 font-semibold text-amber-300" dir="auto">
            {item.title}
          </span>
        </nav>

        <button
          type="button"
          onClick={() => onNavigate('/maintenance')}
          className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#1e293b] bg-[#0D1324] px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-amber-400/50 hover:text-white"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          <span>كل الأعطال</span>
        </button>
      </div>

      {/* Main Header Card */}
      <header className="space-y-3 rounded-2xl border border-amber-400/20 bg-[#0D1324]/90 p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-400">
          <span className="text-amber-300">{brandLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{deviceLabel}</span>
          <span aria-hidden="true">·</span>
          <span className={severityClass}>الخطورة: {severityLabel}</span>
          {item.updatedAt && (
            <>
              <span aria-hidden="true">·</span>
              <span dir="ltr" className="font-mono tabular-nums">
                {item.updatedAt.slice(0, 10)}
              </span>
            </>
          )}
        </div>

        <h1
          dir="auto"
          className="text-2xl font-extrabold leading-tight text-white sm:text-3xl [text-wrap:balance]"
        >
          {item.title}
        </h1>

        {item.summary && (
          <p dir="auto" className="text-sm leading-7 text-slate-300 sm:text-base">
            {item.summary}
          </p>
        )}
      </header>

      {/* Video Player */}
      {item.videoUrl && (
        <section
          aria-label="فيديو شرح العطل"
          className="overflow-hidden rounded-2xl border border-[#1e293b] bg-black"
        >
          {item.youtubeId ? (
            item.isShort ? (
              <div className="flex justify-center bg-black p-3 sm:p-5">
                <div className="aspect-[9/16] h-[70vh] max-h-[760px] w-auto max-w-full overflow-hidden rounded-xl bg-black">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(
                      item.youtubeId
                    )}?rel=0&modestbranding=1`}
                    title={item.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                </div>
              </div>
            ) : (
              <div className="aspect-video w-full overflow-hidden bg-black">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(
                    item.youtubeId
                  )}?rel=0&modestbranding=1`}
                  title={item.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              </div>
            )
          ) : (
            <div className="aspect-video w-full bg-black">
              <video
                src={item.videoUrl}
                poster={item.thumbnailUrl || undefined}
                controls
                playsInline
                preload="metadata"
                className="h-full w-full bg-black object-contain"
              >
                متصفحك لا يدعم تشغيل الفيديو مباشرة.
              </video>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 bg-[#0D1324] px-4 py-3 text-xs">
            <span className="text-slate-400">
              متوافق مع التشغيل على الموبايل والكمبيوتر
            </span>
            <a
              href={item.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-amber-300 hover:text-amber-200"
            >
              <span>{item.youtubeId ? 'فتح على يوتيوب' : 'فتح رابط الفيديو'}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </section>
      )}

      {/* Detailed Description */}
      {item.description && (
        <section className="space-y-3 rounded-2xl border border-[#1e293b] bg-[#0D1324]/85 p-5 sm:p-7">
          <h2 className="border-b border-slate-800/80 pb-3 text-lg font-extrabold text-amber-300">
            تفاصيل العطل وخطوات الفحص والإصلاح
          </h2>
          <div
            dir="auto"
            className="whitespace-pre-line text-sm leading-8 text-slate-200 sm:text-base"
          >
            {item.description}
          </div>
        </section>
      )}
    </div>
  );
}

export default MaintenanceDetailPage;
