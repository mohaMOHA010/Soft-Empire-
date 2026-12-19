import React, { useEffect, useState } from 'react';
import { ExternalLink, Play } from 'lucide-react';
import {
  type VideoSource,
  getVideoOpenLabel,
  getVideoPlatformLabel,
  isSafeHttpUrl,
} from '../../lib/youtube';
import { VideoPlatformIcon } from './VideoPlatformMedia';

interface VideoSourcePlayerProps {
  source?: VideoSource | null;
  sourceId?: string | null;
  sourceUrl?: string | null;
  youtubeId?: string | null;
  videoUrl?: string | null;
  thumbnailUrl?: string | null;
  title: string;
  isShort?: boolean;
}

function isPortraitVideo(
  source?: string | null,
  sourceUrl?: string | null,
  isShort?: boolean
) {
  if (source === 'tiktok') return true;
  if (source === 'youtube') return Boolean(isShort);
  if (source === 'facebook') return /\/reel\/|\/share\/r\//i.test(sourceUrl || '');
  return false;
}

const PORTRAIT_FRAME_STYLE = {
  width: 'min(420px, 100%, calc(78vh * 9 / 16))',
} as const;

function EmbedFallbackCard({
  source,
  safeUrl,
  title,
}: {
  source: VideoSource;
  safeUrl: string;
  title: string;
}) {
  const openLabel = getVideoOpenLabel(source);
  const platformLabel = getVideoPlatformLabel(source);

  return (
    <div className="w-full min-h-[260px] rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] flex flex-col items-center justify-center gap-3 p-6 text-center">
      <div className="w-12 h-12 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)]">
        <VideoPlatformIcon source={source} className="w-6 h-6" />
      </div>
      <div className="space-y-1 max-w-md">
        <p className="text-sm font-bold text-[var(--ink)]">
          {title || platformLabel}
        </p>
        <p className="text-xs text-[var(--text-muted)]">
          لا يمكن عرض المشغّل المضمّن داخل هذه الصفحة أو أن المنشور مقيد.
        </p>
      </div>
      {safeUrl && (
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          {openLabel}
        </a>
      )}
    </div>
  );
}

function TikTokEmbedPlayer({
  sourceId,
  safeUrl,
  title,
}: {
  sourceId: string;
  safeUrl: string;
  title: string;
}) {
  const safeVideoId = /^\d+$/.test(sourceId) ? sourceId : '';

  return (
    <div className="space-y-3">
      {safeVideoId && (
        <div className="flex justify-center bg-[var(--surface-muted)] py-3 px-4 rounded-xl border border-[var(--border)]">
          <iframe
            src={`https://www.tiktok.com/player/v1/${safeVideoId}`}
            title={title || 'فيديو تيك توك'}
            style={PORTRAIT_FRAME_STYLE}
            className="aspect-[9/16] w-full rounded-xl border-0 bg-black"
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            loading="lazy"
          />
        </div>
      )}

      <EmbedFallbackCard source="tiktok" safeUrl={safeUrl} title={title} />
    </div>
  );
}

function FacebookEmbedPlayer({
  safeUrl,
  title,
}: {
  safeUrl: string;
  title: string;
}) {
  const [embedFailed, setEmbedFailed] = useState(false);

  useEffect(() => {
    setEmbedFailed(false);
  }, [safeUrl]);

  if (!safeUrl || embedFailed) {
    return <EmbedFallbackCard source="facebook" safeUrl={safeUrl} title={title} />;
  }

  const portrait = isPortraitVideo('facebook', safeUrl);
  const pluginSrc = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
    safeUrl
  )}&show_text=false&width=${portrait ? 420 : 734}`;

  return (
    <div className="space-y-2.5">
      {portrait ? (
        <div className="flex justify-center">
          <div
            style={PORTRAIT_FRAME_STYLE}
            className="relative aspect-[9/16] rounded-xl overflow-hidden bg-black border border-[var(--border)]"
          >
            <iframe
              key={safeUrl}
              src={pluginSrc}
              title={title || 'فيديو فيسبوك'}
              className="w-full h-full border-0"
              allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
              allowFullScreen
              onError={() => setEmbedFailed(true)}
            />
          </div>
        </div>
      ) : (
        <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black border border-[var(--border)]">
          <iframe
            key={safeUrl}
            src={pluginSrc}
            title={title || 'فيديو فيسبوك'}
            className="w-full h-full border-0"
            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
            allowFullScreen
            onError={() => setEmbedFailed(true)}
          />
        </div>
      )}

      <div className="flex items-center justify-end">
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--link-and-active)] hover:underline"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          افتح على فيسبوك
        </a>
      </div>
    </div>
  );
}

export function VideoSourcePlayer({
  source,
  sourceId,
  sourceUrl,
  youtubeId,
  videoUrl,
  thumbnailUrl,
  title,
  isShort = false,
}: VideoSourcePlayerProps) {
  const rawLink = (sourceUrl || videoUrl || '').trim();
  const safeUrl = isSafeHttpUrl(rawLink) ? rawLink : '';
  const safeThumb =
    thumbnailUrl && (thumbnailUrl.startsWith('/') || isSafeHttpUrl(thumbnailUrl))
      ? thumbnailUrl
      : undefined;

  const effectiveYouTubeId =
    youtubeId || (source === 'youtube' && sourceId ? sourceId : '');

  // 1) YouTube iframe embed
  if (effectiveYouTubeId) {
    const embedUrl = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(
      effectiveYouTubeId
    )}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;

    if (isPortraitVideo('youtube', safeUrl, isShort)) {
      return (
        <div className="flex justify-center bg-[var(--surface-muted)] py-3 px-4 rounded-xl">
          <div
            style={PORTRAIT_FRAME_STYLE}
            className="aspect-[9/16] rounded-xl overflow-hidden bg-black shadow-lg"
          >
            <iframe
              key={effectiveYouTubeId}
              src={embedUrl}
              title={title || 'فيديو يوتيوب'}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
        </div>
      );
    }

    return (
      <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black border border-[var(--border)]">
        <iframe
          key={effectiveYouTubeId}
          src={embedUrl}
          title={title || 'فيديو يوتيوب'}
          className="w-full h-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    );
  }

  // 2) TikTok official player v1 iframe embed
  if (source === 'tiktok') {
    return (
      <TikTokEmbedPlayer
        sourceId={(sourceId || '').trim()}
        safeUrl={safeUrl}
        title={title}
      />
    );
  }

  // 3) Facebook video plugin iframe
  if (source === 'facebook') {
    return <FacebookEmbedPlayer safeUrl={safeUrl} title={title} />;
  }

  // 4) Direct video fallback (e.g. direct MP4 in maintenance)
  if (safeUrl) {
    return (
      <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black border border-[var(--border)]">
        <video
          key={safeUrl}
          src={safeUrl}
          poster={safeThumb}
          controls
          playsInline
          preload="metadata"
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div className="w-full aspect-video rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] flex flex-col items-center justify-center gap-2 text-[var(--text-muted)]">
      <Play className="w-8 h-8 opacity-60" />
      <span className="text-sm font-medium">لا يتوفر فيديو لهذا العنصر</span>
    </div>
  );
}
