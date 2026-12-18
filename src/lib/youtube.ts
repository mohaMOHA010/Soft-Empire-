export type VideoSource = 'youtube' | 'tiktok' | 'facebook';

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const NUMERIC_ID_RE = /^\d{5,30}$/;
const SHORT_CODE_RE = /^[A-Za-z0-9_-]{3,64}$/;

export const UNSUPPORTED_VIDEO_URL_ERROR =
  'الرابط مش من يوتيوب أو تيك توك أو فيسبوك.';

export interface ParsedVideoUrl {
  valid: boolean;
  source: VideoSource | null;
  sourceId: string | null;
  sourceUrl: string;
  youtubeId: string | null;
  isShort: boolean;
  needsServerResolve: boolean;
  thumbnailUrl: string;
  fallbackThumbnailUrl: string;
  error: string | null;
}

export interface ParsedYouTubeUrl {
  valid: boolean;
  youtubeId: string | null;
  isShort: boolean;
  thumbnailUrl: string;
  fallbackThumbnailUrl: string;
  canonicalUrl: string;
  error: string | null;
}

export function buildYouTubeThumbnailUrl(youtubeId: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/maxresdefault.jpg`;
}

export function buildYouTubeFallbackThumbnailUrl(youtubeId: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg`;
}

export function getVideoPlatformLabel(source: VideoSource | null | undefined): string {
  if (source === 'tiktok') return 'تيك توك';
  if (source === 'facebook') return 'فيسبوك';
  if (source === 'youtube') return 'يوتيوب';
  return 'فيديو';
}

export function getVideoOpenLabel(source: VideoSource | null | undefined): string {
  if (source === 'tiktok') return 'افتح على تيك توك';
  if (source === 'facebook') return 'افتح على فيسبوك';
  if (source === 'youtube') return 'فتح على يوتيوب';
  return 'فتح رابط الفيديو';
}

