import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { requireAuth } from '../lib/accessGate';
import { applySeoMetadata } from '../lib/seo';
import { resolveApiUrl } from '../lib/api';
import {
  type VideoSource,
  getVideoOpenLabel,
  getVideoPlatformLabel,
  isSafeHttpUrl,
} from '../lib/youtube';
import { VideoPlatformMedia } from '../components/video/VideoPlatformMedia';
import { VideoSourcePlayer } from '../components/video/VideoSourcePlayer';
import { VideoCommentsSection } from '../components/video/VideoCommentsSection';

export interface VulnerabilityVideo {
  id: string;
  source: VideoSource;
  sourceId: string;
  sourceUrl: string;
  t: string;
  s: number;
  d: string;
  th: string;
  sh: boolean;
  c: string;
  b: string;
  k: string;
  l: string;
  g: string[];
  p: boolean;
}

interface VulnerabilityApiItem {
  id: string;
  source?: VideoSource;
  sourceId?: string;
  sourceUrl?: string;
  youtubeId?: string | null;
  title: string;
  durationSeconds?: number;
  publishedOn?: string;
  thumbnailUrl?: string;
  isShort?: boolean;
  category?: string;
  brand?: string;
  kind?: string;
  lang?: string;
  tags?: string[];
  isPublished?: boolean;
}

function mapApiVideo(item: VulnerabilityApiItem): VulnerabilityVideo {
  const id = String(item.id || '').trim();
  const source: VideoSource =
    item.source === 'tiktok' ||
    item.source === 'facebook' ||
    item.source === 'youtube'
      ? item.source
      : 'youtube';
  const sourceId = String(
    item.sourceId || (source === 'youtube' ? item.youtubeId || id : '')
  ).trim();
  const isShort = Boolean(item.isShort);
  const fallbackSourceUrl =
    source === 'youtube' && sourceId
      ? isShort
        ? `https://www.youtube.com/shorts/${encodeURIComponent(sourceId)}`
        : `https://www.youtube.com/watch?v=${encodeURIComponent(sourceId)}`
      : '';
  const sourceUrl = String(item.sourceUrl || fallbackSourceUrl).trim();
  const thumb = String(item.thumbnailUrl || '').trim();
  const defaultThumb =
    source === 'youtube' && sourceId
      ? `https://i.ytimg.com/vi/${encodeURIComponent(sourceId)}/maxresdefault.jpg`
      : '';
  return {
    id,
    source,
    sourceId,
    sourceUrl,
    t: String(item.title || ''),
    s: Math.max(0, Math.floor(Number(item.durationSeconds || 0) || 0)),
    d: String(item.publishedOn || ''),
    th: thumb || defaultThumb,
    sh: source === 'youtube' ? isShort : false,
    c: String(item.category || 'multi'),
    b: String(item.brand || 'generic'),
    k: String(item.kind || 'frp_bypass'),
    l: String(item.lang || 'ar'),
    g: Array.isArray(item.tags) ? item.tags.map((tag) => String(tag || '')) : [],
    p: item.isPublished !== false,
  };
}

interface VulnerabilitiesFilterOptions {
  c: string[];
  b: string[];
  k: string[];
  t: string[];
  l: string[];
}

const EMPTY_FILTER_OPTIONS: VulnerabilitiesFilterOptions = {
  c: [],
  b: [],
  k: [],
  t: [],
  l: [],
};

interface PublishedVulnerabilitiesResult {
  videos: VulnerabilityVideo[];
  total: number;
  page: number;
  totalPages: number;
  libraryTotal: number;
  filters: VulnerabilitiesFilterOptions;
}

async function fetchPublishedVulnerabilities(options?: {
  page?: number;
  limit?: number;
  q?: string;
  filters?: Partial<FilterState>;
  sort?: SortOption;
  id?: string;
  signal?: AbortSignal;
}): Promise<PublishedVulnerabilitiesResult> {
  const params = new URLSearchParams();
  if (options?.id) {
    params.set('id', options.id);
  } else {
    params.set('page', String(options?.page || 1));
    params.set('limit', String(options?.limit || 24));
    if (options?.q?.trim()) params.set('q', options.q.trim());
    if (options?.filters?.c && options.filters.c.length > 0) {
      params.set('c', options.filters.c.join(','));
    }
    if (options?.filters?.b && options.filters.b.length > 0) {
      params.set('b', options.filters.b.join(','));
    }
    if (options?.filters?.k && options.filters.k.length > 0) {
      params.set('k', options.filters.k.join(','));
    }
    if (options?.filters?.t && options.filters.t.length > 0) {
      params.set('t', options.filters.t.join(','));
    }
    if (options?.filters?.l && options.filters.l.length > 0) {
      params.set('l', options.filters.l.join(','));
    }
    if (options?.sort && options.sort !== 'newest') {
      params.set('sort', options.sort);
    }
  }

  const res = await fetch(resolveApiUrl(`/api/vulnerabilities?${params.toString()}`), {
    method: 'GET',
    credentials: 'include',
    signal: options?.signal,
  });
  if (!res.ok) {
    throw new Error('تعذر تحميل مكتبة الثغرات');
  }
  const data = (await res.json()) as
    | VulnerabilityApiItem[]
    | {
        videos?: VulnerabilityApiItem[];
        total?: number;
        page?: number;
        totalPages?: number;
        libraryTotal?: number;
        filters?: Partial<VulnerabilitiesFilterOptions>;
      };

  const list = Array.isArray(data)
    ? data
    : Array.isArray(data?.videos)
      ? data.videos
      : [];
  const videos = list.map(mapApiVideo).filter((v) => v.id && v.p === true);
  if (Array.isArray(data)) {
    return {
      videos,
      total: videos.length,
      page: 1,
      totalPages: videos.length > 0 ? 1 : 0,
      libraryTotal: videos.length,
      filters: EMPTY_FILTER_OPTIONS,
    };
  }

  const total = typeof data.total === 'number' ? data.total : videos.length;
  const page = typeof data.page === 'number' && data.page >= 1 ? data.page : 1;
  const limit = options?.limit || 24;
  const totalPages =
    typeof data.totalPages === 'number'
      ? data.totalPages
      : total > 0
        ? Math.ceil(total / limit)
        : 0;
  const libraryTotal =
    typeof data.libraryTotal === 'number' ? data.libraryTotal : total;

  return {
    videos,
    total,
    page,
    totalPages,
    libraryTotal,
    filters: {
      c: Array.isArray(data.filters?.c) ? data.filters.c : [],
      b: Array.isArray(data.filters?.b) ? data.filters.b : [],
      k: Array.isArray(data.filters?.k) ? data.filters.k : [],
      t: Array.isArray(data.filters?.t) ? data.filters.t : [],
      l: Array.isArray(data.filters?.l) ? data.filters.l : [],
    },
  };
}

