import React, { useEffect, useRef, useState } from 'react';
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

const TIKTOK_SCRIPT_ATTR = 'data-se-tiktok-embed';
const TIKTOK_EMBED_SCRIPT_SRC = 'https://www.tiktok.com/embed.js';

function removeInjectedTikTokScripts() {
  if (typeof document === 'undefined') return;
  const scripts = document.querySelectorAll(
    `script[${TIKTOK_SCRIPT_ATTR}], script[src*="tiktok.com/embed.js"]`
  );
  scripts.forEach((node) => {
    node.parentNode?.removeChild(node);
  });
}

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
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [embedFailed, setEmbedFailed] = useState(false);

  useEffect(() => {
    setEmbedFailed(false);
    removeInjectedTikTokScripts();

    if (!safeUrl) {
      setEmbedFailed(true);
      return;
    }

    let cancelled = false;
    const script = document.createElement('script');
    script.src = TIKTOK_EMBED_SCRIPT_SRC;
    script.async = true;
    script.setAttribute(TIKTOK_SCRIPT_ATTR, 'true');
    script.onerror = () => {
      if (!cancelled) {
        setEmbedFailed(true);
      }
    };
    document.body.appendChild(script);

    const checkTimer = window.setTimeout(() => {
      if (cancelled) return;
      const hasRenderedIframe = Boolean(
        wrapperRef.current?.querySelector('iframe')
      );
      if (!hasRenderedIframe) {
        setEmbedFailed(true);
      }
    }, 6500);

    return () => {
      cancelled = true;
      window.clearTimeout(checkTimer);
      removeInjectedTikTokScripts();
    };
  }, [safeUrl, sourceId]);

  if (embedFailed || !safeUrl) {
    return <EmbedFallbackCard source="tiktok" safeUrl={safeUrl} title={title} />;
  }

  return (
    <div className="space-y-2.5">
      <div
        ref={wrapperRef}
        className="w-full min-h-[420px] rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] flex items-center justify-center p-2 overflow-hidden"
      >
        <blockquote
          key={`${sourceId}|${safeUrl}`}
          className="tiktok-embed w-full max-w-[605px] mx-auto"
          cite={safeUrl}
          data-video-id={sourceId || undefined}
        >
          <section>
            <a href={safeUrl} target="_blank" rel="noopener noreferrer">
              {title || safeUrl}
            </a>
          </section>
        </blockquote>
      </div>

      <div className="flex items-center justify-end">
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--link-and-active)] hover:underline"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          افتح على تيك توك
        </a>
      </div>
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

  const pluginSrc = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
    safeUrl
  )}&show_text=false&width=734`;

  return (
    <div className="space-y-2.5">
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

    if (isShort) {
      return (
        <div className="flex justify-center bg-[var(--surface-muted)] py-3 px-4 rounded-xl">
          <div className="w-full max-w-[390px] aspect-[9/16] rounded-xl overflow-hidden bg-black shadow-lg">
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

  // 2) TikTok blockquote embed (lazy script mount/cleanup)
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
