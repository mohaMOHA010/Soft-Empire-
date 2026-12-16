import {
  type AuthD1Env,
  type D1PreparedStatement,
  authenticateD1Session,
  buildAuditStatement,
  getClientIp,
  getUserAgent,
  jsonResp,
  requirePermission,
  verifySameOrigin,
} from './authD1';

export interface VulnerabilityVideoRow {
  id: string;
  title: string;
  duration_seconds: number | null;
  published_on: string | null;
  thumbnail_url: string | null;
  is_short: number | null;
  category: string | null;
  brand: string | null;
  kind: string | null;
  lang: string | null;
  tags: string | null;
  is_published: number | null;
  sort_order?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface VulnerabilityVideoDto {
  id: string;
  title: string;
  durationSeconds: number;
  publishedOn: string;
  thumbnailUrl: string;
  isShort: boolean;
  category: string;
  brand: string;
  kind: string;
  lang: string;
  tags: string[];
  isPublished: boolean;
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const DUPLICATE_LINK_ERROR = 'الرابط ده متسجل بالفعل';
const INVALID_YOUTUBE_ERROR = 'رابط يوتيوب أو معرف الفيديو غير صالح.';

const ARABIC_CHAR_MAP: Record<string, string> = {
  أ: 'ا',
  إ: 'ا',
  آ: 'ا',
  ة: 'ه',
  ى: 'ي',
};

function normalizeSearchText(input: string): string {
  let out = '';
  for (const ch of input) {
    if (ARABIC_CHAR_MAP[ch]) {
      out += ARABIC_CHAR_MAP[ch];
    } else if (/[\u064B-\u065F\u0670\u0640]/.test(ch)) {
      continue;
    } else {
      out += ch.toLowerCase();
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

const QUERY_ALIASES: Record<string, string[]> = {
  سامسونج: ['samsung'],
  هواوي: ['huawei'],
  هواوى: ['huawei'],
  اوبو: ['oppo'],
  فيفو: ['vivo'],
  شاومي: ['xiaomi'],
  ريلمي: ['realme'],
  انفينكس: ['infinix'],
  سوني: ['sony'],
  ايفون: ['apple', 'ios'],
  ابل: ['apple', 'ios'],
  شورتس: ['short'],
  شورت: ['short'],
  تجاوز: ['frp'],
  فتح: ['frp', 'unlock'],
  ازاله: ['frp'],
  فرمته: ['frp'],
  فرمطه: ['frp'],
  فورمات: ['frp'],
  'قفل الحساب': ['account_lock'],
  'قفل التنشيط': ['activation_lock'],
  ايكلاود: ['activation_lock'],
};

const CATEGORY_FILTER_MAP: Record<string, string> = {
  android: 'android',
  اندرويد: 'android',
  أندرويد: 'android',
  ios: 'ios',
  iphone: 'ios',
  ايفون: 'ios',
  آيفون: 'ios',
  multi: 'multi',
  متعدد: 'multi',
};

const BRAND_FILTER_MAP: Record<string, string> = {
  samsung: 'samsung',
  سامسونج: 'samsung',
  oppo: 'oppo',
  اوبو: 'oppo',
  أوبو: 'oppo',
  huawei: 'huawei',
  هواوي: 'huawei',
  هواوى: 'huawei',
  vivo: 'vivo',
  فيفو: 'vivo',
  xiaomi: 'xiaomi',
  شاومي: 'xiaomi',
  realme: 'realme',
  ريلمي: 'realme',
  sony: 'sony',
  سوني: 'sony',
  infinix: 'infinix',
  انفينكس: 'infinix',
  إنفينكس: 'infinix',
  apple: 'apple',
  ابل: 'apple',
  أبل: 'apple',
  generic: 'generic',
  other: 'generic',
  اخري: 'generic',
  أخرى: 'generic',
};

const TECHNIQUE_FILTER_MAP: Record<string, string> = {
  frp_bypass: 'frp_bypass',
  'تجاوز حماية جوجل': 'frp_bypass',
  unlock_tool: 'unlock_tool',
  'أدوات فك القفل': 'unlock_tool',
  'ادوات فك القفل': 'unlock_tool',
  account_lock: 'account_lock',
  'قفل الحساب': 'account_lock',
  activation_lock: 'activation_lock',
  'قفل التنشيط': 'activation_lock',
};

const LANG_FILTER_MAP: Record<string, string> = {
  ar: 'ar',
  arabic: 'ar',
  عربي: 'ar',
  en: 'en',
  english: 'en',
  انجليزي: 'en',
  إنجليزي: 'en',
  other: 'other',
  es: 'other',
  اخري: 'other',
  أخرى: 'other',
};

const CANONICAL_PLATFORM_LABELS: Record<string, string> = {
  android: 'أندرويد',
  اندرويد: 'أندرويد',
  ios: 'آيفون',
  iphone: 'آيفون',
  apple: 'آيفون',
  ايفون: 'آيفون',
  multi: 'متعدد',
  متعدد: 'متعدد',
};

const CANONICAL_BRAND_LABELS: Record<string, string> = {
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

const CANONICAL_TECHNIQUE_LABELS: Record<string, string> = {
  frp_bypass: 'تجاوز حماية جوجل',
  unlock_tool: 'أدوات فك القفل',
  account_lock: 'قفل الحساب',
  activation_lock: 'قفل التنشيط',
};

const CANONICAL_LANG_LABELS: Record<string, string> = {
  ar: 'عربي',
  arabic: 'عربي',
  عربي: 'عربي',
  en: 'إنجليزي',
  english: 'إنجليزي',
  انجليزي: 'إنجليزي',
};

function sqlNorm(col: string): string {
  return `REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(COALESCE(${col}, '')), 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ة', 'ه'), 'ى', 'ي')`;
}

function buildSearchTermGroups(query: string): string[][] {
  const norm = normalizeSearchText(query);
  if (!norm) return [];
  const words = norm.split(' ').filter(Boolean);
  const groups: string[][] = [];
  for (let i = 0; i < words.length; i += 1) {
    if (i + 1 < words.length) {
      const twoWord = `${words[i]} ${words[i + 1]}`;
      if (QUERY_ALIASES[twoWord]) {
        groups.push([twoWord, ...QUERY_ALIASES[twoWord]]);
        i += 1;
        continue;
      }
    }
    const w = words[i];
    const aliases = QUERY_ALIASES[w] || [];
    const tokens = [w];
    for (const a of aliases) {
      if (!tokens.includes(a)) tokens.push(a);
    }
    groups.push(tokens);
  }
  return groups;
}

export function buildDefaultThumbnailUrl(id: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(id)}/maxresdefault.jpg`;
}

export function extractYouTubeInfo(rawInput: unknown): {
  id: string | null;
  detectedShort: boolean;
} {
  if (typeof rawInput !== 'string') {
    return { id: null, detectedShort: false };
  }
  const input = rawInput.trim();
  if (!input) {
    return { id: null, detectedShort: false };
  }

  if (YOUTUBE_ID_RE.test(input) && !input.includes('/') && !input.includes('.')) {
    return { id: input, detectedShort: false };
  }

  let parsedUrl: URL | null = null;
  try {
    parsedUrl = new URL(input);
  } catch {
    if (/^(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(input)) {
      try {
        parsedUrl = new URL(`https://${input}`);
      } catch {
        parsedUrl = null;
      }
    }
  }

  if (!parsedUrl) {
    return { id: null, detectedShort: false };
  }

  const host = parsedUrl.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  const pathname = parsedUrl.pathname;

  if (host === 'youtu.be') {
    const seg = pathname.split('/').filter(Boolean)[0] || '';
    return YOUTUBE_ID_RE.test(seg)
      ? { id: seg, detectedShort: false }
      : { id: null, detectedShort: false };
  }

  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const vParam = parsedUrl.searchParams.get('v')?.trim() || '';
    if (vParam && YOUTUBE_ID_RE.test(vParam)) {
      return { id: vParam, detectedShort: false };
    }

    const parts = pathname.split('/').filter(Boolean);
    if (parts.length >= 2) {
      const prefix = parts[0].toLowerCase();
      const candidate = parts[1];
      if (
        (prefix === 'shorts' || prefix === 'embed' || prefix === 'live' || prefix === 'v') &&
        YOUTUBE_ID_RE.test(candidate)
      ) {
        return {
          id: candidate,
          detectedShort: prefix === 'shorts',
        };
      }
    }
  }

  return { id: null, detectedShort: false };
}

export function parseTagsColumn(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => String(item || '').trim())
      .filter(Boolean);
  }
  if (typeof raw !== 'string') return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .map((item) => String(item || '').trim())
          .filter(Boolean);
      }
    } catch {
      // fall back to comma split
    }
  }

  return trimmed
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function serializeTagsInput(raw: unknown): string {
  const arr = parseTagsColumn(raw);
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const tag of arr) {
    const key = tag.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(tag);
    }
  }
  return JSON.stringify(unique);
}

