import { useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, Wrench } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { requireAuth } from '../lib/accessGate';
import { resolveApiUrl } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import {
  getVideoOpenLabel,
  getVideoPlatformLabel,
  isSafeHttpUrl,
} from '../lib/youtube';
import { VideoSourcePlayer } from '../components/video/VideoSourcePlayer';
import { VideoCommentsSection } from '../components/video/VideoCommentsSection';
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
  low: 'text-[var(--success)]',
  medium: 'text-[var(--warning)]',
  high: 'text-[var(--warning)]',
  critical: 'text-[var(--danger)]',
};

export function MaintenanceDetailPage({
  slug,
  onNavigate,
}: {
  slug: string;
  onNavigate: (path: string) => void;
}) {
  const { user, loading: authLoading } = useAuth();
  const [item, setItem] = useState<MaintenanceFaultItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!requireAuth('videoPlayback', Boolean(user), onNavigate)) {
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetch(resolveApiUrl(`/api/maintenance/${encodeURIComponent(slug)}`), {
      method: 'GET',
      credentials: 'include',
      signal: controller.signal,
    })
      .then(async (res) => {
        if (res.status === 401) {
          onNavigate(`/login?next=${encodeURIComponent(`/maintenance/${encodeURIComponent(slug)}`)}`);
          return null;
        }
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(
            (data as { error?: string })?.error || 'عطل الصيانة غير موجود.'
          );
        }
        return (await res.json()) as { item: MaintenanceFaultItem };
      })
      .then((data) => {
        if (data) setItem(data?.item || null);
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
  }, [authLoading, onNavigate, slug, user]);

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
        <div className="h-10 w-48 animate-pulse rounded-xl bg-[var(--surface-muted)]" />
        <div className="aspect-video w-full animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]" />
        <div className="h-48 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]" />
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="space-y-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 shadow-[var(--shadow)]">
          <Wrench className="mx-auto h-11 w-11 text-[var(--link-and-active)]" />
          <h1 className="text-2xl font-extrabold text-[var(--ink)]">
            {error || 'عطل الصيانة غير موجود'}
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            قد يكون هذا الشرح محذوفاً أو ما زال قيد المراجعة.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/maintenance')}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-6 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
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
  const severityClass = SEVERITY_CLASS[item.severity] || 'text-[var(--warning)]';

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pb-24 pt-6 sm:px-6 sm:pt-8 lg:px-8">
      {/* Breadcrumb + Back */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="مسار التنقل" className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="cursor-pointer rounded hover:text-[var(--ink)] transition-colors"
          >
            الرئيسية
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => onNavigate('/maintenance')}
            className="cursor-pointer rounded hover:text-[var(--link-and-active)] transition-colors"
          >
            أعطال الصيانة
          </button>
          <span aria-hidden="true">/</span>
          <span className="line-clamp-1 font-semibold text-[var(--link-and-active)]" dir="auto">
            {item.title}
          </span>
        </nav>

        <button
          type="button"
          onClick={() => onNavigate('/maintenance')}
          className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)]"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          <span>كل الأعطال</span>
        </button>
      </div>

      {/* Main Header Card */}
      <header className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7 shadow-[var(--shadow)]">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
          <span className="text-[var(--link-and-active)]">{brandLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{deviceLabel}</span>
          <span aria-hidden="true">·</span>
          <span className={severityClass}>الخطورة: {severityLabel}</span>
          {item.source && (
            <>
              <span aria-hidden="true">·</span>
              <span>{getVideoPlatformLabel(item.source)}</span>
            </>
          )}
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
          className="text-2xl font-extrabold leading-tight text-[var(--ink)] sm:text-3xl [text-wrap:balance]"
        >
          {item.title}
        </h1>

        {item.summary && (
          <p dir="auto" className="text-sm leading-7 text-[var(--text-muted)] sm:text-base">
            {item.summary}
          </p>
        )}
      </header>

      {/* Video Player */}
      {(item.videoUrl || item.youtubeId || item.source) && (
        <section
          aria-label="فيديو شرح العطل"
          className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]"
        >
          <div className="p-2 sm:p-3 bg-[var(--bg)]">
            <VideoSourcePlayer
              source={item.source}
              sourceId={item.sourceId}
              sourceUrl={item.sourceUrl}
              youtubeId={item.youtubeId}
              videoUrl={item.videoUrl}
              thumbnailUrl={item.thumbnailUrl}
              title={item.title}
              isShort={item.isShort}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--divider)] bg-[var(--surface)] px-4 py-3 text-xs">
            <span className="text-[var(--text-muted)]">
              متوافق مع التشغيل على الموبايل والكمبيوتر
            </span>
            {(isSafeHttpUrl(item.sourceUrl) || isSafeHttpUrl(item.videoUrl)) && (
              <a
                href={isSafeHttpUrl(item.sourceUrl) ? item.sourceUrl : item.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-[var(--link-and-active)] hover:text-[var(--brand-hover)]"
              >
                <span>{getVideoOpenLabel(item.source)}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </section>
      )}

      {/* Detailed Description */}
      {item.description && (
        <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7 shadow-[var(--shadow)]">
          <h2 className="border-b border-[var(--divider)] pb-3 text-lg font-extrabold text-[var(--link-and-active)]">
            تفاصيل العطل وخطوات الفحص والإصلاح
          </h2>
          <div
            dir="auto"
            className="whitespace-pre-line text-sm leading-8 text-[var(--ink)] sm:text-base"
          >
            {item.description}
          </div>
        </section>
      )}

      {/* Video Comments */}
      {(() => {
        const commentSource =
          item.source || (item.youtubeId ? 'youtube' : item.videoUrl ? 'mp4' : null);
        const commentId =
          commentSource === 'youtube'
            ? item.sourceId || item.youtubeId || item.id
            : item.sourceId || item.id;
        return commentSource && commentId ? (
          <VideoCommentsSection
            videoSource={commentSource}
            videoId={commentId}
            onNavigate={onNavigate}
          />
        ) : null;
      })()}
    </div>
  );
}

export default MaintenanceDetailPage;