type SortOption = 'newest' | 'oldest' | 'longest' | 'shortest' | 'alpha';

type FilterGroupKey = 'c' | 'b' | 'k' | 't' | 'l';

interface FilterState {
  c: string[];
  b: string[];
  k: string[];
  t: string[];
  l: string[];
}

const EMPTY_FILTERS: FilterState = {
  c: [],
  b: [],
  k: [],
  t: [],
  l: [],
};

const SORT_LABELS: Array<{ value: SortOption; label: string }> = [
  { value: 'newest', label: 'الأحدث' },
  { value: 'oldest', label: 'الأقدم' },
  { value: 'longest', label: 'الأطول' },
  { value: 'shortest', label: 'الأقصر' },
  { value: 'alpha', label: 'أبجدي' },
];

const STAGGER_DELAY_CLASSES = [
  'delay-0',
  'delay-[40ms]',
  'delay-[80ms]',
  'delay-[120ms]',
  'delay-[160ms]',
  'delay-[200ms]',
  'delay-[240ms]',
  'delay-[280ms]',
] as const;

const LEGAL_NOTICE_TEXT =
  'هذا القسم مكتبة تعليمية لفيديوهات منشورة على يوتيوب وتيك توك وفيسبوك تشرح الثغرات وطرق حماية الأجهزة، والمحتوى ملك أصحابه ويُعرض من خلال المشغلات الرسمية. لا نقدم أدوات أو برامج أو خطوات تنفيذ.';

function normalizeChar(ch: string): string {
  if (ch === 'أ' || ch === 'إ' || ch === 'آ') return 'ا';
  if (ch === 'ة') return 'ه';
  if (ch === 'ى') return 'ي';
  if (/[\u064B-\u065F\u0670\u0640]/.test(ch)) return '';
  return ch.toLowerCase();
}

function normalizeText(input: string): string {
  let out = '';
  for (const ch of input) {
    out += normalizeChar(ch);
  }
  return out.replace(/\s+/g, ' ').trim();
}

const RAW_ALIAS_ENTRIES: Array<{ en: string; aliases: string[] }> = [
  { en: 'samsung', aliases: ['سامسونج'] },
  { en: 'huawei', aliases: ['هواوي', 'هواوى'] },
  { en: 'oppo', aliases: ['أوبو', 'اوبو'] },
  { en: 'vivo', aliases: ['فيفو'] },
  { en: 'xiaomi', aliases: ['شاومي'] },
  { en: 'realme', aliases: ['ريلمي'] },
  { en: 'infinix', aliases: ['إنفينكس', 'انفينكس'] },
  { en: 'sony', aliases: ['سوني'] },
  { en: 'apple', aliases: ['آيفون', 'ايفون', 'ابل'] },
  { en: 'short', aliases: ['شورتس', 'شورت'] },
  {
    en: 'frp',
    aliases: ['تجاوز', 'فتح', 'ازالة', 'إزالة', 'فرمتة', 'فرمطة', 'فورمات'],
  },
  { en: 'unlock', aliases: ['فتح', 'قفل'] },
  { en: 'account_lock', aliases: ['قفل الحساب'] },
  { en: 'activation_lock', aliases: ['قفل التنشيط', 'آيكلاود', 'ايكلاود'] },
];

const ALIAS_TOKEN_MAP: Map<string, string[]> = (() => {
  const map = new Map<string, string[]>();
  for (const entry of RAW_ALIAS_ENTRIES) {
    for (const rawAlias of entry.aliases) {
      const normAlias = normalizeText(rawAlias);
      if (!normAlias) continue;
      const existing = map.get(normAlias) ?? [];
      if (!existing.includes(entry.en)) {
        existing.push(entry.en);
      }
      map.set(normAlias, existing);
    }
  }
  return map;
})();

interface QueryTerm {
  rawWord: string;
  matchTokens: string[];
}

function buildQueryTerms(query: string): QueryTerm[] {
  const norm = normalizeText(query);
  if (!norm) return [];
  const rawWords = norm.split(' ').filter(Boolean);
  const terms: QueryTerm[] = [];

  for (let i = 0; i < rawWords.length; i++) {
    if (i + 1 < rawWords.length) {
      const twoWord = `${rawWords[i]} ${rawWords[i + 1]}`;
      const phraseAliases = ALIAS_TOKEN_MAP.get(twoWord);
      if (phraseAliases && phraseAliases.length > 0) {
        terms.push({
          rawWord: twoWord,
          matchTokens: [twoWord, ...phraseAliases],
        });
        i += 1;
        continue;
      }
    }

    const w = rawWords[i];
    const wordAliases = ALIAS_TOKEN_MAP.get(w) ?? [];
    const matchTokens = [w];
    for (const tok of wordAliases) {
      if (!matchTokens.includes(tok)) matchTokens.push(tok);
    }
    terms.push({
      rawWord: w,
      matchTokens,
    });
  }

  return terms;
}

function mapNormalizedWithOffsets(input: string): {
  norm: string;
  startOffsets: number[];
  endOffsets: number[];
} {
  let norm = '';
  const startOffsets: number[] = [];
  const endOffsets: number[] = [];

  let i = 0;
  for (const ch of input) {
    const chLen = ch.length;
    const mapped = normalizeChar(ch);
    for (const mCh of mapped) {
      norm += mCh;
      startOffsets.push(i);
      endOffsets.push(i + chLen);
    }
    i += chLen;
  }

  return { norm, startOffsets, endOffsets };
}

