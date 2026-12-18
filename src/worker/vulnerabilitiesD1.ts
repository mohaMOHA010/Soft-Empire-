import {
  type AuthD1Env,
  type D1Database,
  type D1PreparedStatement,
  authenticateD1Session,
  buildAuditStatement,
  getClientIp,
  getUserAgent,
  jsonResp,
  requirePermission,
  verifySameOrigin,
} from './authD1';
import { gateCheck } from './accessGate';
import {
  type VideoSource,
  UNSUPPORTED_VIDEO_URL_ERROR,
  isSafeHttpUrl,
} from '../lib/youtube';
import {
  fetchPlatformMetadata,
  fetchYouTubeOEmbedTitle,
  resolveVideoSourceOnServer,
} from './videoMetadataD1';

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
  source?: string | null;
  source_id?: string | null;
  source_url?: string | null;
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
  source: VideoSource;
  sourceId: string;
  sourceUrl: string;
  youtubeId: string | null;
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const DUPLICATE_LINK_ERROR = 'الرابط ده متسجل بالفعل';

const VULN_SCHEMA_READY = new WeakSet<NonNullable<AuthD1Env['DB']>>();
const VULN_SCHEMA_INFLIGHT = new WeakMap<
  NonNullable<AuthD1Env['DB']>,
  Promise<void>
>();