export function isSafeHttpUrl(raw: unknown): boolean {
  if (typeof raw !== 'string' || !raw.trim()) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function tryParseUrl(rawInput: string): URL | null {
  const input = rawInput.trim();
  if (!input) return null;

  if (/^https?:\/\//i.test(input)) {
    try {
      return new URL(input);
    } catch {
      return null;
    }
  }

  if (
    /^(www\.|m\.|music\.|web\.|vm\.|vt\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com|tiktok\.com|facebook\.com|fb\.watch|fb\.com)\//i.test(
      input
    )
  ) {
    try {
      return new URL(`https://${input}`);
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Validates and extracts normalized metadata from YouTube, TikTok, or Facebook video links:
 * - YouTube: watch?v=, youtu.be/, shorts/, embed/, live/
 * - TikTok: tiktok.com/@user/video/{id}, vm.tiktok.com/{code}, vt.tiktok.com/{code}, tiktok.com/t/{code}
 * - Facebook: facebook.com/watch?v={id}, facebook.com/{page}/videos/{id}, /reel/{id}, fb.watch/{code}
 */
export function parseVideoUrl(rawInput: unknown): ParsedVideoUrl {
  const fail = (error: string): ParsedVideoUrl => ({
    valid: false,
    source: null,
    sourceId: null,
    sourceUrl: '',
    youtubeId: null,
    isShort: false,
    needsServerResolve: false,
    thumbnailUrl: '',
    fallbackThumbnailUrl: '',
    error,
  });

  if (typeof rawInput !== 'string') {
    return fail('من فضلك أدخل رابط الفيديو.');
  }

  const input = rawInput.trim();
  if (!input) {
    return fail('من فضلك الصق رابط الفيديو.');
  }

  const parsedUrl = tryParseUrl(input);
  if (
    !parsedUrl ||
    (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:')
  ) {
    return fail(UNSUPPORTED_VIDEO_URL_ERROR);
  }

  const rawHost = parsedUrl.hostname.toLowerCase();
  const host = rawHost
    .replace(/^www\./, '')
    .replace(/^m\./, '')
    .replace(/^music\./, '')
    .replace(/^web\./, '');

  // 1) YouTube
  if (
    host === 'youtu.be' ||
    host === 'youtube.com' ||
    host === 'youtube-nocookie.com'
  ) {
    let youtubeId: string | null = null;
    let isShort = false;

    if (host === 'youtu.be') {
      const seg = parsedUrl.pathname.split('/').filter(Boolean)[0] || '';
      if (YOUTUBE_ID_RE.test(seg)) {
        youtubeId = seg;
      }
    } else {
      const parts = parsedUrl.pathname.split('/').filter(Boolean);
      const vParam = parsedUrl.searchParams.get('v')?.trim() || '';

      if (
        (parts.length === 0 || parts[0].toLowerCase() === 'watch') &&
        YOUTUBE_ID_RE.test(vParam)
      ) {
        youtubeId = vParam;
      } else if (parts.length >= 2) {
        const prefix = parts[0].toLowerCase();
        const candidate = parts[1];
        if (prefix === 'shorts' && YOUTUBE_ID_RE.test(candidate)) {
          youtubeId = candidate;
          isShort = true;
        } else if (
          (prefix === 'embed' || prefix === 'live' || prefix === 'v') &&
          YOUTUBE_ID_RE.test(candidate)
        ) {
          youtubeId = candidate;
        }
      }
    }

    if (!youtubeId) {
      return fail(
        'تعذر استخراج معرف الفيديو من رابط يوتيوب. تأكد من صحة الرابط (watch أو youtu.be أو shorts).'
      );
    }

    const encodedId = encodeURIComponent(youtubeId);
    const sourceUrl = isShort
      ? `https://www.youtube.com/shorts/${encodedId}`
      : `https://www.youtube.com/watch?v=${encodedId}`;

    return {
      valid: true,
      source: 'youtube',
      sourceId: youtubeId,
      sourceUrl,
      youtubeId,
      isShort,
      needsServerResolve: false,
      thumbnailUrl: buildYouTubeThumbnailUrl(youtubeId),
      fallbackThumbnailUrl: buildYouTubeFallbackThumbnailUrl(youtubeId),
      error: null,
    };
  }

  // 2) TikTok
  if (
    rawHost === 'vm.tiktok.com' ||
    rawHost === 'vt.tiktok.com' ||
    host === 'tiktok.com'
  ) {
    const parts = parsedUrl.pathname.split('/').filter(Boolean);

    // Short links: vm.tiktok.com/<code>, vt.tiktok.com/<code>, tiktok.com/t/<code>
    if (rawHost === 'vm.tiktok.com' || rawHost === 'vt.tiktok.com') {
      const code = parts[0] || '';
      if (!SHORT_CODE_RE.test(code)) {
        return fail('رابط تيك توك المختصر غير صالح.');
      }
      return {
        valid: true,
        source: 'tiktok',
        sourceId: null,
        sourceUrl: `https://${rawHost}/${encodeURIComponent(code)}`,
        youtubeId: null,
        isShort: false,
        needsServerResolve: true,
        thumbnailUrl: '',
        fallbackThumbnailUrl: '',
        error: null,
      };
    }

    if (parts.length >= 2 && parts[0].toLowerCase() === 't') {
      const code = parts[1] || '';
      if (!SHORT_CODE_RE.test(code)) {
        return fail('رابط تيك توك المختصر غير صالح.');
      }
      return {
        valid: true,
        source: 'tiktok',
        sourceId: null,
        sourceUrl: `https://www.tiktok.com/t/${encodeURIComponent(code)}`,
        youtubeId: null,
        isShort: false,
        needsServerResolve: true,
        thumbnailUrl: '',
        fallbackThumbnailUrl: '',
        error: null,
      };
    }

    // Standard: tiktok.com/@user/video/<id>
    const videoIdx = parts.findIndex(
      (seg) => seg.toLowerCase() === 'video' || seg.toLowerCase() === 'v'
    );
    if (videoIdx !== -1 && parts[videoIdx + 1]) {
      const candidateId = parts[videoIdx + 1];
      if (NUMERIC_ID_RE.test(candidateId)) {
        const userPart =
          videoIdx >= 1 && parts[videoIdx - 1].startsWith('@')
            ? parts[videoIdx - 1]
            : '';
        const sourceUrl = userPart
          ? `https://www.tiktok.com/${userPart}/video/${candidateId}`
          : `https://www.tiktok.com/video/${candidateId}`;
        return {
          valid: true,
          source: 'tiktok',
          sourceId: candidateId,
          sourceUrl,
          youtubeId: null,
          isShort: false,
          needsServerResolve: false,
          thumbnailUrl: '',
          fallbackThumbnailUrl: '',
          error: null,
        };
      }
    }

    // Embed URL: tiktok.com/embed/v2/<id> or tiktok.com/embed/<id>
    if (parts[0]?.toLowerCase() === 'embed') {
      const candidateId =
        parts[parts.length - 1] || '';
      if (NUMERIC_ID_RE.test(candidateId)) {
        return {
          valid: true,
          source: 'tiktok',
          sourceId: candidateId,
          sourceUrl: `https://www.tiktok.com/video/${candidateId}`,
          youtubeId: null,
          isShort: false,
          needsServerResolve: false,
          thumbnailUrl: '',
          fallbackThumbnailUrl: '',
          error: null,
        };
      }
    }

    return fail(
      'تعذر استخراج معرف الفيديو من رابط تيك توك. تأكد من صحة رابط الفيديو.'
    );
  }

  // 3) Facebook
  if (host === 'fb.watch' || host === 'facebook.com' || host === 'fb.com') {
    const parts = parsedUrl.pathname.split('/').filter(Boolean);

    // Short link: fb.watch/<code>
    if (host === 'fb.watch') {
      const code = parts[0] || '';
      if (!SHORT_CODE_RE.test(code)) {
        return fail('رابط fb.watch غير صالح.');
      }
      return {
        valid: true,
        source: 'facebook',
        sourceId: null,
        sourceUrl: `https://fb.watch/${encodeURIComponent(code)}`,
        youtubeId: null,
        isShort: false,
        needsServerResolve: true,
        thumbnailUrl: '',
        fallbackThumbnailUrl: '',
        error: null,
      };
    }

    // Share short links: facebook.com/share/v/<code> or /share/r/<code> or /share/<code>
    if (parts[0]?.toLowerCase() === 'share' && parts.length >= 2) {
      const shareKind = parts[1].toLowerCase();
      const code =
        (shareKind === 'v' || shareKind === 'r') && parts[2]
          ? parts[2]
          : parts[1];
      if (SHORT_CODE_RE.test(code)) {
        const cleanPath =
          (shareKind === 'v' || shareKind === 'r') && parts[2]
            ? `/share/${shareKind}/${encodeURIComponent(code)}`
            : `/share/${encodeURIComponent(code)}`;
        return {
          valid: true,
          source: 'facebook',
          sourceId: null,
          sourceUrl: `https://www.facebook.com${cleanPath}`,
          youtubeId: null,
          isShort: false,
          needsServerResolve: true,
          thumbnailUrl: '',
          fallbackThumbnailUrl: '',
          error: null,
        };
      }
    }

    // facebook.com/watch?v=<id> or /watch/live?v=<id> or /video.php?v=<id>
    const vParam = parsedUrl.searchParams.get('v')?.trim() || '';
    if (
      (parts.length === 0 ||
        parts[0].toLowerCase() === 'watch' ||
        parts[0].toLowerCase() === 'video.php') &&
      NUMERIC_ID_RE.test(vParam)
    ) {
      return {
        valid: true,
        source: 'facebook',
        sourceId: vParam,
        sourceUrl: `https://www.facebook.com/watch/?v=${encodeURIComponent(vParam)}`,
        youtubeId: null,
        isShort: false,
        needsServerResolve: false,
        thumbnailUrl: '',
        fallbackThumbnailUrl: '',
        error: null,
      };
    }

    // facebook.com/reel/<id>
    if (parts[0]?.toLowerCase() === 'reel' && parts[1] && NUMERIC_ID_RE.test(parts[1])) {
      const reelId = parts[1];
      return {
        valid: true,
        source: 'facebook',
        sourceId: reelId,
        sourceUrl: `https://www.facebook.com/reel/${encodeURIComponent(reelId)}`,
        youtubeId: null,
        isShort: false,
        needsServerResolve: false,
        thumbnailUrl: '',
        fallbackThumbnailUrl: '',
        error: null,
      };
    }

    // facebook.com/<page>/videos/<id> or facebook.com/videos/<id> or /<page>/videos/<slug>/<id>
    const videosIdx = parts.findIndex((seg) => seg.toLowerCase() === 'videos');
    if (videosIdx !== -1) {
      for (let i = parts.length - 1; i > videosIdx; i -= 1) {
        if (NUMERIC_ID_RE.test(parts[i])) {
          const videoId = parts[i];
          const pageSeg = videosIdx >= 1 ? parts[0] : '';
          const sourceUrl = pageSeg
            ? `https://www.facebook.com/${encodeURIComponent(pageSeg)}/videos/${encodeURIComponent(videoId)}`
            : `https://www.facebook.com/videos/${encodeURIComponent(videoId)}`;
          return {
            valid: true,
            source: 'facebook',
            sourceId: videoId,
            sourceUrl,
            youtubeId: null,
            isShort: false,
            needsServerResolve: false,
            thumbnailUrl: '',
            fallbackThumbnailUrl: '',
            error: null,
          };
        }
      }
    }

    return fail(
      'تعذر استخراج معرف الفيديو من رابط فيسبوك. استخدم watch?v= أو videos/ أو reel/ أو fb.watch.'
    );
  }

  return fail(UNSUPPORTED_VIDEO_URL_ERROR);
}

/**
 * Backwards-compatible wrapper used by existing callers that only check YouTube metadata.
 */
export function parseYouTubeUrl(rawInput: unknown): ParsedYouTubeUrl {
  const parsed = parseVideoUrl(rawInput);
  if (!parsed.valid || parsed.source !== 'youtube' || !parsed.sourceId) {
    return {
      valid: false,
      youtubeId: null,
      isShort: false,
      thumbnailUrl: '',
      fallbackThumbnailUrl: '',
      canonicalUrl: '',
      error: parsed.error || UNSUPPORTED_VIDEO_URL_ERROR,
    };
  }
  return {
    valid: true,
    youtubeId: parsed.sourceId,
    isShort: parsed.isShort,
    thumbnailUrl: parsed.thumbnailUrl,
    fallbackThumbnailUrl: parsed.fallbackThumbnailUrl,
    canonicalUrl: parsed.sourceUrl,
    error: null,
  };
}
