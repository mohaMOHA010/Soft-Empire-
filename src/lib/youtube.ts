const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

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

/**
 * Validates and extracts metadata from YouTube links:
 * - youtube.com/watch?v={id} (or m.youtube.com / music.youtube.com)
 * - youtu.be/{id}
 * - youtube.com/shorts/{id}
 * - youtube.com/embed/{id}, youtube-nocookie.com/embed/{id}, youtube.com/live/{id}
 */
export function parseYouTubeUrl(rawInput: unknown): ParsedYouTubeUrl {
  const fail = (error: string): ParsedYouTubeUrl => ({
    valid: false,
    youtubeId: null,
    isShort: false,
    thumbnailUrl: '',
    fallbackThumbnailUrl: '',
    canonicalUrl: '',
    error,
  });

  if (typeof rawInput !== 'string') {
    return fail('من فضلك أدخل رابط فيديو يوتيوب.');
  }

  const input = rawInput.trim();
  if (!input) {
    return fail('من فضلك الصق رابط فيديو يوتيوب.');
  }

  let parsedUrl: URL | null = null;
  if (/^https?:\/\//i.test(input)) {
    try {
      parsedUrl = new URL(input);
    } catch {
      parsedUrl = null;
    }
  } else if (/^(www\.|m\.|music\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(input)) {
    try {
      parsedUrl = new URL(`https://${input}`);
    } catch {
      parsedUrl = null;
    }
  } else {
    return fail(
      'رابط غير صحيح. الصق رابط يوتيوب بصيغة watch أو youtu.be أو shorts.'
    );
  }

  if (!parsedUrl || (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:')) {
    return fail(
      'رابط غير صحيح. الصق رابط يوتيوب بصيغة watch أو youtu.be أو shorts.'
    );
  }

  const host = parsedUrl.hostname
    .toLowerCase()
    .replace(/^www\./, '')
    .replace(/^m\./, '')
    .replace(/^music\./, '');

  let youtubeId: string | null = null;
  let isShort = false;

  if (host === 'youtu.be') {
    const seg = parsedUrl.pathname.split('/').filter(Boolean)[0] || '';
    if (YOUTUBE_ID_RE.test(seg)) {
      youtubeId = seg;
    }
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const parts = parsedUrl.pathname.split('/').filter(Boolean);
    const vParam = parsedUrl.searchParams.get('v')?.trim() || '';

    if ((parts.length === 0 || parts[0].toLowerCase() === 'watch') && YOUTUBE_ID_RE.test(vParam)) {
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
  } else {
    return fail(
      'الرابط ليس رابط يوتيوب. يُسمح فقط بروابط youtube.com أو youtu.be أو shorts.'
    );
  }

  if (!youtubeId) {
    return fail(
      'تعذر استخراج معرف الفيديو من رابط يوتيوب. تأكد من صحة الرابط (watch أو youtu.be أو shorts).'
    );
  }

  const encodedId = encodeURIComponent(youtubeId);
  return {
    valid: true,
    youtubeId,
    isShort,
    thumbnailUrl: buildYouTubeThumbnailUrl(youtubeId),
    fallbackThumbnailUrl: buildYouTubeFallbackThumbnailUrl(youtubeId),
    canonicalUrl: isShort
      ? `https://www.youtube.com/shorts/${encodedId}`
      : `https://www.youtube.com/watch?v=${encodedId}`,
    error: null,
  };
}