async function ensureVulnerabilitySchema(
  db: NonNullable<AuthD1Env['DB']>
): Promise<void> {
  if (VULN_SCHEMA_READY.has(db)) return;
  const inflight = VULN_SCHEMA_INFLIGHT.get(db);
  if (inflight) {
    await inflight;
    return;
  }

  const task = (async () => {
    try {
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS vulnerability_videos (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL DEFAULT '',
            duration_seconds INTEGER NOT NULL DEFAULT 0,
            published_on TEXT NOT NULL DEFAULT '',
            thumbnail_url TEXT NOT NULL DEFAULT '',
            is_short INTEGER NOT NULL DEFAULT 0,
            category TEXT NOT NULL DEFAULT 'android',
            brand TEXT NOT NULL DEFAULT 'generic',
            kind TEXT NOT NULL DEFAULT 'frp_bypass',
            lang TEXT NOT NULL DEFAULT 'ar',
            tags TEXT NOT NULL DEFAULT '[]',
            is_published INTEGER NOT NULL DEFAULT 1,
            source TEXT NOT NULL DEFAULT 'youtube',
            source_id TEXT NOT NULL DEFAULT '',
            source_url TEXT NOT NULL DEFAULT '',
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
            updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
          )`
        )
        .run();

      const pragmaRes = await db
        .prepare('PRAGMA table_info(vulnerability_videos)')
        .all<{ name: string }>()
        .catch(() => ({ results: [] as Array<{ name: string }> }));
      const cols = new Set(
        (pragmaRes.results || []).map((c) => String(c.name || '').toLowerCase())
      );

      if (cols.size > 0) {
        let addedSource = false;
        let addedSourceId = false;
        let addedSourceUrl = false;
        if (!cols.has('source')) {
          await db
            .prepare(
              "ALTER TABLE vulnerability_videos ADD COLUMN source TEXT NOT NULL DEFAULT 'youtube'"
            )
            .run();
          addedSource = true;
        }
        if (!cols.has('source_id')) {
          await db
            .prepare(
              "ALTER TABLE vulnerability_videos ADD COLUMN source_id TEXT NOT NULL DEFAULT ''"
            )
            .run();
          addedSourceId = true;
        }
        if (!cols.has('source_url')) {
          await db
            .prepare(
              "ALTER TABLE vulnerability_videos ADD COLUMN source_url TEXT NOT NULL DEFAULT ''"
            )
            .run();
          addedSourceUrl = true;
        }

        if (addedSource) {
          await db
            .prepare(
              "UPDATE vulnerability_videos SET source = 'youtube' WHERE source IS NULL OR TRIM(source) = ''"
            )
            .run()
            .catch(() => undefined);
        }
        if (addedSourceId) {
          await db
            .prepare(
              "UPDATE vulnerability_videos SET source_id = COALESCE(NULLIF(TRIM(source_id), ''), id) WHERE TRIM(COALESCE(source_id, '')) = ''"
            )
            .run()
            .catch(() => undefined);
        }
        if (addedSourceUrl) {
          await db
            .prepare(
              `UPDATE vulnerability_videos
               SET source_url = CASE
                 WHEN COALESCE(is_short, 0) = 1 THEN 'https://www.youtube.com/shorts/' || id
                 ELSE 'https://www.youtube.com/watch?v=' || id
               END
               WHERE TRIM(COALESCE(source_url, '')) = ''`
            )
            .run()
            .catch(() => undefined);
        }
      }

      await db
        .prepare(
          'CREATE INDEX IF NOT EXISTS idx_vulnerability_videos_source ON vulnerability_videos(source, source_id)'
        )
        .run()
        .catch(() => undefined);

      VULN_SCHEMA_READY.add(db);
    } finally {
      VULN_SCHEMA_INFLIGHT.delete(db);
    }
  })();

  VULN_SCHEMA_INFLIGHT.set(db, task);
  await task;
}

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

function normalizeRowSource(raw: unknown): VideoSource {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (s === 'tiktok' || s === 'facebook' || s === 'youtube') {
    return s;
  }
  return 'youtube';
}

export function mapVulnerabilityRowToDto(
  row: VulnerabilityVideoRow
): VulnerabilityVideoDto {
  const source = normalizeRowSource(row.source);
  const isShort = source === 'youtube' ? Boolean(Number(row.is_short)) : false;
  const rawSourceId = (row.source_id || '').trim();
  const sourceId = rawSourceId || (source === 'youtube' ? row.id : '');
  const rawSourceUrl = (row.source_url || '').trim();
  const sourceUrl =
    rawSourceUrl ||
    (source === 'youtube' && sourceId
      ? isShort
        ? `https://www.youtube.com/shorts/${encodeURIComponent(sourceId)}`
        : `https://www.youtube.com/watch?v=${encodeURIComponent(sourceId)}`
      : '');
  const thumb = (row.thumbnail_url || '').trim();
  const durationSeconds = Math.max(
    0,
    Math.floor(Number(row.duration_seconds || 0) || 0)
  );
  const youtubeId =
    source === 'youtube' && YOUTUBE_ID_RE.test(sourceId) ? sourceId : null;

  return {
    id: row.id,
    title: row.title,
    durationSeconds,
    publishedOn: (row.published_on || '').trim(),
    thumbnailUrl:
      thumb || (youtubeId ? buildDefaultThumbnailUrl(youtubeId) : ''),
    isShort,
    category: (row.category || 'multi').trim(),
    brand: (row.brand || 'generic').trim(),
    kind: (row.kind || 'frp_bypass').trim(),
    lang: (row.lang || 'ar').trim(),
    tags: parseTagsColumn(row.tags),
    isPublished: Boolean(Number(row.is_published)),
    source,
    sourceId,
    sourceUrl,
    youtubeId,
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
  return fetchYouTubeOEmbedTitle(
    buildCanonicalYouTubeUrl(rawUrl, id, isShort),
    id,
    isShort
  );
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

export type CreateVulnerabilityResult =
  | { ok: true; video: VulnerabilityVideoDto }
  | { ok: false; status: number; error: string };

export async function createVulnerabilityVideoRecord(
  db: NonNullable<AuthD1Env['DB']>,
  request: Request,
  actor: { id: string | number; email: string },
  body: Record<string, unknown>
): Promise<CreateVulnerabilityResult> {
  await ensureVulnerabilitySchema(db);

  const explicitUrl = body.videoUrl ?? body.sourceUrl ?? body.youtubeUrl;
  const rawFallbackId = typeof body.id === 'string' ? body.id.trim() : '';
  const inputForResolve =
    explicitUrl !== undefined && explicitUrl !== null && String(explicitUrl).trim()
      ? explicitUrl
      : YOUTUBE_ID_RE.test(rawFallbackId)
        ? `https://www.youtube.com/watch?v=${rawFallbackId}`
        : rawFallbackId;

  const resolved = await resolveVideoSourceOnServer(inputForResolve, false);
  if (!resolved.valid || !resolved.source) {
    return {
      ok: false,
      status: 400,
      error: resolved.error || UNSUPPORTED_VIDEO_URL_ERROR,
    };
  }

  const existing = await db
    .prepare(
      `SELECT id FROM vulnerability_videos
       WHERE id = ?
          OR (source = ? AND TRIM(COALESCE(source_id, '')) != '' AND source_id = ?)
          OR (TRIM(COALESCE(source_url, '')) != '' AND source_url = ?)
       LIMIT 1`
    )
    .bind(
      resolved.source === 'youtube' ? resolved.sourceId : '__never__',
      resolved.source,
      resolved.sourceId,
      resolved.sourceUrl
    )
    .first<{ id: string }>();

  if (existing) {
    return { ok: false, status: 409, error: DUPLICATE_LINK_ERROR };
  }

  const id = crypto.randomUUID();
  const isShort =
    resolved.source === 'youtube'
      ? typeof body.isShort === 'boolean'
        ? body.isShort
          ? 1
          : 0
        : resolved.isShort
          ? 1
          : 0
      : 0;

  const canonicalSourceUrl =
    resolved.source === 'youtube' && resolved.sourceId
      ? isShort
        ? `https://www.youtube.com/shorts/${encodeURIComponent(resolved.sourceId)}`
        : `https://www.youtube.com/watch?v=${encodeURIComponent(resolved.sourceId)}`
      : resolved.sourceUrl;

  const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
  const rawThumb =
    typeof body.thumbnailUrl === 'string' ? body.thumbnailUrl.trim() : '';
  if (rawThumb && !isSafeHttpUrl(rawThumb)) {
    return { ok: false, status: 400, error: 'رابط الصورة المصغرة غير صالح.' };
  }

  const shouldFetchMeta =
    !rawTitle || (resolved.source === 'tiktok' && !rawThumb);
  const meta = shouldFetchMeta
    ? await fetchPlatformMetadata(
        resolved.source,
        canonicalSourceUrl,
        resolved.youtubeId,
        Boolean(isShort)
      )
    : { title: '', thumbnailUrl: '' };

  let title = rawTitle || meta.title;
  if (!title) {
    if (resolved.source === 'tiktok') {
      title = 'فيديو تيك توك';
    } else if (resolved.source === 'facebook') {
      title = 'فيديو فيسبوك';
    }
  }

  const thumbnailUrl =
    rawThumb ||
    (resolved.source === 'youtube'
      ? resolved.thumbnailUrl
      : resolved.source === 'tiktok'
        ? meta.thumbnailUrl
        : '');

  const durationSeconds = normalizeDuration(body.durationSeconds);
  const publishedOn = normalizeDateString(body.publishedOn, true);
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
          (id, title, duration_seconds, published_on, thumbnail_url, is_short, category, brand, kind, lang, tags, is_published, source, source_id, source_url, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
        resolved.source,
        resolved.sourceId,
        canonicalSourceUrl,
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
      details: {
        title,
        source: resolved.source,
        sourceId: resolved.sourceId,
        brand,
        category,
        isPublished: Boolean(isPublished),
      },
      ip,
      userAgent,
      createdAt: nowIso,
    }),
  ];

  await db.batch(stmts);

  const created = await db
    .prepare(
      `SELECT id, title, duration_seconds, published_on, thumbnail_url, is_short, category, brand, kind, lang, tags, is_published, source, source_id, source_url
       FROM vulnerability_videos WHERE id = ? LIMIT 1`
    )
    .bind(id)
    .first<VulnerabilityVideoRow>();

  return {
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
          source: resolved.source,
          source_id: resolved.sourceId,
          source_url: canonicalSourceUrl,
        }),
  };
}

