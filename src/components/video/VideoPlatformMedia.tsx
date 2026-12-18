import React, { useEffect, useState } from 'react';
import { Film, Play } from 'lucide-react';
import {
  type VideoSource,
  buildYouTubeFallbackThumbnailUrl,
  getVideoPlatformLabel,
  isSafeHttpUrl,
} from '../../lib/youtube';

interface VideoPlatformMediaProps {
  source?: VideoSource | null;
  thumbnailUrl?: string | null;
  youtubeId?: string | null;
  title: string;
  isShort?: boolean;
  aspectClass?: string;
  imgClassName?: string;
  showPlayOverlay?: boolean;
  topBadge?: React.ReactNode;
  bottomStartBadge?: React.ReactNode;
}

export function VideoPlatformIcon({
  source,
  className = 'w-6 h-6',
}: {
  source?: VideoSource | null;
  className?: string;
}) {
  if (source === 'youtube') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <rect x="2.5" y="5" width="19" height="14" rx="4" />
        <polygon points="10 9.5 15.5 12 10 14.5 10 9.5" fill="currentColor" stroke="none" />
      </svg>
    );
  }

  if (source === 'tiktok') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <path d="M14 4v10.5a3.5 3.5 0 1 1-3.5-3.5c.35 0 .68.05 1 .14" />
        <path d="M14 4c.8 2.4 2.7 4 5 4" />
      </svg>
    );
  }

  if (source === 'facebook') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
      </svg>
    );
  }

  return <Film className={className} aria-hidden="true" />;
}

function isAllowedImageSrc(raw: string | null | undefined): string {
  const val = (raw || '').trim();
  if (!val) return '';
  if (val.startsWith('/') || isSafeHttpUrl(val)) {
    return val;
  }
  return '';
}

export function VideoPlatformMedia({
  source,
  thumbnailUrl,
  youtubeId,
  title,
  isShort = false,
  aspectClass = 'aspect-video',
  imgClassName = 'w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]',
  showPlayOverlay = true,
  topBadge,
  bottomStartBadge,
}: VideoPlatformMediaProps) {
  const safePrimary = isAllowedImageSrc(thumbnailUrl);
  const safeFallback =
    source === 'youtube' && youtubeId
      ? buildYouTubeFallbackThumbnailUrl(youtubeId)
      : '';

  const [step, setStep] = useState<'primary' | 'fallback' | 'none'>(
    safePrimary ? 'primary' : safeFallback ? 'fallback' : 'none'
  );

  useEffect(() => {
    setStep(safePrimary ? 'primary' : safeFallback ? 'fallback' : 'none');
  }, [safePrimary, safeFallback]);

  const activeSrc =
    step === 'primary' ? safePrimary : step === 'fallback' ? safeFallback : '';

  const platformLabel = getVideoPlatformLabel(source);

  return (
    <div
      className={`relative w-full overflow-hidden bg-[var(--surface-muted)] ${aspectClass}`}
    >
      {activeSrc ? (
        <img
          src={activeSrc}
          alt={title || platformLabel}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className={imgClassName}
          onError={() => {
            if (step === 'primary' && safeFallback && safeFallback !== safePrimary) {
              setStep('fallback');
            } else {
              setStep('none');
            }
          }}
        />
      ) : (
        <div className="w-full h-full bg-[var(--surface-muted)] flex flex-col items-center justify-center gap-2 p-4 text-center select-none">
          <div className="w-12 h-12 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] shadow-xs">
            <VideoPlatformIcon source={source} className="w-6 h-6" />
          </div>
          <span className="text-xs font-semibold text-[var(--text-muted)]">
            {platformLabel}
            {source === 'youtube' && isShort ? ' Shorts' : ''}
          </span>
        </div>
      )}

      {showPlayOverlay && activeSrc && (
        <div className="pointer-events-none absolute inset-0 bg-black/20 group-hover:bg-black/35 transition-colors flex items-center justify-center">
          <span className="w-11 h-11 rounded-full border border-white/25 bg-[var(--brand-dark)]/90 text-[var(--accent)] flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-105">
            <Play className="w-5 h-5 fill-current ms-0.5" />
          </span>
        </div>
      )}

      {topBadge}
      {bottomStartBadge}
    </div>
  );
}
