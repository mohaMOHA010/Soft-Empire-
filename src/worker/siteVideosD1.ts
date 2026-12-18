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
import { gateCheck } from './accessGate';
import {
  type VideoSource,
  UNSUPPORTED_VIDEO_URL_ERROR,
  buildYouTubeThumbnailUrl,
  isSafeHttpUrl,
  parseVideoUrl,
} from '../lib/youtube';
import {
  fetchPlatformMetadata,
  resolveVideoSourceOnServer,
} from './videoMetadataD1';
import {
  ensureVideoTableSchema,
  resetVideoTableSchemaCache,
} from './videoSchemaD1';

export type SiteVideoStatus = 'draft' | 'published';

export interface SiteVideoRow {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  description: string | null;
  video_url: string | null;
  youtube_url?: string | null;
  youtube_id: string | null;
  source?: string | null;
  source_id?: string | null;
  source_url?: string | null;
  thumbnail_url: string | null;
  is_short: number | null;
  status: string | null;
  created_by: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface SiteVideoDto {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  videoUrl: string;
  youtubeId: string;
  source: VideoSource;
  sourceId: string;
  sourceUrl: string;
  thumbnailUrl: string;
  isShort: boolean;
  status: SiteVideoStatus;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

const ALLOWED_STATUSES = new Set<SiteVideoStatus>(['draft', 'published']);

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

function sqlNorm(col: string): string {
  return `REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(COALESCE(${col}, '')), 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ة', 'ه'), 'ى', 'ي')`;
}

function normalizeStatus(raw: unknown): SiteVideoStatus {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return ALLOWED_STATUSES.has(s as SiteVideoStatus)
    ? (s as SiteVideoStatus)
    : 'draft';
}

function normalizeSource(raw: unknown): VideoSource {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (s === 'tiktok' || s === 'facebook' || s === 'youtube') {
    return s;
  }
  return 'youtube';
}

function mapRowToDto(row: SiteVideoRow): SiteVideoDto {
  const rawVideoUrl = (row.source_url || row.video_url || row.youtube_url || '').trim();
  const parsedFromUrl = rawVideoUrl ? parseVideoUrl(rawVideoUrl) : null;

  let source = normalizeSource(row.source);
  if (!row.source && parsedFromUrl?.valid && parsedFromUrl.source) {
    source = parsedFromUrl.source;
  }

  const rawSourceId = (row.source_id || '').trim();
  const rawYoutubeId = (row.youtube_id || '').trim();
  const sourceId =
    rawSourceId ||
    (source === 'youtube' ? rawYoutubeId : '') ||
    (parsedFromUrl?.source === source ? parsedFromUrl.sourceId || '' : '');

  const youtubeId =
    source === 'youtube'
      ? rawYoutubeId ||
        sourceId ||
        (parsedFromUrl?.source === 'youtube' ? parsedFromUrl.youtubeId || '' : '')
      : '';

  const isShort =
    source === 'youtube'
      ? row.is_short !== null && row.is_short !== undefined
        ? Boolean(Number(row.is_short))
        : Boolean(parsedFromUrl?.isShort)
      : false;

  const rawThumb = (row.thumbnail_url || '').trim();
  const thumbnailUrl =
    rawThumb || (youtubeId ? buildYouTubeThumbnailUrl(youtubeId) : '');

  const canonicalVideoUrl =
    rawVideoUrl ||
    (source === 'youtube' && youtubeId
      ? isShort
        ? `https://www.youtube.com/shorts/${encodeURIComponent(youtubeId)}`
        : `https://www.youtube.com/watch?v=${encodeURIComponent(youtubeId)}`
      : '');

  return {
    id: row.id,
    title: row.title,
    slug: row.slug || row.id,
    summary: (row.summary || '').trim(),
    description: (row.description || '').trim(),
    videoUrl: canonicalVideoUrl,
    youtubeId,
    source,
    sourceId,
    sourceUrl: canonicalVideoUrl,
    thumbnailUrl,
    isShort,
    status: normalizeStatus(row.status),
    createdBy: row.created_by || null,
    createdAt: (row.created_at || '').trim(),
    updatedAt: (row.updated_at || '').trim(),
  };
}

function slugifyTitle(input: string, fallbackId: string): string {
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  if (cleaned) return cleaned;
  return `video-${fallbackId.slice(0, 8)}`;
}

async function ensureUniqueSlug(
  db: AuthD1Env['DB'],
  desiredSlug: string,
  excludeId?: string
): Promise<string> {
  if (!db) return desiredSlug;
  let candidate = desiredSlug;
  for (let i = 0; i < 20; i += 1) {
    const existing = excludeId
      ? await db
          .prepare('SELECT id FROM site_videos WHERE slug = ? AND id != ? LIMIT 1')
          .bind(candidate, excludeId)
          .first<{ id: string }>()
      : await db
          .prepare('SELECT id FROM site_videos WHERE slug = ? LIMIT 1')
          .bind(candidate)
          .first<{ id: string }>();
    if (!existing) {
      return candidate;
    }
    candidate = `${desiredSlug.slice(0, 68)}-${i + 2}`;
  }
  return `${desiredSlug.slice(0, 64)}-${crypto.randomUUID().slice(0, 6)}`;
}

async function findDuplicateSiteVideo(
  db: NonNullable<AuthD1Env['DB']>,
  videoMeta: {
    source: VideoSource;
    sourceId: string;
    sourceUrl: string;
    youtubeId: string | null;
  },
  excludeId?: string
): Promise<boolean> {
  const clauses: string[] = [];
  const bindings: unknown[] = [];

  if (videoMeta.sourceId) {
    clauses.push(
      "(source = ? AND TRIM(COALESCE(source_id, '')) != '' AND source_id = ?)"
    );
    bindings.push(videoMeta.source, videoMeta.sourceId);
  }
  if (videoMeta.sourceUrl) {
    clauses.push(
      "(TRIM(COALESCE(source_url, '')) != '' AND source_url = ?)",
      "(TRIM(COALESCE(video_url, '')) != '' AND video_url = ?)"
    );
    bindings.push(videoMeta.sourceUrl, videoMeta.sourceUrl);
  }
  if (videoMeta.source === 'youtube' && videoMeta.youtubeId) {
    const encoded = encodeURIComponent(videoMeta.youtubeId);
    clauses.push('youtube_id = ?', 'video_url IN (?, ?)');
    bindings.push(
      videoMeta.youtubeId,
      `https://www.youtube.com/watch?v=${encoded}`,
      `https://www.youtube.com/shorts/${encoded}`
    );
  }

  if (clauses.length === 0) return false;
  const sql = excludeId
    ? `SELECT id FROM site_videos WHERE (${clauses.join(' OR ')}) AND id != ? LIMIT 1`
    : `SELECT id FROM site_videos WHERE (${clauses.join(' OR ')}) LIMIT 1`;
  const row = await db
    .prepare(sql)
    .bind(...(excludeId ? [...bindings, excludeId] : bindings))
    .first<{ id: string }>();
  return Boolean(row);
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export async function handleSiteVideosApi(
  request: Request,
  env?: AuthD1Env
): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  const isRootCollection = path === '/api/site-videos' || path === '/api/site-videos/';
  const rootItemMatch = path.match(/^\/api\/site-videos\/([^/]+)\/?$/);
  const isAdminCollection =
    path === '/api/admin/site-videos' || path === '/api/admin/site-videos/';
  const adminItemMatch = path.match(/^\/api\/admin\/site-videos\/([^/]+)\/?$/);

  if (!isRootCollection && !rootItemMatch && !isAdminCollection && !adminItemMatch) {
    return null;
  }

  try {
    if (env?.DB) {
      await ensureVideoTableSchema(env.DB, 'site_videos');
    }

  // 1) Public GET /api/site-videos — Published only (with search, type filter, sort & pagination)
  if (isRootCollection && method === 'GET') {
    const pageRaw = Number(url.searchParams.get('page') || 1);
    const limitRaw = Number(url.searchParams.get('limit') || 12);
    const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
    const limit =
      Number.isFinite(limitRaw) && limitRaw >= 1
        ? Math.min(100, Math.floor(limitRaw))
        : 12;

    if (!env?.DB) {
      return jsonResp({
        items: [],
        total: 0,
        page,
        limit,
        totalPages: 0,
        filters: { types: [] },
      });
    }

    const db = env.DB;
    const qRaw = (url.searchParams.get('q') || '').trim();
    const typeFilter = (url.searchParams.get('type') || '').trim().toLowerCase();
    const sort = (url.searchParams.get('sort') || 'newest').trim();

    const whereParts: string[] = ["status = 'published'"];
    const bindings: unknown[] = [];

    if (typeFilter === 'short' || typeFilter === 'shorts') {
      whereParts.push('COALESCE(is_short, 0) = 1');
    } else if (typeFilter === 'video' || typeFilter === 'regular') {
      whereParts.push('COALESCE(is_short, 0) = 0');
    }

    if (qRaw) {
      const tokens = normalizeSearchText(qRaw).split(' ').filter(Boolean);
      for (const tok of tokens) {
        const like = `%${tok}%`;
        whereParts.push(
          `(${sqlNorm('title')} LIKE ? OR ${sqlNorm('summary')} LIKE ? OR ${sqlNorm('description')} LIKE ? OR LOWER(COALESCE(youtube_id, '')) LIKE ? OR LOWER(COALESCE(source_id, '')) LIKE ? OR LOWER(COALESCE(slug, '')) LIKE ?)`
        );
        bindings.push(like, like, like, like, like, like);
      }
    }

    const whereSql = whereParts.join(' AND ');
    const orderSql =
      sort === 'oldest'
        ? 'created_at ASC'
        : sort === 'alpha'
          ? 'title ASC, updated_at DESC'
          : 'updated_at DESC, created_at DESC';
    const offset = (page - 1) * limit;

    const [countRow, listRes, typeFacets] = await Promise.all([
      db
        .prepare(`SELECT COUNT(*) AS cnt FROM site_videos WHERE ${whereSql}`)
        .bind(...bindings)
        .first<{ cnt: number }>(),
      db
        .prepare(
          `SELECT id, title, slug, summary, '' AS description, video_url, youtube_url, youtube_id, source, source_id, source_url, thumbnail_url, is_short, status, created_by, created_at, updated_at
           FROM site_videos
           WHERE ${whereSql}
           ORDER BY ${orderSql}
           LIMIT ? OFFSET ?`
        )
        .bind(...bindings, limit, offset)
        .all<SiteVideoRow>(),
      db
        .prepare(
          `SELECT DISTINCT COALESCE(is_short, 0) AS is_short
           FROM site_videos
           WHERE status = 'published'`
        )
        .all<{ is_short: number }>(),
    ]);

    const total = Number(countRow?.cnt || 0);
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    const types = (typeFacets.results || []).map((r) =>
      Number(r.is_short) === 1 ? 'short' : 'video'
    );

    return jsonResp({
      items: (listRes.results || []).map(mapRowToDto),
      total,
      page,
      limit,
      totalPages,
      filters: {
        types: Array.from(new Set(types)),
      },
    });
  }

  // 2) Public GET /api/site-videos/:slugOrId — Published item detail
  if (rootItemMatch && method === 'GET') {
    const gated = await gateCheck('videoPlayback', request, env);
    if (gated) return gated;
    if (!env?.DB) {
      return jsonResp({ error: 'الفيديو غير موجود.' }, 404);
    }

    const slugOrId = decodeURIComponent(rootItemMatch[1]).trim();
    if (!slugOrId) {
      return jsonResp({ error: 'الفيديو غير موجود.' }, 404);
    }

    const row = await env.DB.prepare(
      `SELECT id, title, slug, summary, description, video_url, youtube_url, youtube_id, source, source_id, source_url, thumbnail_url, is_short, status, created_by, created_at, updated_at
       FROM site_videos
       WHERE (slug = ? OR id = ?) AND status = 'published'
       LIMIT 1`
    )
      .bind(slugOrId, slugOrId)
      .first<SiteVideoRow>();

    if (!row) {
      return jsonResp({ error: 'الفيديو غير موجود.' }, 404);
    }

    return jsonResp({ item: mapRowToDto(row) });
  }

  // 3) Protected routes below:
  //    - /api/admin/site-videos* (GET/POST/PUT/PATCH/DELETE)
  //    - /api/site-videos (POST)
  //    - /api/site-videos/:id (PATCH/PUT/DELETE)
  if (method !== 'GET' && method !== 'HEAD') {
    if (!verifySameOrigin(request, env)) {
      return jsonResp({ error: 'طلب غير مصرح به: مصدر الطلب غير مطابق للموقع' }, 403);
    }
  }

  const authSession = await authenticateD1Session(request, env);
  if (!authSession) {
    if (!env?.DB) {
      return jsonResp({ error: 'قاعدة البيانات مش مربوطة', dbConfigured: false }, 503);
    }
    return jsonResp({ error: 'يجب تسجيل الدخول للمتابعة' }, 401);
  }

  const actor = authSession.user;
  const requiredPerm = method === 'DELETE' ? 'site_videos.delete' : 'site_videos.manage';
  const permCheck = await requirePermission(env, actor, requiredPerm);
  if (permCheck.ok === false) {
    return permCheck.response;
  }

  const db = env!.DB!;

  // Admin GET /api/admin/site-videos?page=1&limit=12&q=...&status=...
  if (isAdminCollection && method === 'GET') {
    const statusFilter = (url.searchParams.get('status') || '').trim();
    const qRaw = (url.searchParams.get('q') || '').trim();

    const pageRaw = Number(url.searchParams.get('page') || 1);
    const limitRaw = Number(url.searchParams.get('limit') || 12);
    const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
    const limit =
      Number.isFinite(limitRaw) && limitRaw >= 1
        ? Math.min(100, Math.floor(limitRaw))
        : 12;
    const offset = (page - 1) * limit;

    const whereParts: string[] = [];
    const bindings: unknown[] = [];

    if (statusFilter === 'draft' || statusFilter === 'published') {
      whereParts.push('status = ?');
      bindings.push(statusFilter);
    }
    if (qRaw) {
      const tokens = normalizeSearchText(qRaw).split(' ').filter(Boolean);
      for (const tok of tokens) {
        const like = `%${tok}%`;
        whereParts.push(
          `(${sqlNorm('title')} LIKE ? OR ${sqlNorm('summary')} LIKE ? OR LOWER(COALESCE(youtube_id, '')) LIKE ? OR LOWER(COALESCE(source_id, '')) LIKE ? OR LOWER(COALESCE(slug, '')) LIKE ?)`
        );
        bindings.push(like, like, like, like, like);
      }
    }

    const whereClause = whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';

    const [countRow, listRes, typeFacets] = await Promise.all([
      db
        .prepare(`SELECT COUNT(*) AS cnt FROM site_videos ${whereClause}`)
        .bind(...bindings)
        .first<{ cnt: number }>(),
      db
        .prepare(
          `SELECT id, title, slug, summary, '' AS description, video_url, youtube_url, youtube_id, source, source_id, source_url, thumbnail_url, is_short, status, created_by, created_at, updated_at
           FROM site_videos
           ${whereClause}
           ORDER BY updated_at DESC, created_at DESC
           LIMIT ? OFFSET ?`
        )
        .bind(...bindings, limit, offset)
        .all<SiteVideoRow>(),
      db
        .prepare('SELECT DISTINCT COALESCE(is_short, 0) AS is_short FROM site_videos')
        .all<{ is_short: number }>(),
    ]);

    const total = Number(countRow?.cnt || 0);
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    const types = (typeFacets.results || []).map((r) =>
      Number(r.is_short) === 1 ? 'short' : 'video'
    );

    return jsonResp({
      items: (listRes.results || []).map(mapRowToDto),
      total,
      page,
      limit,
      totalPages,
      filters: {
        types: Array.from(new Set(types)),
      },
    });
  }

  // POST /api/site-videos OR POST /api/admin/site-videos
  if ((isRootCollection || isAdminCollection) && method === 'POST') {
    const body = await readJsonBody(request);
    const rawUrlInput = body.videoUrl ?? body.sourceUrl ?? body.youtubeUrl;
    const resolved = await resolveVideoSourceOnServer(rawUrlInput, false);

    if (!resolved.valid || !resolved.source) {
      return jsonResp(
        { error: resolved.error || UNSUPPORTED_VIDEO_URL_ERROR },
        400
      );
    }

    const isShort =
      resolved.source === 'youtube'
        ? typeof body.isShort === 'boolean'
          ? body.isShort
          : resolved.isShort
        : false;

    const canonicalSourceUrl =
      resolved.source === 'youtube' && resolved.youtubeId
        ? isShort
          ? `https://www.youtube.com/shorts/${encodeURIComponent(resolved.youtubeId)}`
          : `https://www.youtube.com/watch?v=${encodeURIComponent(resolved.youtubeId)}`
        : resolved.sourceUrl;

    const isDuplicate = await findDuplicateSiteVideo(db, {
      source: resolved.source,
      sourceId: resolved.sourceId,
      sourceUrl: canonicalSourceUrl,
      youtubeId: resolved.youtubeId,
    });
    if (isDuplicate) {
      return jsonResp({ error: 'الرابط ده متسجل بالفعل' }, 409);
    }

    const rawThumb =
      typeof body.thumbnailUrl === 'string' ? body.thumbnailUrl.trim() : '';
    if (rawThumb && !isSafeHttpUrl(rawThumb)) {
      return jsonResp({ error: 'رابط الصورة المصغرة غير صالح.' }, 400);
    }

    const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
    const shouldFetchMeta =
      !rawTitle || (resolved.source === 'tiktok' && !rawThumb);
    const meta = shouldFetchMeta
      ? await fetchPlatformMetadata(
          resolved.source,
          canonicalSourceUrl,
          resolved.youtubeId,
          isShort
        )
      : { title: '', thumbnailUrl: '' };

    let title = rawTitle || meta.title;
    if (!title) {
      if (resolved.source === 'youtube' && resolved.youtubeId) {
        title = `فيديو يوتيوب (${resolved.youtubeId})`;
      } else if (resolved.source === 'tiktok') {
        title = 'فيديو تيك توك';
      } else {
        title = 'فيديو فيسبوك';
      }
    }

    const id = crypto.randomUUID();
    const rawSlug = typeof body.slug === 'string' ? body.slug.trim() : '';
    const desiredSlug = slugifyTitle(rawSlug || title, id);
    const slug = await ensureUniqueSlug(db, desiredSlug);

    const summary =
      typeof body.summary === 'string' ? body.summary.trim().slice(0, 500) : '';
    const description =
      typeof body.description === 'string'
        ? body.description.trim().slice(0, 10000)
        : '';

    const thumbnailUrl =
      rawThumb ||
      (resolved.source === 'youtube'
        ? resolved.thumbnailUrl
        : resolved.source === 'tiktok'
          ? meta.thumbnailUrl
          : '');

    const status = normalizeStatus(body.status ?? 'published');
    const nowIso = new Date().toISOString();
    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);

    const youtubeIdForRow =
      resolved.source === 'youtube' && resolved.youtubeId ? resolved.youtubeId : '';
    const youtubeUrlForRow =
      resolved.source === 'youtube' ? canonicalSourceUrl : '';

    const stmts: D1PreparedStatement[] = [
      db
        .prepare(
          `INSERT INTO site_videos
            (id, title, slug, summary, description, video_url, youtube_url, youtube_id, source, source_id, source_url, thumbnail_url, is_short, status, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          id,
          title,
          slug,
          summary,
          description,
          canonicalSourceUrl,
          youtubeUrlForRow,
          youtubeIdForRow,
          resolved.source,
          resolved.sourceId,
          canonicalSourceUrl,
          thumbnailUrl,
          isShort ? 1 : 0,
          status,
          String(actor.id),
          nowIso,
          nowIso
        ),
      buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: 'site_video.create',
        targetType: 'site_video',
        targetId: id,
        details: {
          title,
          slug,
          source: resolved.source,
          sourceId: resolved.sourceId,
          youtubeId: youtubeIdForRow,
          isShort,
          status,
        },
        ip,
        userAgent,
        createdAt: nowIso,
      }),
    ];

    await db.batch(stmts);

    const created = await db
      .prepare(
        `SELECT id, title, slug, summary, description, video_url, youtube_url, youtube_id, source, source_id, source_url, thumbnail_url, is_short, status, created_by, created_at, updated_at
         FROM site_videos WHERE id = ? LIMIT 1`
      )
      .bind(id)
      .first<SiteVideoRow>();

    return jsonResp(
      {
        ok: true,
        item: created
          ? mapRowToDto(created)
          : mapRowToDto({
              id,
              title,
              slug,
              summary,
              description,
              video_url: canonicalSourceUrl,
              youtube_url: youtubeUrlForRow,
              youtube_id: youtubeIdForRow,
              source: resolved.source,
              source_id: resolved.sourceId,
              source_url: canonicalSourceUrl,
              thumbnail_url: thumbnailUrl,
              is_short: isShort ? 1 : 0,
              status,
              created_by: String(actor.id),
              created_at: nowIso,
              updated_at: nowIso,
            }),
      },
      201
    );
  }

  // Single item operations: GET (admin) / PATCH / PUT / DELETE
  const itemMatch = adminItemMatch || rootItemMatch;
  if (itemMatch) {
    const videoId = decodeURIComponent(itemMatch[1]).trim();
    if (!videoId) {
      return jsonResp({ error: 'الفيديو غير موجود.' }, 404);
    }

    const existing = await db
      .prepare(
        `SELECT id, title, slug, summary, description, video_url, youtube_url, youtube_id, source, source_id, source_url, thumbnail_url, is_short, status, created_by, created_at, updated_at
         FROM site_videos WHERE id = ? LIMIT 1`
      )
      .bind(videoId)
      .first<SiteVideoRow>();

    if (!existing) {
      return jsonResp({ error: 'الفيديو غير موجود.' }, 404);
    }

    if (adminItemMatch && method === 'GET') {
      return jsonResp({ item: mapRowToDto(existing) });
    }

    if (method === 'PATCH' || method === 'PUT') {
      const body = await readJsonBody(request);
      const prevDto = mapRowToDto(existing);
      const hasVideoInput =
        body.videoUrl !== undefined ||
        body.sourceUrl !== undefined ||
        body.youtubeUrl !== undefined;

      let nextSource: VideoSource = prevDto.source;
      let nextSourceId = prevDto.sourceId;
      let nextSourceUrl = prevDto.sourceUrl;
      let youtubeId = prevDto.youtubeId;
      let detectedShort = prevDto.isShort;
      let defaultThumb =
        prevDto.source === 'youtube' && prevDto.youtubeId
          ? buildYouTubeThumbnailUrl(prevDto.youtubeId)
          : '';

      if (hasVideoInput) {
        const rawVideoInput = body.videoUrl ?? body.sourceUrl ?? body.youtubeUrl;
        const resolved = await resolveVideoSourceOnServer(rawVideoInput, false);
        if (!resolved.valid || !resolved.source) {
          return jsonResp(
            { error: resolved.error || UNSUPPORTED_VIDEO_URL_ERROR },
            400
          );
        }

        const isDuplicate = await findDuplicateSiteVideo(
          db,
          {
            source: resolved.source,
            sourceId: resolved.sourceId,
            sourceUrl: resolved.sourceUrl,
            youtubeId: resolved.youtubeId,
          },
          videoId
        );
        if (isDuplicate) {
          return jsonResp({ error: 'الرابط ده متسجل بالفعل' }, 409);
        }

        nextSource = resolved.source;
        nextSourceId = resolved.sourceId;
        nextSourceUrl = resolved.sourceUrl;
        youtubeId = resolved.youtubeId || '';
        detectedShort = resolved.isShort;
        defaultThumb = resolved.thumbnailUrl;
      }

      const isShort =
        nextSource === 'youtube'
          ? typeof body.isShort === 'boolean'
            ? body.isShort
            : hasVideoInput
              ? detectedShort
              : Boolean(Number(existing.is_short))
          : false;

      if (nextSource === 'youtube' && youtubeId) {
        nextSourceUrl = isShort
          ? `https://www.youtube.com/shorts/${encodeURIComponent(youtubeId)}`
          : `https://www.youtube.com/watch?v=${encodeURIComponent(youtubeId)}`;
      } else {
        youtubeId = '';
      }

      const rawThumbInput =
        body.thumbnailUrl !== undefined
          ? String(body.thumbnailUrl || '').trim()
          : undefined;
      if (rawThumbInput && !isSafeHttpUrl(rawThumbInput)) {
        return jsonResp({ error: 'رابط الصورة المصغرة غير صالح.' }, 400);
      }

      const needsTitleLookup =
        body.title !== undefined && !String(body.title || '').trim();
      const needsTikTokMeta =
        nextSource === 'tiktok' &&
        (needsTitleLookup || (hasVideoInput && !rawThumbInput));

      const fetchedMeta =
        needsTitleLookup || needsTikTokMeta
          ? await fetchPlatformMetadata(
              nextSource,
              nextSourceUrl,
              youtubeId || null,
              isShort
            )
          : { title: '', thumbnailUrl: '' };

      let title = existing.title;
      if (body.title !== undefined) {
        const trimmedTitle = String(body.title || '').trim();
        if (trimmedTitle) {
          title = trimmedTitle;
        } else {
          title =
            fetchedMeta.title ||
            (nextSource === 'youtube' && youtubeId
              ? `فيديو يوتيوب (${youtubeId})`
              : nextSource === 'tiktok'
                ? 'فيديو تيك توك'
                : 'فيديو فيسبوك');
        }
      }

      const nextSlugBase =
        body.slug !== undefined && String(body.slug || '').trim()
          ? slugifyTitle(String(body.slug), videoId)
          : body.title !== undefined &&
              String(body.title || '').trim() &&
              !existing.slug
            ? slugifyTitle(title, videoId)
            : existing.slug;
      const slug =
        nextSlugBase !== existing.slug
          ? await ensureUniqueSlug(db, nextSlugBase, videoId)
          : existing.slug;

      const summary =
        body.summary !== undefined
          ? String(body.summary || '').trim().slice(0, 500)
          : existing.summary || '';
      const description =
        body.description !== undefined
          ? String(body.description || '').trim().slice(0, 10000)
          : existing.description || '';

      const prevAutoThumb =
        prevDto.source === 'youtube' && prevDto.youtubeId
          ? buildYouTubeThumbnailUrl(prevDto.youtubeId)
          : '';
      const existingThumb = (existing.thumbnail_url || '').trim();
      const isOldAutoThumb = Boolean(prevAutoThumb && existingThumb === prevAutoThumb);

      if (nextSource === 'tiktok' && fetchedMeta.thumbnailUrl) {
        defaultThumb = fetchedMeta.thumbnailUrl;
      }

      let thumbnailUrl: string;
      if (rawThumbInput !== undefined) {
        thumbnailUrl = rawThumbInput || defaultThumb;
      } else if (
        hasVideoInput &&
        (nextSource !== prevDto.source ||
          nextSourceId !== prevDto.sourceId ||
          !existingThumb ||
          isOldAutoThumb)
      ) {
        thumbnailUrl = defaultThumb;
      } else {
        thumbnailUrl = existingThumb || defaultThumb;
      }

      const status =
        body.status !== undefined
          ? normalizeStatus(body.status)
          : normalizeStatus(existing.status);

      const nowIso = new Date().toISOString();
      const ip = getClientIp(request);
      const userAgent = getUserAgent(request);
      const youtubeUrlForRow = nextSource === 'youtube' ? nextSourceUrl : '';

      await db.batch([
        db
          .prepare(
            `UPDATE site_videos
             SET title = ?,
                 slug = ?,
                 summary = ?,
                 description = ?,
                 video_url = ?,
                 youtube_url = ?,
                 youtube_id = ?,
                 source = ?,
                 source_id = ?,
                 source_url = ?,
                 thumbnail_url = ?,
                 is_short = ?,
                 status = ?,
                 updated_at = ?
             WHERE id = ?`
          )
          .bind(
            title,
            slug,
            summary,
            description,
            nextSourceUrl,
            youtubeUrlForRow,
            youtubeId,
            nextSource,
            nextSourceId,
            nextSourceUrl,
            thumbnailUrl,
            isShort ? 1 : 0,
            status,
            nowIso,
            videoId
          ),
        buildAuditStatement(db, {
          actorUserId: actor.id,
          actorEmail: actor.email,
          action: 'site_video.update',
          targetType: 'site_video',
          targetId: videoId,
          details: {
            title,
            slug,
            source: nextSource,
            sourceId: nextSourceId,
            youtubeId,
            isShort,
            status,
          },
          ip,
          userAgent,
          createdAt: nowIso,
        }),
      ]);

      const updated = await db
        .prepare(
          `SELECT id, title, slug, summary, description, video_url, youtube_url, youtube_id, source, source_id, source_url, thumbnail_url, is_short, status, created_by, created_at, updated_at
           FROM site_videos WHERE id = ? LIMIT 1`
        )
        .bind(videoId)
        .first<SiteVideoRow>();

      return jsonResp({
        ok: true,
        item: updated ? mapRowToDto(updated) : null,
      });
    }

    if (method === 'DELETE') {
      const deletePermCheck = await requirePermission(env, actor, 'site_videos.delete');
      if (deletePermCheck.ok === false) {
        return deletePermCheck.response;
      }

      const nowIso = new Date().toISOString();
      const ip = getClientIp(request);
      const userAgent = getUserAgent(request);

      await db.batch([
        db.prepare('DELETE FROM site_videos WHERE id = ?').bind(videoId),
        buildAuditStatement(db, {
          actorUserId: actor.id,
          actorEmail: actor.email,
          action: 'site_video.delete',
          targetType: 'site_video',
          targetId: videoId,
          details: {
            title: existing.title,
            slug: existing.slug,
            youtubeId: existing.youtube_id,
          },
          ip,
          userAgent,
          createdAt: nowIso,
        }),
      ]);

      return jsonResp({ ok: true, id: videoId });
    }
  }

  return jsonResp({ error: 'Method not allowed' }, 405);
  } catch (err: unknown) {
    if (env?.DB) {
      resetVideoTableSchemaCache(env.DB, 'site_videos');
    }
    const detail = err instanceof Error ? err.message : String(err);
    console.error('[site-videos] D1/handler error:', err);
    return jsonResp(
      {
        error: 'حدث خطأ أثناء معالجة طلب فيديوهات الموقع',
        detail,
      },
      500
    );
  }
}
