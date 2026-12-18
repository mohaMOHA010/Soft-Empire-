import {
  type VideoSource,
  UNSUPPORTED_VIDEO_URL_ERROR,
  buildYouTubeFallbackThumbnailUrl,
  buildYouTubeThumbnailUrl,
  isSafeHttpUrl,
  parseVideoUrl,
} from '../lib/youtube';

const PLATFORM_REDIRECT_HOSTS = new Set<string>([
  'vm.tiktok.com',
  'vt.tiktok.com',
  'tiktok.com',
  'www.tiktok.com',
  'm.tiktok.com',
  'fb.watch',
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'web.facebook.com',
  'fb.com',
  'www.fb.com',
]);

const KNOWN_VIDEO_HOSTS = new Set<string>([
  ...PLATFORM_REDIRECT_HOSTS,
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

function isIpOrLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/\.$/, '');
  if (!lower || lower === 'localhost' || lower.endsWith('.localhost') || lower.endsWith('.local') || lower.endsWith('.internal')) {
    return true;
  }
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(lower)) {
    return true;
  }
  if (lower.includes(':') || lower.startsWith('[')) {
    return true;
  }
  return false;
}

export function isAllowedPlatformHost(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    if (parsed.username || parsed.password) {
      return false;
    }
    if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
      return false;
    }
    const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
    if (isIpOrLocalHostname(host)) {
      return false;
    }
    if (KNOWN_VIDEO_HOSTS.has(host)) {
      return true;
    }
    return (
      host.endsWith('.tiktok.com') ||
      host.endsWith('.facebook.com') ||
      host.endsWith('.youtube.com')
    );
  } catch {
    return false;
  }
}

function isKnownPlatformUrlAttempt(rawInput: string): boolean {
  const trimmed = rawInput.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    );
    const host = parsed.hostname
      .toLowerCase()
      .replace(/^www\./, '')
      .replace(/^m\./, '')
      .replace(/^music\./, '')
      .replace(/^web\./, '');
    return (
      host === 'youtube.com' ||
      host === 'youtu.be' ||
      host === 'youtube-nocookie.com' ||
      host === 'tiktok.com' ||
      host === 'vm.tiktok.com' ||
      host === 'vt.tiktok.com' ||
      host === 'facebook.com' ||
      host === 'fb.watch' ||
      host === 'fb.com' ||
      host.endsWith('.tiktok.com') ||
      host.endsWith('.facebook.com')
    );
  } catch {
    return false;
  }
}

export interface ResolvedServerVideo {
  valid: boolean;
  source: VideoSource | null;
  sourceId: string;
  sourceUrl: string;
  youtubeId: string | null;
  isShort: boolean;
  thumbnailUrl: string;
  fallbackThumbnailUrl: string;
  isDirectVideo: boolean;
  error: string | null;
}

const EXTERNAL_FETCH_TIMEOUT_MS = 5000;

