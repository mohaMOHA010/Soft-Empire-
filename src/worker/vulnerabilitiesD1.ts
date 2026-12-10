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

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{6,32}$/;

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
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(oembedUrl, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as { title?: unknown };
      if (typeof data?.title === 'string' && data.title.trim()) {
        return data.title.trim();
      }
    }
  } catch {
    // Fall back to default title below
  } finally {
    clearTimeout(timeout);
  }
  return `فيديو يوتيوب ${id}`;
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

  // Public read endpoint: GET /api/vulnerabilities (no auth required)
  if (isPublicList && method === 'GET') {
    if (!env?.DB) {
      return jsonResp([]);
    }
    const res = await env.DB.prepare(
      `SELECT id, title, duration_seconds, published_on, thumbnail_url, is_short, category, brand, kind, lang, tags, is_published
       FROM vulnerability_videos
       WHERE is_published = 1
       ORDER BY published_on DESC, sort_order ASC`
    ).all<VulnerabilityVideoRow>();

    const items = (res.results || []).map(mapVulnerabilityRowToDto);
    return jsonResp(items);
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
  const permCheck = await requirePermission(env, actor, 'videos.manage');
  if (permCheck.ok === false) {
    return permCheck.response;
  }

  const db = env!.DB!;

  // GET /api/admin/vulnerabilities
  if (isAdminListOrCreate && method === 'GET') {
    const res = await db
      .prepare(
        `SELECT id, title, duration_seconds, published_on, thumbnail_url, is_short, category, brand, kind, lang, tags, is_published, sort_order, created_at, updated_at
         FROM vulnerability_videos
         ORDER BY published_on DESC, sort_order ASC`
      )
      .all<VulnerabilityVideoRow>();

    return jsonResp({
      videos: (res.results || []).map(mapVulnerabilityRowToDto),
    });
  }

  // POST /api/admin/vulnerabilities
  if (isAdminListOrCreate && method === 'POST') {
    const body = await readJsonBody(request);
    const urlInfo = extractYouTubeInfo(body.youtubeUrl ?? body.id);
    const id = urlInfo.id;
    if (!id) {
      return jsonResp(
        { error: 'رابط يوتيوب أو معرف الفيديو غير صالح.' },
        400
      );
    }

    const existing = await db
      .prepare('SELECT id FROM vulnerability_videos WHERE id = ? LIMIT 1')
      .bind(id)
      .first<{ id: string }>();

    if (existing) {
      return jsonResp({ error: 'هذا الفيديو مضاف بالفعل في المكتبة.' }, 409);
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
        return jsonResp({ error: 'رابط يوتيوب أو معرف الفيديو غير صالح.' }, 400);
      }
      urlDetectedShort = urlInfo.detectedShort;
      if (urlInfo.id !== videoId) {
        const collision = await db
          .prepare('SELECT id FROM vulnerability_videos WHERE id = ? LIMIT 1')
          .bind(urlInfo.id)
          .first<{ id: string }>();
        if (collision) {
          return jsonResp({ error: 'هذا الفيديو مضاف بالفعل في المكتبة.' }, 409);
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
      video: updated ? mapVulnerabilityRowToDto(updated) : null,
    });
  }

  // DELETE /api/admin/vulnerabilities/:id
  if (adminItemMatch && method === 'DELETE') {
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
}