function renderHighlightedTitle(title: string, highlightTokens: string[]) {
  if (highlightTokens.length === 0) return title;

  const { norm, startOffsets, endOffsets } = mapNormalizedWithOffsets(title);
  if (!norm) return title;

  const ranges: Array<[number, number]> = [];
  for (const token of highlightTokens) {
    if (!token) continue;
    let from = 0;
    while (from < norm.length) {
      const idx = norm.indexOf(token, from);
      if (idx === -1) break;
      const origStart = startOffsets[idx];
      const origEnd = endOffsets[idx + token.length - 1];
      if (origStart !== undefined && origEnd !== undefined && origEnd > origStart) {
        ranges.push([origStart, origEnd]);
      }
      from = idx + token.length;
    }
  }

  if (ranges.length === 0) return title;

  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: Array<[number, number]> = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (!last || r[0] > last[1]) {
      merged.push([r[0], r[1]]);
    } else if (r[1] > last[1]) {
      last[1] = r[1];
    }
  }

  const parts: Array<{ text: string; hit: boolean; key: number }> = [];
  let cursor = 0;
  merged.forEach(([start, end], index) => {
    if (start > cursor) {
      parts.push({ text: title.slice(cursor, start), hit: false, key: index * 2 });
    }
    parts.push({ text: title.slice(start, end), hit: true, key: index * 2 + 1 });
    cursor = end;
  });
  if (cursor < title.length) {
    parts.push({ text: title.slice(cursor), hit: false, key: merged.length * 2 });
  }

  return (
    <>
      {parts.map((part) =>
        part.hit ? (
          <mark
            key={part.key}
            className="rounded bg-[var(--surface-muted)] px-1 font-bold text-[var(--link-and-active)]"
          >
            {part.text}
          </mark>
        ) : (
          <Fragment key={part.key}>{part.text}</Fragment>
        )
      )}
    </>
  );
}

const BRAND_LABELS: Record<string, string> = {
  samsung: 'سامسونج',
  سامسونج: 'سامسونج',
  oppo: 'أوبو',
  اوبو: 'أوبو',
  huawei: 'هواوي',
  هواوي: 'هواوي',
  vivo: 'فيفو',
  فيفو: 'فيفو',
  xiaomi: 'شاومي',
  شاومي: 'شاومي',
  realme: 'ريلمي',
  ريلمي: 'ريلمي',
  sony: 'سوني',
  سوني: 'سوني',
  infinix: 'إنفينكس',
  انفينكس: 'إنفينكس',
  apple: 'أبل',
  ابل: 'أبل',
  generic: 'أخرى',
  other: 'أخرى',
  اخري: 'أخرى',
};

const CANONICAL_ALLOWED_FILTERS: Record<FilterGroupKey, Set<string>> = {
  c: new Set(['أندرويد', 'آيفون', 'متعدد']),
  b: new Set([
    'سامسونج',
    'أوبو',
    'هواوي',
    'فيفو',
    'شاومي',
    'ريلمي',
    'سوني',
    'إنفينكس',
    'أبل',
    'أخرى',
  ]),
  k: new Set(['فيديو', 'شورتس']),
  t: new Set([
    'تجاوز حماية جوجل',
    'أدوات فك القفل',
    'قفل الحساب',
    'قفل التنشيط',
    'أخرى',
  ]),
  l: new Set(['عربي', 'إنجليزي', 'أخرى']),
};

function getCanonicalBrand(video: VulnerabilityVideo): string {
  const n = normalizeText(video.b || '');
  return BRAND_LABELS[n] ?? 'أخرى';
}

function getCanonicalKind(video: VulnerabilityVideo): 'فيديو' | 'شورتس' {
  return video.sh ? 'شورتس' : 'فيديو';
}

function getSafeThumbnailUrl(video: VulnerabilityVideo): string {
  if (video.th && isSafeHttpUrl(video.th)) {
    return video.th;
  }
  if (video.source === 'youtube' && video.sourceId) {
    return `https://i.ytimg.com/vi/${encodeURIComponent(video.sourceId)}/maxresdefault.jpg`;
  }
  return '';
}

function getSafeExternalVideoUrl(video: VulnerabilityVideo): string {
  if (video.sourceUrl && isSafeHttpUrl(video.sourceUrl)) {
    return video.sourceUrl;
  }
  if (video.source === 'youtube' && video.sourceId) {
    return video.sh
      ? `https://www.youtube.com/shorts/${encodeURIComponent(video.sourceId)}`
      : `https://www.youtube.com/watch?v=${encodeURIComponent(video.sourceId)}`;
  }
  return '';
}

function formatIsoDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  let iso = 'PT';
  if (hrs > 0) iso += `${hrs}H`;
  if (mins > 0) iso += `${mins}M`;
  if (secs > 0 || (hrs === 0 && mins === 0)) iso += `${secs}S`;
  return iso;
}

function parseStateFromSearch(
  searchStr: string,
  allowedByGroup: Record<FilterGroupKey, Set<string>>
): {
  q: string;
  filters: FilterState;
  sort: SortOption;
  page: number;
  videoId: string | null;
} {
  const params = new URLSearchParams(searchStr);
  const splitList = (key: FilterGroupKey) => {
    const raw = params.get(key) || '';
    if (!raw) return [];
    const allowedSet = allowedByGroup[key];
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => allowedSet.has(s));
  };

  const sortRaw = params.get('sort') || 'newest';
  const validSorts: SortOption[] = [
    'newest',
    'oldest',
    'longest',
    'shortest',
    'alpha',
  ];
  const sort: SortOption = validSorts.includes(sortRaw as SortOption)
    ? (sortRaw as SortOption)
    : 'newest';

  const pageRaw = Number(params.get('page') || 1);
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;

  const vRaw = params.get('v');
  return {
    q: params.get('q') || '',
    filters: {
      c: splitList('c'),
      b: splitList('b'),
      k: splitList('k'),
      t: splitList('t'),
      l: splitList('l'),
    },
    sort,
    page,
    videoId: vRaw ? vRaw.trim() : null,
  };
}

