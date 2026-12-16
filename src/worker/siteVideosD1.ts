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
import { resolveYouTubeTitle } from './vulnerabilitiesD1';
import { buildYouTubeThumbnailUrl, parseYouTubeUrl } from '../lib/youtube';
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

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function mapRowToDto(row: SiteVideoRow): SiteVideoDto {
  const rawVideoUrl = (row.video_url || row.youtube_url || '').trim();
  const parsedFromUrl = rawVideoUrl ? parseYouTubeUrl(rawVideoUrl) : null;
  const youtubeId =
    (row.youtube_id || '').trim() || parsedFromUrl?.youtubeId || '';
  const isShort =
    row.is_short !== null && row.is_short !== undefined
      ? Boolean(Number(row.is_short))
      : Boolean(parsedFromUrl?.isShort);
  const rawThumb = (row.thumbnail_url || '').trim();
  const thumbnailUrl =
    rawThumb || (youtubeId ? buildYouTubeThumbnailUrl(youtubeId) : '');
  const canonicalVideoUrl =
    rawVideoUrl ||
    (youtubeId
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
  youtubeId: string,
  excludeId?: string
): Promise<boolean> {
  if (!youtubeId) return false;
  const encoded = encodeURIComponent(youtubeId);
  const watchUrl = `https://www.youtube.com/watch?v=${encoded}`;
  const shortsUrl = `https://www.youtube.com/shorts/${encoded}`;
  const sql = excludeId
    ? `SELECT id FROM site_videos WHERE (youtube_id = ? OR video_url IN (?, ?)) AND id != ? LIMIT 1`
    : `SELECT id FROM site_videos WHERE (youtube_id = ? OR video_url IN (?, ?)) LIMIT 1`;
  const row = await db
    .prepare(sql)
    .bind(...(excludeId ? [youtubeId, watchUrl, shortsUrl, excludeId] : [youtubeId, watchUrl, shortsUrl]))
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
          `(${sqlNorm('title')} LIKE ? OR ${sqlNorm('summary')} LIKE ? OR ${sqlNorm('description')} LIKE ? OR LOWER(COALESCE(youtube_id, '')) LIKE ? OR LOWER(COALESCE(slug, '')) LIKE ?)`
        );
        bindings.push(like, like, like, like, like);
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
          `SELECT id, title, slug, summary, '' AS description, video_url, youtube_url, youtube_id, thumbnail_url, is_short, status, created_by, created_at, updated_at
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
    if (!env?.DB) {
      return jsonResp({ error: 'الفيديو غير موجود.' }, 404);
    }

    const slugOrId = decodeURIComponent(rootItemMatch[1]).trim();
    if (!slugOrId) {
      return jsonResp({ error: 'الفيديو غير موجود.' }, 404);
    }

    const row = await env.DB.prepare(
      `SELECT id, title, slug, summary, description, video_url, youtube_url, youtube_id, thumbnail_url, is_short, status, created_by, created_at, updated_at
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
          `(${sqlNorm('title')} LIKE ? OR ${sqlNorm('summary')} LIKE ? OR LOWER(COALESCE(youtube_id, '')) LIKE ? OR LOWER(COALESCE(slug, '')) LIKE ?)`
        );
        bindings.push(like, like, like, like);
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
          `SELECT id, title, slug, summary, '' AS description, video_url, youtube_url, youtube_id, thumbnail_url, is_short, status, created_by, created_at, updated_at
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
    const rawUrlInput = body.videoUrl ?? body.youtubeUrl;
    const parsedYt = parseYouTubeUrl(rawUrlInput);

    if (!parsedYt.valid || !parsedYt.youtubeId) {
      return jsonResp(
        {
          error:
            parsedYt.error ||
            'رابط يوتيوب غير صحيح. الصق رابط watch أو youtu.be أو shorts.',
        },
        400
      );
    }

    const isDuplicate = await findDuplicateSiteVideo(db, parsedYt.youtubeId);
    if (isDuplicate) {
      return jsonResp({ error: 'الرابط ده متسجل بالفعل' }, 409);
    }

    const isShort =
      typeof body.isShort === 'boolean' ? body.isShort : parsedYt.isShort;

    const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
    let title = rawTitle;
    if (!title) {
      title = await resolveYouTubeTitle(
        rawUrlInput,
        parsedYt.youtubeId,
        isShort
      );
    }
    if (!title) {
      title = `فيديو يوتيوب (${parsedYt.youtubeId})`;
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

    const rawThumb =
      typeof body.thumbnailUrl === 'string' ? body.thumbnailUrl.trim() : '';
    if (rawThumb && !isSafeHttpUrl(rawThumb)) {
      return jsonResp({ error: 'رابط الصورة المصغرة غير صالح.' }, 400);
    }
    const thumbnailUrl = rawThumb || parsedYt.thumbnailUrl;

    const status = normalizeStatus(body.status ?? 'published');
    const nowIso = new Date().toISOString();
    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);

    const canonicalVideoUrl = isShort
      ? `https://www.youtube.com/shorts/${encodeURIComponent(parsedYt.youtubeId)}`
      : `https://www.youtube.com/watch?v=${encodeURIComponent(parsedYt.youtubeId)}`;

    const stmts: D1PreparedStatement[] = [
      db
        .prepare(
          `INSERT INTO site_videos
            (id, title, slug, summary, description, video_url, youtube_url, youtube_id, thumbnail_url, is_short, status, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          id,
          title,
          slug,
          summary,
          description,
          canonicalVideoUrl,
          canonicalVideoUrl,
          parsedYt.youtubeId,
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
          youtubeId: parsedYt.youtubeId,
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
        `SELECT id, title, slug, summary, description, video_url, youtube_url, youtube_id, thumbnail_url, is_short, status, created_by, created_at, updated_at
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
              video_url: canonicalVideoUrl,
              youtube_id: parsedYt.youtubeId,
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
        `SELECT id, title, slug, summary, description, video_url, youtube_url, youtube_id, thumbnail_url, is_short, status, created_by, created_at, updated_at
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
      const hasVideoInput =
        body.videoUrl !== undefined || body.youtubeUrl !== undefined;

      let youtubeId = (existing.youtube_id || '').trim();
      let detectedShort = Boolean(Number(existing.is_short));
      let nextVideoUrl = (existing.video_url || existing.youtube_url || '').trim();
      let defaultThumb = youtubeId ? buildYouTubeThumbnailUrl(youtubeId) : '';

      if (hasVideoInput) {
        const rawVideoInput = body.videoUrl ?? body.youtubeUrl;
        const parsedYt = parseYouTubeUrl(rawVideoInput);
        if (!parsedYt.valid || !parsedYt.youtubeId) {
          return jsonResp(
            {
              error:
                parsedYt.error ||
                'رابط يوتيوب غير صحيح. الصق رابط watch أو youtu.be أو shorts.',
            },
            400
          );
        }

        const isDuplicate = await findDuplicateSiteVideo(
          db,
          parsedYt.youtubeId,
          videoId
        );
        if (isDuplicate) {
          return jsonResp({ error: 'الرابط ده متسجل بالفعل' }, 409);
        }

        youtubeId = parsedYt.youtubeId;
        detectedShort = parsedYt.isShort;
        defaultThumb = parsedYt.thumbnailUrl;
        nextVideoUrl = parsedYt.canonicalUrl;
      }

      const isShort =
        typeof body.isShort === 'boolean'
          ? body.isShort
          : hasVideoInput
            ? detectedShort
            : Boolean(Number(existing.is_short));

      if (youtubeId) {
        nextVideoUrl = isShort
          ? `https://www.youtube.com/shorts/${encodeURIComponent(youtubeId)}`
          : `https://www.youtube.com/watch?v=${encodeURIComponent(youtubeId)}`;
      }

      let title = existing.title;
      if (body.title !== undefined) {
        const trimmedTitle = String(body.title || '').trim();
        if (trimmedTitle) {
          title = trimmedTitle;
        } else if (youtubeId) {
          const resolvedTitle = await resolveYouTubeTitle(
            nextVideoUrl,
            youtubeId,
            isShort
          );
          title = resolvedTitle || `فيديو يوتيوب (${youtubeId})`;
        } else {
          return jsonResp({ error: 'عنوان الفيديو مطلوب.' }, 400);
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

      const prevYtId = (existing.youtube_id || '').trim();
      const prevAutoThumb = prevYtId ? buildYouTubeThumbnailUrl(prevYtId) : '';
      const existingThumb = (existing.thumbnail_url || '').trim();

      let thumbnailUrl: string;
      if (body.thumbnailUrl !== undefined) {
        const rawThumb = String(body.thumbnailUrl || '').trim();
        if (rawThumb && !isSafeHttpUrl(rawThumb)) {
          return jsonResp({ error: 'رابط الصورة المصغرة غير صالح.' }, 400);
        }
        thumbnailUrl = rawThumb || defaultThumb;
      } else if (
        hasVideoInput &&
        (!existingThumb || (prevAutoThumb && existingThumb === prevAutoThumb))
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
            nextVideoUrl,
            nextVideoUrl,
            youtubeId,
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
          details: { title, slug, youtubeId, isShort, status },
          ip,
          userAgent,
          createdAt: nowIso,
        }),
      ]);

      const updated = await db
        .prepare(
          `SELECT id, title, slug, summary, description, video_url, youtube_url, youtube_id, thumbnail_url, is_short, status, created_by, created_at, updated_at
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