export function mapVulnerabilityRowToDto(
  row: VulnerabilityVideoRow
): VulnerabilityVideoDto {
  const thumb = (row.thumbnail_url || '').trim();
  const durationSeconds = Math.max(0, Math.floor(Number(row.duration_seconds || 0) || 0));
  return {
    id: row.id,
    title: row.title,
    durationSeconds,
    publishedOn: (row.published_on || '').trim(),
    thumbnailUrl: thumb || buildDefaultThumbnailUrl(row.id),
    isShort: Boolean(Number(row.is_short)),
    category: (row.category || 'multi').trim(),
    brand: (row.brand || 'generic').trim(),
    kind: (row.kind || 'frp_bypass').trim(),
    lang: (row.lang || 'ar').trim(),
    tags: parseTagsColumn(row.tags),
    isPublished: Boolean(Number(row.is_published)),
  };
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function normalizeDateString(raw: unknown, fallbackToday = true): string {
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return raw.trim();
  }
  return fallbackToday ? new Date().toISOString().slice(0, 10) : '';
}

function normalizeDuration(raw: unknown): number {
  if (raw === undefined || raw === null || raw === '') return 0;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

function buildCanonicalYouTubeUrl(rawInput: unknown, id: string, isShort = false): string {
  if (typeof rawInput === 'string') {
    const trimmed = rawInput.trim();
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    if (/^(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(trimmed)) {
      return `https://${trimmed}`;
    }
  }
  return isShort
    ? `https://www.youtube.com/shorts/${encodeURIComponent(id)}`
    : `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
}

export async function resolveYouTubeTitle(
  rawUrl: unknown,
  id: string,
  isShort = false
): Promise<string> {
  const targetUrl = buildCanonicalYouTubeUrl(rawUrl, id, isShort);
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(targetUrl)}&format=json`;
  try {
    const res = await fetch(oembedUrl, {
      method: 'GET',
      signal: AbortSignal.timeout(3000),
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as { title?: unknown };
      if (typeof data?.title === 'string' && data.title.trim()) {
        return data.title.trim();
      }
      console.warn('[youtube-oembed] empty title in 2xx response, saving fallback empty title:', { id });
      return '';
    }
    console.warn('[youtube-oembed] non-2xx response, saving fallback empty title:', {
      id,
      status: res.status,
    });
  } catch (err) {
    console.warn('[youtube-oembed] lookup failed or timed out, saving fallback empty title:', {
      id,
      reason: err instanceof Error ? err.message : String(err),
    });
  }
  return '';
}

function parsePaginationParams(
  url: URL,
  defaultLimit: number
): { page: number; limit: number; offset: number } {
  const pageRaw = Number(url.searchParams.get('page') || 1);
  const limitRaw = Number(url.searchParams.get('limit') || defaultLimit);
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
  const limit =
    Number.isFinite(limitRaw) && limitRaw >= 1
      ? Math.min(100, Math.floor(limitRaw))
      : defaultLimit;
  return { page, limit, offset: (page - 1) * limit };
}

function parseCommaValues(
  raw: string | null,
  mapTable: Record<string, string>
): string[] {
  if (!raw) return [];
  const out: string[] = [];
  for (const part of raw.split(',')) {
    const norm = normalizeSearchText(part);
    if (!norm) continue;
    const mapped = mapTable[norm] || mapTable[part.trim().toLowerCase()] || part.trim().toLowerCase();
    if (mapped && !out.includes(mapped)) {
      out.push(mapped);
    }
  }
  return out;
}

export async function handleVulnerabilitiesApi(
  request: Request,
  env?: AuthD1Env
): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  const isPublicList = path === '/api/vulnerabilities' || path === '/api/vulnerabilities/';
  const isAdminListOrCreate =
    path === '/api/admin/vulnerabilities' || path === '/api/admin/vulnerabilities/';
  const adminItemMatch = path.match(/^\/api\/admin\/vulnerabilities\/([^/]+)\/?$/);

  if (!isPublicList && !isAdminListOrCreate && !adminItemMatch) {
    return null;
  }

  try {
  // Public read endpoint: GET /api/vulnerabilities (paginated + filtered server-side)
  if (isPublicList && method === 'GET') {
    const { page, limit, offset } = parsePaginationParams(url, 24);
    if (!env?.DB) {
      return jsonResp({
        videos: [],
        total: 0,
        page,
        limit,
        totalPages: 0,
        libraryTotal: 0,
        filters: { c: [], b: [], k: [], t: [], l: [] },
      });
    }

    const db = env.DB;
    const singleId = (url.searchParams.get('id') || url.searchParams.get('v') || '').trim();
    if (singleId) {
      const row = await db
        .prepare(
          `SELECT id, title, duration_seconds, published_on, thumbnail_url, is_short, category, brand, kind, lang, tags, is_published
           FROM vulnerability_videos
           WHERE id = ? AND is_published = 1
           LIMIT 1`
        )
        .bind(singleId)
        .first<VulnerabilityVideoRow>();
      const videos = row ? [mapVulnerabilityRowToDto(row)] : [];
      return jsonResp({
        videos,
        total: videos.length,
        page: 1,
        limit: 1,
        totalPages: videos.length ? 1 : 0,
      });
    }

    const whereParts: string[] = ['is_published = 1'];
    const bindings: unknown[] = [];

    const cValues = parseCommaValues(
      url.searchParams.get('c') || url.searchParams.get('category'),
      CATEGORY_FILTER_MAP
    );
    if (cValues.length > 0) {
      const clauses: string[] = [];
      for (const val of cValues) {
        if (val === 'ios') {
          clauses.push("LOWER(COALESCE(category, '')) IN ('ios', 'iphone', 'apple', 'آيفون', 'ايفون')");
        } else if (val === 'android') {
          clauses.push("LOWER(COALESCE(category, '')) IN ('android', 'أندرويد', 'اندرويد')");
        } else {
          clauses.push("LOWER(COALESCE(category, 'multi')) NOT IN ('android', 'أندرويد', 'اندرويد', 'ios', 'iphone', 'apple', 'آيفون', 'ايفون')");
        }
      }
      whereParts.push(`(${clauses.join(' OR ')})`);
    }

    const bValues = parseCommaValues(
      url.searchParams.get('b') || url.searchParams.get('brand'),
      BRAND_FILTER_MAP
    );
    if (bValues.length > 0) {
      const knownBrands = ['samsung', 'oppo', 'huawei', 'vivo', 'xiaomi', 'realme', 'sony', 'infinix', 'apple'];
      const clauses: string[] = [];
      for (const val of bValues) {
        if (val === 'generic') {
          const placeholders = knownBrands.map(() => '?').join(', ');
          clauses.push(`LOWER(COALESCE(brand, 'generic')) NOT IN (${placeholders})`);
          bindings.push(...knownBrands);
        } else {
          clauses.push(`LOWER(COALESCE(brand, '')) = ?`);
          bindings.push(val);
        }
      }
      whereParts.push(`(${clauses.join(' OR ')})`);
    }

    const kRaw = (url.searchParams.get('k') || url.searchParams.get('kind') || '').trim();
    if (kRaw) {
      const kTokens = kRaw
        .split(',')
        .map((s) => normalizeSearchText(s))
        .filter(Boolean);
      const wantsShort = kTokens.some((s) => s === 'شورتس' || s === 'short' || s === 'shorts' || s === 'شورت');
      const wantsRegular = kTokens.some((s) => s === 'فيديو' || s === 'video' || s === 'regular');
      if (wantsShort && !wantsRegular) {
        whereParts.push('COALESCE(is_short, 0) = 1');
      } else if (wantsRegular && !wantsShort) {
        whereParts.push('COALESCE(is_short, 0) = 0');
      }
    }

    const tValues = parseCommaValues(
      url.searchParams.get('t') || url.searchParams.get('technique'),
      TECHNIQUE_FILTER_MAP
    );
    if (tValues.length > 0) {
      const knownTechs = ['frp_bypass', 'unlock_tool', 'account_lock', 'activation_lock'];
      const clauses: string[] = [];
      for (const val of tValues) {
        if (knownTechs.includes(val)) {
          clauses.push(`LOWER(COALESCE(kind, '')) = ?`);
          bindings.push(val);
        } else {
          const placeholders = knownTechs.map(() => '?').join(', ');
          clauses.push(`LOWER(COALESCE(kind, '')) NOT IN (${placeholders})`);
          bindings.push(...knownTechs);
        }
      }
      whereParts.push(`(${clauses.join(' OR ')})`);
    }

    const lValues = parseCommaValues(
      url.searchParams.get('l') || url.searchParams.get('lang'),
      LANG_FILTER_MAP
    );
    if (lValues.length > 0) {
      const clauses: string[] = [];
      for (const val of lValues) {
        if (val === 'ar') {
          clauses.push("LOWER(COALESCE(lang, 'ar')) IN ('ar', 'arabic', 'عربي')");
        } else if (val === 'en') {
          clauses.push("LOWER(COALESCE(lang, '')) IN ('en', 'english', 'إنجليزي', 'انجليزي')");
        } else {
          clauses.push("LOWER(COALESCE(lang, '')) NOT IN ('ar', 'arabic', 'عربي', 'en', 'english', 'إنجليزي', 'انجليزي')");
        }
      }
      whereParts.push(`(${clauses.join(' OR ')})`);
    }

    const qRaw = (url.searchParams.get('q') || '').trim();
    const termGroups = buildSearchTermGroups(qRaw);
    for (const tokens of termGroups) {
      const tokenClauses: string[] = [];
      for (const tok of tokens) {
        const like = `%${tok}%`;
        tokenClauses.push(
          `(${sqlNorm('title')} LIKE ? OR ${sqlNorm('tags')} LIKE ? OR LOWER(COALESCE(brand, '')) LIKE ? OR LOWER(COALESCE(kind, '')) LIKE ? OR LOWER(COALESCE(category, '')) LIKE ? OR (CASE WHEN COALESCE(is_short, 0) = 1 THEN 'short' ELSE 'video' END) LIKE ?)`
        );
        bindings.push(like, like, like, like, like, like);
      }
      whereParts.push(`(${tokenClauses.join(' OR ')})`);
    }

    const sort = (url.searchParams.get('sort') || 'newest').trim();
    const orderSql =
      sort === 'oldest'
        ? 'published_on ASC, sort_order DESC'
        : sort === 'longest'
          ? 'COALESCE(duration_seconds, 0) DESC, published_on DESC, sort_order ASC'
          : sort === 'shortest'
            ? 'COALESCE(duration_seconds, 0) ASC, published_on DESC, sort_order ASC'
            : sort === 'alpha'
              ? 'title ASC, published_on DESC'
              : 'published_on DESC, sort_order ASC';

    const whereSql = whereParts.join(' AND ');

    const [countRow, listRes, facetRes] = await Promise.all([
      db
        .prepare(`SELECT COUNT(*) AS cnt FROM vulnerability_videos WHERE ${whereSql}`)
        .bind(...bindings)
        .first<{ cnt: number }>(),
      db
        .prepare(
          `SELECT id, title, duration_seconds, published_on, thumbnail_url, is_short, category, brand, kind, lang, tags, is_published
           FROM vulnerability_videos
           WHERE ${whereSql}
           ORDER BY ${orderSql}
           LIMIT ? OFFSET ?`
        )
        .bind(...bindings, limit, offset)
        .all<VulnerabilityVideoRow>(),
      db
        .prepare(
          `SELECT category, brand, is_short, kind, lang, COUNT(*) AS cnt
           FROM vulnerability_videos
           WHERE is_published = 1
           GROUP BY category, brand, is_short, kind, lang`
        )
        .all<{
          category: string | null;
          brand: string | null;
          is_short: number | null;
          kind: string | null;
          lang: string | null;
          cnt: number;
        }>(),
    ]);

    const total = Number(countRow?.cnt || 0);
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    let libraryTotal = 0;
    const cSet = new Set<string>();
    const bSet = new Set<string>();
    const kSet = new Set<string>();
    const tSet = new Set<string>();
    const lSet = new Set<string>();

    for (const row of facetRes.results || []) {
      libraryTotal += Number(row.cnt || 0);
      const cLabel = CANONICAL_PLATFORM_LABELS[normalizeSearchText(row.category || '')] || 'متعدد';
      const bLabel = CANONICAL_BRAND_LABELS[normalizeSearchText(row.brand || '')] || 'أخرى';
      const kLabel = Number(row.is_short) ? 'شورتس' : 'فيديو';
      const tLabel = CANONICAL_TECHNIQUE_LABELS[normalizeSearchText(row.kind || '')] || 'أخرى';
      const lLabel = CANONICAL_LANG_LABELS[normalizeSearchText(row.lang || '')] || 'أخرى';
      cSet.add(cLabel);
      bSet.add(bLabel);
      kSet.add(kLabel);
      tSet.add(tLabel);
      lSet.add(lLabel);
    }

    return jsonResp({
      videos: (listRes.results || []).map(mapVulnerabilityRowToDto),
      total,
      page,
      limit,
      totalPages,
      libraryTotal,
      filters: {
        c: Array.from(cSet),
        b: Array.from(bSet),
        k: Array.from(kSet),
        t: Array.from(tSet),
        l: Array.from(lSet),
      },
    });
  }

  if (isPublicList) {
    return jsonResp({ error: 'Method not allowed' }, 405);
  }

  // All /api/admin/vulnerabilities* mutations require same-origin
  if (method !== 'GET' && method !== 'HEAD') {
    if (!verifySameOrigin(request, env)) {
      return jsonResp({ error: 'طلب غير مصرح به: مصدر الطلب غير مطابق للموقع' }, 403);
    }
  }

  // Auth + videos.manage permission required for all /api/admin/vulnerabilities*
  const authSession = await authenticateD1Session(request, env);
  if (!authSession) {
    if (!env?.DB) {
      return jsonResp({ error: 'قاعدة البيانات مش مربوطة', dbConfigured: false }, 503);
    }
    return jsonResp({ error: 'يجب تسجيل الدخول للمتابعة' }, 401);
  }

  const actor = authSession.user;
  const requiredPerm = method === 'DELETE' ? 'vulnerabilities.delete' : 'videos.manage';
  const permCheck = await requirePermission(env, actor, requiredPerm);
  if (permCheck.ok === false) {
    return permCheck.response;
  }

  const db = env!.DB!;

  // GET /api/admin/vulnerabilities?page=1&limit=12&q=...
  if (isAdminListOrCreate && method === 'GET') {
    const { page, limit, offset } = parsePaginationParams(url, 12);
    const qRaw = (url.searchParams.get('q') || '').trim();
    const whereParts: string[] = [];
    const bindings: unknown[] = [];

    if (qRaw) {
      const termGroups = buildSearchTermGroups(qRaw);
      for (const tokens of termGroups) {
        const tokenClauses: string[] = [];
        for (const tok of tokens) {
          const like = `%${tok}%`;
          tokenClauses.push(
            `(LOWER(id) LIKE ? OR ${sqlNorm('title')} LIKE ? OR ${sqlNorm('tags')} LIKE ? OR LOWER(COALESCE(brand, '')) LIKE ? OR LOWER(COALESCE(category, '')) LIKE ?)`
          );
          bindings.push(like, like, like, like, like);
        }
        whereParts.push(`(${tokenClauses.join(' OR ')})`);
      }
    }

    const whereClause = whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';
    const [countRow, res] = await Promise.all([
      db
        .prepare(`SELECT COUNT(*) AS cnt FROM vulnerability_videos ${whereClause}`)
        .bind(...bindings)
        .first<{ cnt: number }>(),
      db
        .prepare(
          `SELECT id, title, duration_seconds, published_on, thumbnail_url, is_short, category, brand, kind, lang, tags, is_published, sort_order, created_at, updated_at
           FROM vulnerability_videos
           ${whereClause}
           ORDER BY published_on DESC, sort_order ASC, created_at DESC
           LIMIT ? OFFSET ?`
        )
        .bind(...bindings, limit, offset)
        .all<VulnerabilityVideoRow>(),
    ]);

    const total = Number(countRow?.cnt || 0);
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return jsonResp({
      videos: (res.results || []).map(mapVulnerabilityRowToDto),
      total,
      page,
      limit,
      totalPages,
    });
  }

  // POST /api/admin/vulnerabilities
  if (isAdminListOrCreate && method === 'POST') {
    const body = await readJsonBody(request);
    const urlInfo = extractYouTubeInfo(body.youtubeUrl ?? body.id);
    const id = urlInfo.id;
    if (!id) {
      return jsonResp({ error: INVALID_YOUTUBE_ERROR }, 400);
    }

    const existing = await db
      .prepare('SELECT id FROM vulnerability_videos WHERE id = ? LIMIT 1')
      .bind(id)
      .first<{ id: string }>();

    if (existing) {
      return jsonResp({ error: DUPLICATE_LINK_ERROR }, 409);
    }

    const isShort =
      typeof body.isShort === 'boolean'
        ? body.isShort
          ? 1
          : 0
        : urlInfo.detectedShort
          ? 1
          : 0;

    const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
    const title = rawTitle || (await resolveYouTubeTitle(body.youtubeUrl, id, Boolean(isShort)));

    const durationSeconds = normalizeDuration(body.durationSeconds);
    const publishedOn = normalizeDateString(body.publishedOn, true);
    const rawThumb = typeof body.thumbnailUrl === 'string' ? body.thumbnailUrl.trim() : '';
    const thumbnailUrl = rawThumb || buildDefaultThumbnailUrl(id);
    const category =
      typeof body.category === 'string' && body.category.trim()
        ? body.category.trim().slice(0, 64)
        : 'android';
    const brand =
      typeof body.brand === 'string' && body.brand.trim()
        ? body.brand.trim().slice(0, 64)
        : 'generic';
    const kind =
      typeof body.kind === 'string' && body.kind.trim()
        ? body.kind.trim().slice(0, 64)
        : 'frp_bypass';
    const lang =
      typeof body.lang === 'string' && body.lang.trim()
        ? body.lang.trim().slice(0, 32)
        : 'ar';
    const tagsJson = body.tags !== undefined ? serializeTagsInput(body.tags) : '[]';
    const isPublished =
      body.isPublished === undefined || body.isPublished === null
        ? 1
        : body.isPublished
          ? 1
          : 0;
    const sortOrder =
      typeof body.sortOrder === 'number' && Number.isFinite(body.sortOrder)
        ? Math.floor(body.sortOrder)
        : 0;

    const nowIso = new Date().toISOString();
    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);

    const stmts: D1PreparedStatement[] = [
      db
        .prepare(
          `INSERT INTO vulnerability_videos
            (id, title, duration_seconds, published_on, thumbnail_url, is_short, category, brand, kind, lang, tags, is_published, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          id,
          title,
          durationSeconds,
          publishedOn,
          thumbnailUrl,
          isShort,
          category,
          brand,
          kind,
          lang,
          tagsJson,
          isPublished,
          sortOrder,
          nowIso,
          nowIso
        ),
      buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: 'video.create',
        targetType: 'vulnerability_video',
        targetId: id,
        details: { title, brand, category, isPublished: Boolean(isPublished) },
        ip,
        userAgent,
        createdAt: nowIso,
      }),
    ];

    await db.batch(stmts);

    const created = await db
      .prepare(
        `SELECT id, title, duration_seconds, published_on, thumbnail_url, is_short, category, brand, kind, lang, tags, is_published
         FROM vulnerability_videos WHERE id = ? LIMIT 1`
      )
      .bind(id)
      .first<VulnerabilityVideoRow>();

    return jsonResp(
      {
        ok: true,
        video: created
          ? mapVulnerabilityRowToDto(created)
          : mapVulnerabilityRowToDto({
              id,
              title,
              duration_seconds: durationSeconds,
              published_on: publishedOn,
              thumbnail_url: thumbnailUrl,
              is_short: isShort,
              category,
              brand,
              kind,
              lang,
              tags: tagsJson,
              is_published: isPublished,
            }),
      },
      201
    );
  }

  // PATCH /api/admin/vulnerabilities/:id
  if (adminItemMatch && method === 'PATCH') {
    const videoId = decodeURIComponent(adminItemMatch[1]).trim();
    if (!videoId) {
      return jsonResp({ error: 'معرف الفيديو مطلوب.' }, 400);
    }

    const existing = await db
      .prepare(
        `SELECT id, title, duration_seconds, published_on, thumbnail_url, is_short, category, brand, kind, lang, tags, is_published, sort_order
         FROM vulnerability_videos WHERE id = ? LIMIT 1`
      )
      .bind(videoId)
      .first<VulnerabilityVideoRow>();

    if (!existing) {
      return jsonResp({ error: 'الفيديو غير موجود.' }, 404);
    }

    const body = await readJsonBody(request);
    let nextId = videoId;
    let urlDetectedShort = false;

    if (body.youtubeUrl !== undefined) {
      const urlInfo = extractYouTubeInfo(body.youtubeUrl);
      if (!urlInfo.id) {
        return jsonResp({ error: INVALID_YOUTUBE_ERROR }, 400);
      }
      urlDetectedShort = urlInfo.detectedShort;
      if (urlInfo.id !== videoId) {
        const collision = await db
          .prepare('SELECT id FROM vulnerability_videos WHERE id = ? LIMIT 1')
          .bind(urlInfo.id)
          .first<{ id: string }>();
        if (collision) {
          return jsonResp({ error: DUPLICATE_LINK_ERROR }, 409);
        }
        nextId = urlInfo.id;
      }
    }

    const isShort =
      typeof body.isShort === 'boolean'
        ? body.isShort
          ? 1
          : 0
        : body.youtubeUrl !== undefined
          ? urlDetectedShort
            ? 1
            : Number(existing.is_short || 0)
              ? 1
              : 0
          : Number(existing.is_short || 0)
            ? 1
            : 0;

    let title: string;
    if (body.title !== undefined) {
      const trimmedTitle = String(body.title || '').trim();
      title = trimmedTitle || (await resolveYouTubeTitle(body.youtubeUrl, nextId, Boolean(isShort)));
    } else {
      title = existing.title;
    }

    const durationSeconds =
      body.durationSeconds !== undefined
        ? normalizeDuration(body.durationSeconds)
        : Math.max(0, Math.floor(Number(existing.duration_seconds || 0) || 0));

    const publishedOn =
      body.publishedOn !== undefined
        ? normalizeDateString(body.publishedOn, true)
        : existing.published_on || normalizeDateString('', true);

    const existingThumb = (existing.thumbnail_url || '').trim();
    const isOldAutoThumb = existingThumb === buildDefaultThumbnailUrl(videoId);
    const thumbnailUrl =
      body.thumbnailUrl !== undefined
        ? String(body.thumbnailUrl || '').trim() || buildDefaultThumbnailUrl(nextId)
        : nextId !== videoId && (!existingThumb || isOldAutoThumb)
          ? buildDefaultThumbnailUrl(nextId)
          : existingThumb || buildDefaultThumbnailUrl(nextId);

    const category =
      body.category !== undefined
        ? String(body.category || '').trim().slice(0, 64) || 'android'
        : existing.category || 'android';

    const brand =
      body.brand !== undefined
        ? String(body.brand || '').trim().slice(0, 64) || 'generic'
        : existing.brand || 'generic';

    const kind =
      body.kind !== undefined
        ? String(body.kind || '').trim().slice(0, 64) || 'frp_bypass'
        : existing.kind || 'frp_bypass';

    const lang =
      body.lang !== undefined
        ? String(body.lang || '').trim().slice(0, 32) || 'ar'
        : existing.lang || 'ar';

    const tagsJson =
      body.tags !== undefined
        ? serializeTagsInput(body.tags)
        : existing.tags || '[]';

    const isPublished =
      body.isPublished !== undefined
        ? body.isPublished === null
          ? 1
          : body.isPublished
            ? 1
            : 0
        : Number(existing.is_published || 0)
          ? 1
          : 0;

    const nowIso = new Date().toISOString();
    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);

    await db.batch([
      db
        .prepare(
          `UPDATE vulnerability_videos
           SET id = ?,
               title = ?,
               duration_seconds = ?,
               published_on = ?,
               thumbnail_url = ?,
               is_short = ?,
               category = ?,
               brand = ?,
               kind = ?,
               lang = ?,
               tags = ?,
               is_published = ?,
               updated_at = ?
           WHERE id = ?`
        )
        .bind(
          nextId,
          title,
          durationSeconds,
          publishedOn,
          thumbnailUrl,
          isShort,
          category,
          brand,
          kind,
          lang,
          tagsJson,
          isPublished,
          nowIso,
          videoId
        ),
      buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: 'video.update',
        targetType: 'vulnerability_video',
        targetId: nextId,
        details: { title, isPublished: Boolean(isPublished) },
        ip,
        userAgent,
        createdAt: nowIso,
      }),
    ]);

    const updated = await db
      .prepare(
        `SELECT id, title, duration_seconds, published_on, thumbnail_url, is_short, category, brand, kind, lang, tags, is_published
         FROM vulnerability_videos WHERE id = ? LIMIT 1`
      )
      .bind(nextId)
      .first<VulnerabilityVideoRow>();

    return jsonResp({
      ok: true,
      previousId: videoId,
      video: updated ? mapVulnerabilityRowToDto(updated) : null,
    });
  }

  // DELETE /api/admin/vulnerabilities/:id
  if (adminItemMatch && method === 'DELETE') {
    const deletePermCheck = await requirePermission(env, actor, 'vulnerabilities.delete');
    if (deletePermCheck.ok === false) {
      return deletePermCheck.response;
    }

    const videoId = decodeURIComponent(adminItemMatch[1]).trim();
    if (!videoId) {
      return jsonResp({ error: 'معرف الفيديو مطلوب.' }, 400);
    }

    const existing = await db
      .prepare('SELECT id, title FROM vulnerability_videos WHERE id = ? LIMIT 1')
      .bind(videoId)
      .first<{ id: string; title: string }>();

    if (!existing) {
      return jsonResp({ error: 'الفيديو غير موجود.' }, 404);
    }

    const nowIso = new Date().toISOString();
    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);

    await db.batch([
      db.prepare('DELETE FROM vulnerability_videos WHERE id = ?').bind(videoId),
      buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: 'video.delete',
        targetType: 'vulnerability_video',
        targetId: videoId,
        details: { title: existing.title },
        ip,
        userAgent,
        createdAt: nowIso,
      }),
    ]);

    return jsonResp({ ok: true, id: videoId });
  }

  return jsonResp({ error: 'Method not allowed' }, 405);
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : String(err);
    console.error('[vulnerabilities] D1/handler error:', err);
    return jsonResp(
      {
        error: 'حدث خطأ أثناء معالجة طلب مكتبة الثغرات',
        detail,
      },
      500
    );
  }
}
