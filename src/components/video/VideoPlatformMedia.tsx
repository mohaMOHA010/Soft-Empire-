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
  brand?: string | null;
  isShort?: boolean;
  aspectClass?: string;
  imgClassName?: string;
  showPlayOverlay?: boolean;
  topBadge?: React.ReactNode;
  bottomStartBadge?: React.ReactNode;
}

const DEFAULT_BRAND_GRADIENT =
  'bg-gradient-to-br from-[#0B2420] via-[#0E7C71] to-[#12514B]';

const BRAND_GRADIENTS: Record<string, string> = {
  samsung: 'bg-gradient-to-br from-[#0B1E4D] via-[#1D4ED8] to-[#2F6BFF]',
  xiaomi: 'bg-gradient-to-br from-[#4A1C03] via-[#C2410C] to-[#FF6900]',
  oppo: 'bg-gradient-to-br from-[#063829] via-[#059669] to-[#10B981]',
  realme: 'bg-gradient-to-br from-[#451A03] via-[#B45309] to-[#D97706]',
  infinix: 'bg-gradient-to-br from-[#083344] via-[#0891B2] to-[#0E7490]',
  tecno: 'bg-gradient-to-br from-[#0C2150] via-[#1D4ED8] to-[#3B82F6]',
  vivo: 'bg-gradient-to-br from-[#1E1B4B] via-[#4338CA] to-[#6366F1]',
  huawei: 'bg-gradient-to-br from-[#450A0A] via-[#B91C1C] to-[#DC2626]',
  honor: 'bg-gradient-to-br from-[#083344] via-[#0E7490] to-[#06B6D4]',
  apple: 'bg-gradient-to-br from-[#0F172A] via-[#334155] to-[#475569]',
  motorola: 'bg-gradient-to-br from-[#2E1065] via-[#6D28D9] to-[#8B5CF6]',
  nokia: 'bg-gradient-to-br from-[#0A1F5C] via-[#1E40AF] to-[#2563EB]',
  sony: 'bg-gradient-to-br from-[#111827] via-[#1F2937] to-[#374151]',
};

function getBrandGradientClass(brand: string | null | undefined): string {
  const key = (brand || '').trim().toLowerCase();
  if (!key || key === 'generic' || key === 'other') {
    return DEFAULT_BRAND_GRADIENT;
  }
  return BRAND_GRADIENTS[key] || DEFAULT_BRAND_GRADIENT;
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
  brand,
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
  const displayPlatformLabel =
    source === 'youtube' && isShort ? `${platformLabel} Shorts` : platformLabel;
  const gradientClass = getBrandGradientClass(brand);
  const displayTitle = (title || '').trim() || displayPlatformLabel;

  return (
    <div
      className={`@container relative w-full overflow-hidden bg-[var(--surface-muted)] ${aspectClass}`}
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
        <div
          className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden p-4 text-center select-none transition-transform duration-300 group-hover:scale-[1.02] ${gradientClass}`}
        >
          {/* Ambient decorative glows for depth */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 -left-10 h-36 w-36 rounded-full bg-white/15 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-12 -right-8 h-32 w-32 rounded-full bg-black/25 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-white/5"
          />

          {/* Compact preview for tiny table thumbnails (< 160px) */}
          <div className="relative z-10 flex @[160px]:hidden h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-black/25 text-white backdrop-blur-xs">
            <VideoPlatformIcon source={source} className="h-5 w-5" />
          </div>

          {/* Full generated card corner platform indicator */}
          <div className="hidden @[160px]:inline-flex absolute left-2.5 top-2.5 z-10 items-center gap-1.5 rounded-lg border border-white/20 bg-black/30 px-2 py-1 text-[11px] font-bold text-white/95 backdrop-blur-xs">
            <VideoPlatformIcon source={source} className="h-3.5 w-3.5 shrink-0" />
            <span>{displayPlatformLabel}</span>
          </div>

          {/* Centered title (max 2 lines) */}
          <div className="hidden @[160px]:flex relative z-10 w-full max-w-[92%] items-center justify-center pt-5">
            <p
              dir="auto"
              className="line-clamp-2 text-center text-sm font-extrabold leading-relaxed text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)] @[260px]:text-base"
            >
              {displayTitle}
            </p>
          </div>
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