function buildSearchString(state: {
  q: string;
  filters: FilterState;
  sort: SortOption;
  page: number;
  videoId: string | null;
}): string {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set('q', state.q.trim());
  if (state.filters.c.length > 0) params.set('c', state.filters.c.join(','));
  if (state.filters.b.length > 0) params.set('b', state.filters.b.join(','));
  if (state.filters.k.length > 0) params.set('k', state.filters.k.join(','));
  if (state.filters.t.length > 0) params.set('t', state.filters.t.join(','));
  if (state.filters.l.length > 0) params.set('l', state.filters.l.join(','));
  if (state.sort !== 'newest') params.set('sort', state.sort);
  if (state.page > 1) params.set('page', String(state.page));
  if (state.videoId) params.set('v', state.videoId);
  const str = params.toString();
  return str ? `?${str}` : '';
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

function VideoCard({
  video,
  isShort,
  highlightTokens,
  revealed,
  delayClass,
  onOpen,
}: {
  video: VulnerabilityVideo;
  isShort: boolean;
  highlightTokens: string[];
  revealed: boolean;
  delayClass: string;
  onOpen: (video: VulnerabilityVideo, triggerEl: HTMLButtonElement) => void;
}) {
  const thumbSrc = getSafeThumbnailUrl(video);

  return (
    <button
      type="button"
      title={video.t}
      aria-label={`تشغيل فيديو: ${video.t}`}
      onClick={(e) => onOpen(video, e.currentTarget)}
      className={`group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-right shadow-[var(--shadow)] transition-[transform,opacity,border-color] duration-300 ease-out hover:border-[var(--brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] motion-reduce:transform-none motion-reduce:transition-none ${delayClass} ${
        revealed ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
      }`}
    >
      <VideoPlatformMedia
        source={video.source}
        thumbnailUrl={thumbSrc}
        youtubeId={video.source === 'youtube' ? video.sourceId : null}
        title={video.t}
        brand={video.b}
        isShort={isShort || video.sh}
        aspectClass={isShort ? 'aspect-[9/16]' : 'aspect-video'}
        showPlayOverlay={false}
      />

      <div className="flex flex-1 flex-col justify-between gap-2 p-3.5 text-right">
        <span
          title={video.t}
          dir="auto"
          className="line-clamp-2 min-h-[2.5rem] w-full text-right text-sm font-bold leading-5 text-[var(--ink)] group-hover:text-[var(--link-and-active)] transition-colors"
        >
          {renderHighlightedTitle(video.t, highlightTokens)}
        </span>
        {video.source !== 'youtube' && (
          <span className="text-[11px] font-semibold text-[var(--link-and-active)]">
            {getVideoPlatformLabel(video.source)}
          </span>
        )}
      </div>
    </button>
  );
}

export function VulnerabilitiesHomeBlock({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [videos, setVideos] = useState<VulnerabilityVideo[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const controller = new AbortController();
    fetchPublishedVulnerabilities({
      page: 1,
      limit: 6,
      filters: { k: ['فيديو'] },
      signal: controller.signal,
    })
      .then((res) => {
        setVideos(res.videos);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setVideos([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  const latestSix = useMemo(
    () => videos.filter((v) => v.p === true && !v.sh).slice(0, 6),
    [videos]
  );

  const handleOpenVideo = useCallback(
    (video: VulnerabilityVideo) => {
      onNavigate(`/vulnerabilities?v=${encodeURIComponent(video.id)}`);
    },
    [onNavigate]
  );

  return (
    <section
      aria-labelledby="home-vulnerabilities-heading"
      className="mx-auto max-w-7xl border-b border-[var(--divider)] px-4 py-16 sm:px-6 lg:px-8"
    >
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <h2
            id="home-vulnerabilities-heading"
            className="text-2xl font-extrabold text-[var(--ink)] sm:text-4xl"
          >
            الثغرات
          </h2>
          <p className="text-sm text-[var(--text-muted)] sm:text-base">
            مكتبة فيديوهات مشروحة للثغرات وحماية الأجهزة
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('/vulnerabilities')}
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-[var(--brand)] px-6 py-3 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] transition-colors hover:bg-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
        >
          <span>شوف القسم كله</span>
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-56 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
            />
          ))}
        </div>
      ) : latestSix.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
          <p className="text-base font-bold text-[var(--ink)]">
            مفيش فيديوهات منشورة حالياً
          </p>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            تصفح قسم الثغرات لمتابعة الفيديوهات التعليمية وحماية الأجهزة فور نشرها.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {latestSix.map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              isShort={false}
              highlightTokens={[]}
              revealed
              delayClass="delay-0"
              onOpen={(v) => handleOpenVideo(v)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export function VulnerabilitiesPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const prefersReducedMotion = usePrefersReducedMotion();

  const rawInitialSearchRef = useRef<string>(
    typeof window !== 'undefined' ? window.location.search : ''
  );

  const initialState = useMemo(
    () => parseStateFromSearch(rawInitialSearchRef.current, CANONICAL_ALLOWED_FILTERS),
    []
  );

  const [publishedVideos, setPublishedVideos] = useState<VulnerabilityVideo[]>([]);
  const [totalResults, setTotalResults] = useState<number>(0);
  const [libraryTotal, setLibraryTotal] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [serverFilterOptions, setServerFilterOptions] = useState<VulnerabilitiesFilterOptions>(
    EMPTY_FILTER_OPTIONS
  );
  const [videosLoading, setVideosLoading] = useState<boolean>(true);
  const [hasLoaded, setHasLoaded] = useState<boolean>(false);

  const [searchInput, setSearchInput] = useState<string>(initialState.q);
  const [debouncedSearch, setDebouncedSearch] = useState<string>(initialState.q);
  const [filters, setFilters] = useState<FilterState>(initialState.filters);
  const [sortBy, setSortBy] = useState<SortOption>(initialState.sort);
  const [page, setPage] = useState<number>(initialState.page);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(
    initialState.videoId
  );
  const [deepLinkedVideo, setDeepLinkedVideo] = useState<VulnerabilityVideo | null>(null);
  const [noticeOpen, setNoticeOpen] = useState<boolean>(false);

  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const pushedModalRef = useRef<boolean>(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const gridContainerRef = useRef<HTMLDivElement | null>(null);
  const heroVisualRef = useRef<HTMLDivElement | null>(null);
  const statsRef = useRef<HTMLDivElement | null>(null);

  const [headerVisible, setHeaderVisible] = useState<boolean>(prefersReducedMotion);
  const [gridVisible, setGridVisible] = useState<boolean>(prefersReducedMotion);
  const [statsCounted, setStatsCounted] = useState<boolean>(prefersReducedMotion);
  const [animatedTotal, setAnimatedTotal] = useState<number>(0);

  useEffect(() => {
    const controller = new AbortController();
    setVideosLoading(true);
    fetchPublishedVulnerabilities({
      page,
      limit: 24,
      q: debouncedSearch,
      filters,
      sort: sortBy,
      signal: controller.signal,
    })
      .then((res) => {
        setPublishedVideos(res.videos);
        setTotalResults(res.total);
        setTotalPages(res.totalPages);
        setLibraryTotal(res.libraryTotal);
        if (
          res.filters.c.length > 0 ||
          res.filters.b.length > 0 ||
          res.filters.k.length > 0 ||
          res.filters.t.length > 0 ||
          res.filters.l.length > 0
        ) {
          setServerFilterOptions(res.filters);
        }
        setHasLoaded(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setPublishedVideos([]);
          setTotalResults(0);
          setTotalPages(0);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setVideosLoading(false);
        }
      });
    return () => controller.abort();
  }, [page, debouncedSearch, filters, sortBy]);

  // Ensure deep-linked video (?v=...) resolves even if it sits on another page
  useEffect(() => {
    if (!activeVideoId) {
      setDeepLinkedVideo(null);
      return;
    }
    const inPage = publishedVideos.find(
      (v) =>
        v.id === activeVideoId ||
        (v.source === 'youtube' && v.sourceId === activeVideoId)
    );
    if (inPage) {
      setDeepLinkedVideo(inPage);
      return;
    }
    const controller = new AbortController();
    fetchPublishedVulnerabilities({ id: activeVideoId, signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          setDeepLinkedVideo(res.videos[0] || null);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setDeepLinkedVideo(null);
        }
      });
    return () => controller.abort();
  }, [activeVideoId, publishedVideos]);

  // 120ms search debounce
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch((prev) => {
        if (prev !== searchInput) {
          setPage(1);
        }
        return searchInput;
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Sync browser popstate (Back/Forward button closes player before leaving page)
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseStateFromSearch(
        window.location.search,
        CANONICAL_ALLOWED_FILTERS
      );
      setSearchInput(parsed.q);
      setDebouncedSearch(parsed.q);
      setFilters(parsed.filters);
      setSortBy(parsed.sort);
      setPage(parsed.page);
      setActiveVideoId(parsed.videoId);
      if (!parsed.videoId) {
        pushedModalRef.current = false;
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Sync non-modal state (search, filters, sort, page) into query string cleanly once loaded
  useEffect(() => {
    if (
      !hasLoaded ||
      typeof window === 'undefined' ||
      window.location.pathname !== '/vulnerabilities'
    ) {
      return;
    }
    const nextSearch = buildSearchString({
      q: debouncedSearch,
      filters,
      sort: sortBy,
      page,
      videoId: activeVideoId,
    });
    if (nextSearch !== window.location.search) {
      window.history.replaceState(
        window.history.state,
        '',
        `/vulnerabilities${nextSearch}`
      );
    }
  }, [hasLoaded, debouncedSearch, filters, sortBy, page, activeVideoId]);

  const queryTerms = useMemo(
    () => buildQueryTerms(debouncedSearch),
    [debouncedSearch]
  );

  const highlightTokens = useMemo(() => {
    const tokens: string[] = [];
    for (const term of queryTerms) {
      for (const tok of term.matchTokens) {
        if (!tokens.includes(tok)) tokens.push(tok);
      }
    }
    return tokens;
  }, [queryTerms]);

  const filterGroupsWithCounts = useMemo(() => {
    const sortOptions = (options: string[], preferredOrder?: string[]) => {
      const unique = Array.from(new Set(options.filter(Boolean)));
      unique.sort((a, b) => {
        if (preferredOrder) {
          const ia = preferredOrder.indexOf(a);
          const ib = preferredOrder.indexOf(b);
          if (ia !== -1 && ib !== -1) return ia - ib;
          if (ia !== -1) return -1;
          if (ib !== -1) return 1;
        }
        if (a === 'أخرى') return 1;
        if (b === 'أخرى') return -1;
        return a.localeCompare(b, 'ar');
      });
      return unique;
    };

    const specs: Array<{
      key: FilterGroupKey;
      label: string;
      preferredOrder?: string[];
    }> = [
      { key: 'c', label: 'النظام', preferredOrder: ['أندرويد', 'آيفون', 'متعدد'] },
      { key: 'b', label: 'الماركة' },
      { key: 'k', label: 'النوع', preferredOrder: ['فيديو', 'شورتس'] },
      {
        key: 't',
        label: 'التقنية',
        preferredOrder: [
          'تجاوز حماية جوجل',
          'أدوات فك القفل',
          'قفل الحساب',
          'قفل التنشيط',
          'أخرى',
        ],
      },
      { key: 'l', label: 'اللغة', preferredOrder: ['عربي', 'إنجليزي', 'أخرى'] },
    ];

    return specs.map((spec) => {
      const merged = sortOptions(
        [...serverFilterOptions[spec.key], ...filters[spec.key]],
        spec.preferredOrder
      );
      const visibleOptions = merged.map((opt) => ({
        value: opt,
        active: filters[spec.key].includes(opt),
      }));
      return {
        key: spec.key,
        label: spec.label,
        options: visibleOptions,
        hidden: visibleOptions.length <= 1,
      };
    });
  }, [serverFilterOptions, filters]);

  const regularVideos = useMemo(
    () =>
      publishedVideos.filter(
        (v) => getCanonicalKind(v) !== 'شورتس'
      ),
    [publishedVideos]
  );

  const shortVideos = useMemo(
    () =>
      publishedVideos.filter(
        (v) => getCanonicalKind(v) === 'شورتس'
      ),
    [publishedVideos]
  );

  // Ordered list matching visible sections on current page (regular first, then shorts)
  const orderedFilteredList = useMemo(
    () => [...regularVideos, ...shortVideos],
    [regularVideos, shortVideos]
  );

  const activeVideoIndex = useMemo(() => {
    if (!activeVideoId) return -1;
    return orderedFilteredList.findIndex(
      (v) =>
        v.id === activeVideoId ||
        (v.source === 'youtube' && v.sourceId === activeVideoId)
    );
  }, [activeVideoId, orderedFilteredList]);

  const activeVideo = useMemo(() => {
    if (!activeVideoId) return null;
    if (activeVideoIndex !== -1) return orderedFilteredList[activeVideoIndex];
    return (
      publishedVideos.find(
        (v) =>
          v.id === activeVideoId ||
          (v.source === 'youtube' && v.sourceId === activeVideoId)
      ) ||
      deepLinkedVideo ||
      null
    );
  }, [activeVideoId, activeVideoIndex, orderedFilteredList, publishedVideos, deepLinkedVideo]);

  const suggestedBrands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of publishedVideos) {
      const brand = getCanonicalBrand(v);
      if (brand === 'أخرى') continue;
      counts.set(brand, (counts.get(brand) ?? 0) + 1);
    }
    const top = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([name]) => name);
    if (top.length >= 2) return top;
    if (top.length === 1) {
      return [top[0], top[0] === 'سامسونج' ? 'أوبو' : 'سامسونج'];
    }
    return ['سامسونج', 'أوبو'];
  }, [publishedVideos]);

  const hasActiveSearchOrFilter =
    searchInput.trim().length > 0 ||
    filters.c.length > 0 ||
    filters.b.length > 0 ||
    filters.k.length > 0 ||
    filters.t.length > 0 ||
    filters.l.length > 0;

  // SEO & JSON-LD ItemList of VideoObject entries
  useEffect(() => {
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://soft-empire.com';
    const pageUrl = `${origin}/vulnerabilities`;
    const firstHeroThumb =
      publishedVideos.map(getSafeThumbnailUrl).find(Boolean) || undefined;
    const youtubeSeoVideos = publishedVideos.filter(
      (v) => v.source === 'youtube' && Boolean(v.sourceId)
    );

    const itemList = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'الثغرات – مكتبة فيديوهات الثغرات وحماية الأجهزة',
      url: pageUrl,
      numberOfItems: totalResults || publishedVideos.length,
      itemListElement: youtubeSeoVideos.map((v, idx) => {
        const videoObj: Record<string, unknown> = {
          '@type': 'VideoObject',
          name: v.t,
          description: v.t,
          thumbnailUrl: getSafeThumbnailUrl(v),
          uploadDate: v.d,
          embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(
            v.sourceId
          )}`,
        };
        if (v.s > 0) {
          videoObj.duration = formatIsoDuration(v.s);
        }
        return {
          '@type': 'ListItem',
          position: idx + 1,
          item: videoObj,
        };
      }),
    };

    const breadcrumbList = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'الرئيسية',
          item: `${origin}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'الثغرات',
          item: pageUrl,
        },
      ],
    };

    applySeoMetadata({
      title: 'الثغرات – مكتبة فيديوهات الثغرات وحماية الأجهزة | Soft Empire',
      description:
        'مكتبة فيديوهات تعليمية مشروحة لفهم ثغرات الهواتف الذكية وطرق حماية الأجهزة، مصنفة حسب النظام والماركة والبحث السريع.',
      path: '/vulnerabilities',
      image: firstHeroThumb,
      structuredData: [itemList, breadcrumbList],
    });
  }, [publishedVideos, totalResults]);

  // IntersectionObserver for header, cards, and library stat count-up
  useEffect(() => {
    if (prefersReducedMotion) {
      setHeaderVisible(true);
      setGridVisible(true);
      setStatsCounted(true);
      setAnimatedTotal(libraryTotal);
      return;
    }

    const observers: IntersectionObserver[] = [];

    if (headerRef.current) {
      const obs = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setHeaderVisible(true);
            obs.disconnect();
          }
        },
        { threshold: 0.05 }
      );
      obs.observe(headerRef.current);
      observers.push(obs);
    }

    if (gridContainerRef.current) {
      const obs = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setGridVisible(true);
            obs.disconnect();
          }
        },
        { threshold: 0.02 }
      );
      obs.observe(gridContainerRef.current);
      observers.push(obs);
    }

    if (statsRef.current && !statsCounted) {
      const obs = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setStatsCounted(true);
            obs.disconnect();
          }
        },
        { threshold: 0.1 }
      );
      obs.observe(statsRef.current);
      observers.push(obs);
    }

    return () => {
      for (const obs of observers) obs.disconnect();
    };
  }, [prefersReducedMotion, statsCounted, libraryTotal]);

  useEffect(() => {
    if (!statsCounted) return;
    const target = libraryTotal;
    if (prefersReducedMotion || target === 0) {
      setAnimatedTotal(target);
      return;
    }
    const duration = 600;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedTotal(Math.round(target * eased));
      if (progress < 1) {
        raf = window.requestAnimationFrame(tick);
      }
    };
    raf = window.requestAnimationFrame(tick);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [statsCounted, libraryTotal, prefersReducedMotion]);

  // Slow parallax drift on hero CSS gradient backdrop (transforms only, IntersectionObserver-gated)
  useEffect(() => {
    if (prefersReducedMotion || !heroVisualRef.current) return;
    const el = heroVisualRef.current;
    let inView = true;
    let rafId = 0;

    const updateParallax = () => {
      rafId = 0;
      if (!inView || !el) return;
      const rect = el.getBoundingClientRect();
      const offset = Math.max(-18, Math.min(18, (rect.top - 120) * -0.06));
      el.style.transform = `translate3d(0, ${offset.toFixed(2)}px, 0)`;
    };

    const onScroll = () => {
      if (!inView || rafId) return;
      rafId = window.requestAnimationFrame(updateParallax);
    };

    const obs = new IntersectionObserver((entries) => {
      inView = entries.some((e) => e.isIntersecting);
      if (inView) onScroll();
    });
    obs.observe(el);
    window.addEventListener('scroll', onScroll, { passive: true });
    updateParallax();

    return () => {
      obs.disconnect();
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
      el.style.transform = '';
    };
  }, [prefersReducedMotion]);

  const { user } = useAuth();

  const openModal = useCallback(
    (video: VulnerabilityVideo, triggerEl?: HTMLButtonElement) => {
      if (!requireAuth('videoPlayback', Boolean(user), onNavigate)) {
        return;
      }
      if (triggerEl) lastTriggerRef.current = triggerEl;
      setActiveVideoId(video.id);
      const nextSearch = buildSearchString({
        q: debouncedSearch,
        filters,
        sort: sortBy,
        page,
        videoId: video.id,
      });
      if (window.location.search !== nextSearch) {
        pushedModalRef.current = true;
        window.history.pushState(
          { modalVideoId: video.id },
          '',
          `/vulnerabilities${nextSearch}`
        );
      }
    },
    [debouncedSearch, filters, onNavigate, page, sortBy, user]
  );

  const closeModal = useCallback(() => {
    if (pushedModalRef.current) {
      pushedModalRef.current = false;
      window.history.back();
    } else {
      setActiveVideoId(null);
      const nextSearch = buildSearchString({
        q: debouncedSearch,
        filters,
        sort: sortBy,
        page,
        videoId: null,
      });
      window.history.replaceState(
        window.history.state,
        '',
        `/vulnerabilities${nextSearch}`
      );
    }

    const trigger = lastTriggerRef.current;
    if (trigger && typeof trigger.focus === 'function') {
      window.requestAnimationFrame(() => trigger.focus());
    }
  }, [debouncedSearch, filters, sortBy, page]);

  const navigateModalStep = useCallback(
    (delta: -1 | 1) => {
      if (orderedFilteredList.length <= 1 || activeVideoIndex === -1) return;
      const nextIndex =
        (activeVideoIndex + delta + orderedFilteredList.length) %
        orderedFilteredList.length;
      const nextVid = orderedFilteredList[nextIndex];
      if (!nextVid) return;
      setActiveVideoId(nextVid.id);
      const nextSearch = buildSearchString({
        q: debouncedSearch,
        filters,
        sort: sortBy,
        page,
        videoId: nextVid.id,
      });
      window.history.replaceState(
        window.history.state,
        '',
        `/vulnerabilities${nextSearch}`
      );
    },
    [activeVideoIndex, orderedFilteredList, debouncedSearch, filters, sortBy, page]
  );

  // Body scroll lock, Escape, Arrow navigation, and focus management when player modal is open
  useEffect(() => {
    if (!activeVideo) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal();
      } else if (e.key === 'ArrowRight') {
        navigateModalStep(-1);
      } else if (e.key === 'ArrowLeft') {
        navigateModalStep(1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeVideo, closeModal, navigateModalStep]);

  const toggleChip = (groupKey: FilterGroupKey, value: string) => {
    setPage(1);
    setFilters((prev) => {
      const current = prev[groupKey];
      const next = current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value];
      return { ...prev, [groupKey]: next };
    });
  };

  const clearAll = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setFilters(EMPTY_FILTERS);
    setSortBy('newest');
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-32 pt-6 sm:px-6 sm:pb-24 sm:pt-8 lg:px-8 space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="مسار التنقل" className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="cursor-pointer hover:text-[var(--ink)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] rounded"
        >
          الرئيسية
        </button>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-[var(--link-and-active)]">الثغرات</span>
      </nav>

      {/* Section Header */}
      <header
        ref={headerRef}
        className={`relative overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--brand-dark)] p-6 sm:p-8 text-[var(--on-dark)] transition-[transform,opacity] duration-500 ease-out motion-reduce:transform-none motion-reduce:transition-none ${
          headerVisible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
        }`}
      >
        <div ref={heroVisualRef} aria-hidden="true" className="hidden" />

        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-2">
            <h1 className="text-3xl font-extrabold tracking-tight text-[var(--on-dark)] sm:text-4xl">
              الثغرات
            </h1>
            <p className="text-sm leading-7 text-[var(--on-dark-muted)] sm:text-base">
              مكتبة فيديوهات مشروحة للثغرات وحماية الأجهزة — شاهد الشروحات الرسمية داخل الصفحة مباشرة مع البحث والفلترة الفورية.
            </p>
          </div>

          <div
            ref={statsRef}
            className="shrink-0 text-right sm:text-left"
          >
            <span className="block text-xs text-[var(--on-dark-muted)]">
              إجمالي المكتبة
            </span>
            <span className="font-mono text-2xl font-extrabold tabular-nums text-[var(--accent)]">
              {animatedTotal.toLocaleString('en-US')}
            </span>
            <span className="mr-1.5 text-xs font-semibold text-[var(--on-dark-muted)]">
              فيديو
            </span>
          </div>
        </div>
      </header>

      {/* Sticky Mobile Search Bar + Single Clear All Button */}
      <section className="sticky top-[68px] z-30 -mx-4 border-y border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 md:static md:mx-0 md:rounded-2xl md:border md:p-4 shadow-[var(--shadow)]">
        <div className="relative flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ابحث باسم الجهاز أو الماركة أو نوع الثغرة"
              aria-label="ابحث باسم الجهاز أو الماركة أو نوع الثغرة"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pr-10 pl-4 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
            />
          </div>

          {hasActiveSearchOrFilter && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] transition-colors hover:border-[var(--brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>مسح الكل</span>
            </button>
          )}
        </div>
      </section>

      {/* Filter Chip Groups (Dynamic from Data, Zero-Count Chips Hidden/Disabled) */}
      {filterGroupsWithCounts.some((g) => !g.hidden) && (
        <section
          aria-label="فلاتر البحث"
          className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          {filterGroupsWithCounts.map((group) => {
            if (group.hidden) return null;
            return (
              <div
                key={group.key}
                className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3"
              >
                <span className="shrink-0 text-xs font-bold text-[var(--text-muted)] sm:w-16">
                  {group.label}:
                </span>
                <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {group.options.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={opt.active}
                      onClick={() => toggleChip(group.key, opt.value)}
                      className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ${
                        opt.active
                          ? 'border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--link-and-active)]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <span>{opt.value}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Legal & Educational Notice (Collapsible on mobile, expanded on desktop) */}
      <section
        aria-label="تنبيه تعليمي وقانوني"
        className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 text-xs leading-6 text-[var(--text-muted)] sm:text-sm"
      >
        <button
          type="button"
          onClick={() => setNoticeOpen((prev) => !prev)}
          aria-expanded={noticeOpen}
          className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 text-right font-semibold text-[var(--ink)] md:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] rounded-lg"
        >
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--link-and-active)]" />
            <span>إطار تعليمي وقانوني للمحتوى</span>
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
              noticeOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        <p
          className={`${
            noticeOpen ? 'mt-2 block' : 'hidden'
          } md:flex md:items-center md:gap-2.5 md:mt-0`}
        >
          <ShieldCheck className="hidden h-4 w-4 shrink-0 text-[var(--link-and-active)] md:inline" />
          <span>{LEGAL_NOTICE_TEXT}</span>
        </p>
      </section>

      {/* Results Count + Sort Select */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--divider)] pb-3">
        <p className="text-xs font-medium text-[var(--text-muted)] sm:text-sm tabular-nums">
          عدد النتائج:{' '}
          <span className="font-mono font-extrabold text-[var(--link-and-active)]">
            {totalResults.toLocaleString('en-US')}
          </span>{' '}
          <span className="text-xs text-[var(--text-muted)]">
            (إجمالي المكتبة: {libraryTotal.toLocaleString('en-US')})
          </span>
        </p>

        <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <span>الترتيب:</span>
          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as SortOption);
              setPage(1);
            }}
            aria-label="ترتيب الفيديوهات"
            className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
          >
            {SORT_LABELS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Main Content: Grids or Empty State */}
      <div ref={gridContainerRef} className="pb-16 sm:pb-10">
        {videosLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="h-56 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
              />
            ))}
          </div>
        ) : orderedFilteredList.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-5 sm:p-12">
            <div className="space-y-2">
              <p className="text-lg font-extrabold text-[var(--ink)] sm:text-xl">
                مفيش نتائج مطابقة
              </p>
              <p className="text-sm text-[var(--text-muted)]">
                {libraryTotal === 0
                  ? 'المكتبة بانتظار نشر الفيديوهات قريباً، ويمكنك تجربة البحث السريع أو مسح الفلتر.'
                  : 'جرّب تغيير كلمات البحث أو اختيار إحدى الماركات المقترحة بالأسفل.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {suggestedBrands.map((brand) => (
                <button
                  key={brand}
                  type="button"
                  onClick={() => {
                    setSearchInput(brand);
                    setDebouncedSearch(brand);
                    setPage(1);
                  }}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-xs font-bold text-[var(--link-and-active)] transition-colors hover:border-[var(--brand)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                >
                  {brand}
                </button>
              ))}

              <button
                type="button"
                onClick={clearAll}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] transition-colors hover:bg-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>يمسح الفلتر</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-10">
            {regularVideos.length > 0 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {regularVideos.map((video, idx) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    isShort={false}
                    highlightTokens={highlightTokens}
                    revealed={gridVisible}
                    delayClass={
                      STAGGER_DELAY_CLASSES[idx % STAGGER_DELAY_CLASSES.length]
                    }
                    onOpen={openModal}
                  />
                ))}
              </div>
            )}

            {shortVideos.length > 0 && (
              <section aria-label="شورتس" className="space-y-4">
                <div className="flex items-center justify-between border-t border-[var(--divider)] pt-6">
                  <h2 className="text-lg font-extrabold text-[var(--ink)] sm:text-xl">
                    شورتس
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {shortVideos.map((video, idx) => (
                    <VideoCard
                      key={video.id}
                      video={video}
                      isShort
                      highlightTokens={highlightTokens}
                      revealed={gridVisible}
                      delayClass={
                        STAGGER_DELAY_CLASSES[idx % STAGGER_DELAY_CLASSES.length]
                      }
                      onOpen={openModal}
                    />
                  ))}
                </div>
              </section>
            )}

            {totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                >
                  <ChevronRight className="h-4 w-4" />
                  <span>السابق</span>
                </button>

                <span className="px-3 font-mono text-xs font-bold tabular-nums text-[var(--link-and-active)]">
                  {page} / {totalPages}
                </span>

                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                >
                  <span>التالي</span>
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Player Modal (Only ONE iframe mounted while open, destroyed on close) */}
      {activeVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.t}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-0 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full flex-col justify-between bg-[var(--surface)] sm:h-auto sm:max-h-[92vh] sm:max-w-4xl sm:overflow-hidden sm:rounded-2xl sm:border sm:border-[var(--border)] shadow-[var(--shadow)]"
          >
            {/* Modal Top Bar */}
            <div className="flex items-center justify-between gap-3 border-b border-[var(--divider)] px-4 py-3 sm:px-5">
              <h2
                dir="auto"
                className="line-clamp-2 flex-1 text-right text-sm font-bold text-[var(--ink)] sm:text-base"
              >
                {activeVideo.t}
              </h2>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={closeModal}
                aria-label="إغلاق مشغل الفيديو"
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink)] transition-colors hover:border-[var(--brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Multi-Source Lazy Video Player (mounts only when modal is open) + Comments */}
            <div className="flex-1 space-y-4 overflow-y-auto bg-[var(--bg)] p-2 sm:p-4">
              <div className="w-full">
                <VideoSourcePlayer
                  source={activeVideo.source}
                  sourceId={activeVideo.sourceId}
                  sourceUrl={activeVideo.sourceUrl}
                  youtubeId={
                    activeVideo.source === 'youtube' ? activeVideo.sourceId : null
                  }
                  thumbnailUrl={getSafeThumbnailUrl(activeVideo)}
                  title={activeVideo.t}
                  isShort={getCanonicalKind(activeVideo) === 'شورتس'}
                />
              </div>

              <VideoCommentsSection
                compact
                videoSource={activeVideo.source || 'youtube'}
                videoId={activeVideo.sourceId || activeVideo.id}
                onNavigate={onNavigate}
              />
            </div>

            {/* Modal Bottom Controls: Previous/Next + Fallback Platform Link */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--divider)] px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={orderedFilteredList.length <= 1 || activeVideoIndex === -1}
                  onClick={() => navigateModalStep(-1)}
                  aria-label="الفيديو السابق"
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] transition-colors hover:border-[var(--brand)] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                >
                  <ChevronRight className="h-4 w-4" />
                  <span>السابق</span>
                </button>
                <button
                  type="button"
                  disabled={orderedFilteredList.length <= 1 || activeVideoIndex === -1}
                  onClick={() => navigateModalStep(1)}
                  aria-label="الفيديو التالي"
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] transition-colors hover:border-[var(--brand)] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                >
                  <span>التالي</span>
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>

              {getSafeExternalVideoUrl(activeVideo) && (
                <a
                  href={getSafeExternalVideoUrl(activeVideo)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--link-and-active)] transition-colors hover:text-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                >
                  <span>{getVideoOpenLabel(activeVideo.source)}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default VulnerabilitiesPage;