export async function deleteVulnerabilityVideoRecord(
  db: D1Database,
  request: Request,
  actor: { id: string | number; email: string },
  videoId: string
): Promise<
  | { ok: true; id: string; title: string }
  | { ok: false; status: number; error: string }
> {
  const cleanId = videoId.trim();
  if (!cleanId) {
    return { ok: false, status: 400, error: 'معرف الفيديو مطلوب.' };
  }

  const existing = await db
    .prepare('SELECT id, title FROM vulnerability_videos WHERE id = ? LIMIT 1')
    .bind(cleanId)
    .first<{ id: string; title: string }>();

  if (!existing) {
    return { ok: false, status: 404, error: 'الفيديو غير موجود.' };
  }

  const nowIso = new Date().toISOString();
  const ip = getClientIp(request);
  const userAgent = getUserAgent(request);

  await db.batch([
    db.prepare('DELETE FROM vulnerability_videos WHERE id = ?').bind(cleanId),
    buildAuditStatement(db, {
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: 'video.delete',
      targetType: 'vulnerability_video',
      targetId: cleanId,
      details: { title: existing.title },
      ip,
      userAgent,
      createdAt: nowIso,
    }),
  ]);

  return { ok: true, id: cleanId, title: existing.title };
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
    if (env?.DB) {
      await ensureVulnerabilitySchema(env.DB);
    }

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
      const gated = await gateCheck('videoPlayback', request, env);
      if (gated) return gated;
      const row = await db
        .prepare(
          `SELECT id, title, duration_seconds, published_on, thumbnail_url, is_short, category, brand, kind, lang, tags, is_published, source, source_id, source_url
           FROM vulnerability_videos
           WHERE (id = ? OR (source = 'youtube' AND source_id = ?)) AND is_published = 1
           LIMIT 1`
        )
        .bind(singleId, singleId)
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
          `SELECT id, title, duration_seconds, published_on, thumbnail_url, is_short, category, brand, kind, lang, tags, is_published, source, source_id, source_url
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
            `(LOWER(id) LIKE ? OR LOWER(COALESCE(source_id, '')) LIKE ? OR LOWER(COALESCE(source, '')) LIKE ? OR ${sqlNorm('title')} LIKE ? OR ${sqlNorm('tags')} LIKE ? OR LOWER(COALESCE(brand, '')) LIKE ? OR LOWER(COALESCE(category, '')) LIKE ?)`
          );
          bindings.push(like, like, like, like, like, like, like);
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
          `SELECT id, title, duration_seconds, published_on, thumbnail_url, is_short, category, brand, kind, lang, tags, is_published, source, source_id, source_url, sort_order, created_at, updated_at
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
    const result = await createVulnerabilityVideoRecord(db, request, actor, body);
    if (result.ok === false) {
      return jsonResp({ error: result.error }, result.status);
    }
    return jsonResp({ ok: true, video: result.video }, 201);
  }

  // PATCH /api/admin/vulnerabilities/:id
  if (adminItemMatch && method === 'PATCH') {
    const videoId = decodeURIComponent(adminItemMatch[1]).trim();
    if (!videoId) {
      return jsonResp({ error: 'معرف الفيديو مطلوب.' }, 400);
    }

    const existing = await db
      .prepare(
        `SELECT id, title, duration_seconds, published_on, thumbnail_url, is_short, category, brand, kind, lang, tags, is_published, source, source_id, source_url, sort_order
         FROM vulnerability_videos WHERE id = ? LIMIT 1`
      )
      .bind(videoId)
      .first<VulnerabilityVideoRow>();

    if (!existing) {
      return jsonResp({ error: 'الفيديو غير موجود.' }, 404);
    }

    const body = await readJsonBody(request);
    const prevDto = mapVulnerabilityRowToDto(existing);
    const hasUrlUpdate =
      body.videoUrl !== undefined ||
      body.sourceUrl !== undefined ||
      body.youtubeUrl !== undefined;

    let nextSource: VideoSource = prevDto.source;
    let nextSourceId = prevDto.sourceId;
    let nextSourceUrl = prevDto.sourceUrl;
    let urlDetectedShort = prevDto.isShort;
    let resolvedDefaultThumb =
      prevDto.source === 'youtube' && prevDto.sourceId
        ? buildDefaultThumbnailUrl(prevDto.sourceId)
        : '';

    if (hasUrlUpdate) {
      const rawUrlInput = body.videoUrl ?? body.sourceUrl ?? body.youtubeUrl;
      const resolved = await resolveVideoSourceOnServer(rawUrlInput, false);
      if (!resolved.valid || !resolved.source) {
        return jsonResp(
          { error: resolved.error || UNSUPPORTED_VIDEO_URL_ERROR },
          400
        );
      }

      const collision = await db
        .prepare(
          `SELECT id FROM vulnerability_videos
           WHERE (
             (id = ? AND source = 'youtube')
             OR (source = ? AND TRIM(COALESCE(source_id, '')) != '' AND source_id = ?)
             OR (TRIM(COALESCE(source_url, '')) != '' AND source_url = ?)
           ) AND id != ?
           LIMIT 1`
        )
        .bind(
          resolved.source === 'youtube' ? resolved.sourceId : '__never__',
          resolved.source,
          resolved.sourceId,
          resolved.sourceUrl,
          videoId
        )
        .first<{ id: string }>();

      if (collision) {
        return jsonResp({ error: DUPLICATE_LINK_ERROR }, 409);
      }

      nextSource = resolved.source;
      nextSourceId = resolved.sourceId;
      nextSourceUrl = resolved.sourceUrl;
      urlDetectedShort = resolved.isShort;
      resolvedDefaultThumb = resolved.thumbnailUrl;
    }

    const isShort =
      nextSource === 'youtube'
        ? typeof body.isShort === 'boolean'
          ? body.isShort
            ? 1
            : 0
          : hasUrlUpdate
            ? urlDetectedShort
              ? 1
              : 0
            : Number(existing.is_short || 0)
              ? 1
              : 0
        : 0;

    if (nextSource === 'youtube' && nextSourceId) {
      nextSourceUrl = isShort
        ? `https://www.youtube.com/shorts/${encodeURIComponent(nextSourceId)}`
        : `https://www.youtube.com/watch?v=${encodeURIComponent(nextSourceId)}`;
    }

    const rawThumbInput =
      body.thumbnailUrl !== undefined ? String(body.thumbnailUrl || '').trim() : undefined;
    if (rawThumbInput && !isSafeHttpUrl(rawThumbInput)) {
      return jsonResp({ error: 'رابط الصورة المصغرة غير صالح.' }, 400);
    }

    const needsTitleLookup =
      body.title !== undefined && !String(body.title || '').trim();
    const needsTikTokMeta =
      nextSource === 'tiktok' &&
      (needsTitleLookup || (hasUrlUpdate && !rawThumbInput));

    const fetchedMeta =
      needsTitleLookup || needsTikTokMeta
        ? await fetchPlatformMetadata(
            nextSource,
            nextSourceUrl,
            nextSource === 'youtube' ? nextSourceId : null,
            Boolean(isShort)
          )
        : { title: '', thumbnailUrl: '' };

    let title: string;
    if (body.title !== undefined) {
      const trimmedTitle = String(body.title || '').trim();
      title =
        trimmedTitle ||
        fetchedMeta.title ||
        (nextSource === 'tiktok'
          ? 'فيديو تيك توك'
          : nextSource === 'facebook'
            ? 'فيديو فيسبوك'
            : '');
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
    const prevAutoYtThumb =
      prevDto.source === 'youtube' && prevDto.sourceId
        ? buildDefaultThumbnailUrl(prevDto.sourceId)
        : '';
    const isOldAutoThumb = Boolean(prevAutoYtThumb && existingThumb === prevAutoYtThumb);

    if (nextSource === 'tiktok' && fetchedMeta.thumbnailUrl) {
      resolvedDefaultThumb = fetchedMeta.thumbnailUrl;
    }

    let thumbnailUrl: string;
    if (rawThumbInput !== undefined) {
      thumbnailUrl = rawThumbInput || resolvedDefaultThumb;
    } else if (
      hasUrlUpdate &&
      (nextSource !== prevDto.source ||
        nextSourceId !== prevDto.sourceId ||
        !existingThumb ||
        isOldAutoThumb)
    ) {
      thumbnailUrl = resolvedDefaultThumb;
    } else {
      thumbnailUrl = existingThumb || resolvedDefaultThumb;
    }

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
           SET title = ?,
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
               source = ?,
               source_id = ?,
               source_url = ?,
               updated_at = ?
           WHERE id = ?`
        )
        .bind(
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
          nextSource,
          nextSourceId,
          nextSourceUrl,
          nowIso,
          videoId
        ),
      buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: 'video.update',
        targetType: 'vulnerability_video',
        targetId: videoId,
        details: {
          title,
          source: nextSource,
          sourceId: nextSourceId,
          isPublished: Boolean(isPublished),
        },
        ip,
        userAgent,
        createdAt: nowIso,
      }),
    ]);

    const updated = await db
      .prepare(
        `SELECT id, title, duration_seconds, published_on, thumbnail_url, is_short, category, brand, kind, lang, tags, is_published, source, source_id, source_url
         FROM vulnerability_videos WHERE id = ? LIMIT 1`
      )
      .bind(videoId)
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
    const delRes = await deleteVulnerabilityVideoRecord(db, request, actor, videoId);
    if (delRes.ok === false) {
      return jsonResp({ error: delRes.error }, delRes.status);
    }

    return jsonResp({ ok: true, id: delRes.id });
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