async function followShortLinkRedirect(shortUrl: string): Promise<string | null> {
  if (!isAllowedPlatformHost(shortUrl)) {
    return null;
  }

  try {
    const res = await fetch(shortUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      },
    });
    const finalUrl = res.url;
    await res.body?.cancel().catch(() => undefined);

    if (finalUrl && isAllowedPlatformHost(finalUrl)) {
      return finalUrl;
    }
    return null;
  } catch (err) {
    console.warn('[video-resolve] short link resolve failed/timed out, continuing without unshortened id:', {
      shortUrl,
      reason: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

export async function resolveVideoSourceOnServer(
  rawInput: unknown,
  allowDirectUrl = false
): Promise<ResolvedServerVideo> {
  const empty = (valid: boolean, error: string | null): ResolvedServerVideo => ({
    valid,
    source: null,
    sourceId: '',
    sourceUrl: '',
    youtubeId: null,
    isShort: false,
    thumbnailUrl: '',
    fallbackThumbnailUrl: '',
    isDirectVideo: false,
    error,
  });

  if (typeof rawInput !== 'string') {
    return allowDirectUrl ? empty(true, null) : empty(false, 'من فضلك أدخل رابط الفيديو.');
  }

  const trimmed = rawInput.trim();
  if (!trimmed) {
    return allowDirectUrl ? empty(true, null) : empty(false, 'من فضلك الصق رابط الفيديو.');
  }

  const parsed = parseVideoUrl(trimmed);
  if (!parsed.valid) {
    // Allow direct http/https video links only for sections that explicitly permit them (e.g. maintenance),
    // and never treat malformed YouTube/TikTok/Facebook URLs as direct videos.
    if (allowDirectUrl && isSafeHttpUrl(trimmed) && !isKnownPlatformUrlAttempt(trimmed)) {
      return {
        valid: true,
        source: null,
        sourceId: '',
        sourceUrl: trimmed,
        youtubeId: null,
        isShort: false,
        thumbnailUrl: '',
        fallbackThumbnailUrl: '',
        isDirectVideo: true,
        error: null,
      };
    }

    return empty(false, parsed.error || UNSUPPORTED_VIDEO_URL_ERROR);
  }

  if (!parsed.source) {
    return empty(false, parsed.error || UNSUPPORTED_VIDEO_URL_ERROR);
  }

  let finalSource: VideoSource = parsed.source;
  let finalSourceId = parsed.sourceId || '';
  let finalSourceUrl = parsed.sourceUrl;
  let finalYoutubeId = parsed.youtubeId;
  let finalIsShort = parsed.isShort;
  let finalThumb = parsed.thumbnailUrl;
  let finalFallbackThumb = parsed.fallbackThumbnailUrl;

  if (parsed.needsServerResolve && parsed.sourceUrl) {
    const resolvedRedirectUrl = await followShortLinkRedirect(parsed.sourceUrl);
    if (resolvedRedirectUrl) {
      const reParsed = parseVideoUrl(resolvedRedirectUrl);
      if (reParsed.valid && reParsed.source && reParsed.source === finalSource) {
        finalSource = reParsed.source;
        finalSourceId = reParsed.sourceId || finalSourceId;
        finalSourceUrl = reParsed.sourceUrl || resolvedRedirectUrl;
        finalYoutubeId = reParsed.youtubeId;
        finalIsShort = reParsed.isShort;
        finalThumb = reParsed.thumbnailUrl;
        finalFallbackThumb = reParsed.fallbackThumbnailUrl;
      }
    }
  }

  return {
    valid: true,
    source: finalSource,
    sourceId: finalSourceId,
    sourceUrl: finalSourceUrl,
    youtubeId: finalSource === 'youtube' ? finalYoutubeId : null,
    isShort: finalSource === 'youtube' ? finalIsShort : false,
    thumbnailUrl:
      finalThumb ||
      (finalSource === 'youtube' && finalYoutubeId
        ? buildYouTubeThumbnailUrl(finalYoutubeId)
        : ''),
    fallbackThumbnailUrl:
      finalFallbackThumb ||
      (finalSource === 'youtube' && finalYoutubeId
        ? buildYouTubeFallbackThumbnailUrl(finalYoutubeId)
        : ''),
    isDirectVideo: false,
    error: null,
  };
}

export interface PlatformOEmbedMeta {
  title: string;
  thumbnailUrl: string;
}

export async function fetchYouTubeOEmbedTitle(
  canonicalUrl: string,
  youtubeId: string,
  isShort = false
): Promise<string> {
  const targetUrl =
    canonicalUrl && isAllowedPlatformHost(canonicalUrl)
      ? canonicalUrl
      : isShort
        ? `https://www.youtube.com/shorts/${encodeURIComponent(youtubeId)}`
        : `https://www.youtube.com/watch?v=${encodeURIComponent(youtubeId)}`;

  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(targetUrl)}&format=json`;
  try {
    const res = await fetch(oembedUrl, {
      method: 'GET',
      signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as { title?: unknown };
      if (typeof data?.title === 'string' && data.title.trim()) {
        return data.title.trim();
      }
    }
  } catch (err) {
    console.warn('[youtube-oembed] lookup failed/timed out, continuing:', {
      youtubeId,
      reason: err instanceof Error ? err.message : String(err),
    });
  }
  return '';
}

export async function fetchTikTokOEmbedMeta(
  sourceUrl: string
): Promise<PlatformOEmbedMeta> {
  if (!sourceUrl || !isAllowedPlatformHost(sourceUrl)) {
    return { title: '', thumbnailUrl: '' };
  }

  const oembedUrl = `https://www.tiktok.com/oembed?url=${encodeURIComponent(sourceUrl)}`;
  try {
    const res = await fetch(oembedUrl, {
      method: 'GET',
      signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        title?: unknown;
        thumbnail_url?: unknown;
      };
      const title =
        typeof data?.title === 'string' ? data.title.trim().slice(0, 300) : '';
      const rawThumb =
        typeof data?.thumbnail_url === 'string' ? data.thumbnail_url.trim() : '';
      const thumbnailUrl = rawThumb && isSafeHttpUrl(rawThumb) ? rawThumb : '';
      return { title, thumbnailUrl };
    }
    console.warn('[tiktok-oembed] non-2xx response, continuing with fallback:', {
      status: res.status,
    });
  } catch (err) {
    console.warn('[tiktok-oembed] lookup failed/timed out, continuing with fallback:', {
      reason: err instanceof Error ? err.message : String(err),
    });
  }
  return { title: '', thumbnailUrl: '' };
}

export async function fetchPlatformMetadata(
  source: VideoSource | null,
  sourceUrl: string,
  youtubeId: string | null,
  isShort = false
): Promise<PlatformOEmbedMeta> {
  if (source === 'youtube' && youtubeId) {
    const title = await fetchYouTubeOEmbedTitle(sourceUrl, youtubeId, isShort);
    return {
      title,
      thumbnailUrl: buildYouTubeThumbnailUrl(youtubeId),
    };
  }

  if (source === 'tiktok' && sourceUrl) {
    return fetchTikTokOEmbedMeta(sourceUrl);
  }

  // Facebook: no oEmbed call and no automatic title/thumbnail.
  return { title: '', thumbnailUrl: '' };
}
