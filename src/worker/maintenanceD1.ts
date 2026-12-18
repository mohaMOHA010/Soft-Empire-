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
  buildYouTubeThumbnailUrl,
  isSafeHttpUrl,
  parseVideoUrl,
} from '../lib/youtube';
import {
  fetchPlatformMetadata,
  resolveVideoSourceOnServer,
} from './videoMetadataD1';

export type MaintenanceSeverity = 'low' | 'medium' | 'high' | 'critical';
export type MaintenanceStatus = 'draft' | 'published';

export interface MaintenanceFaultRow {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  description: string | null;
  device_type: string | null;
  brand: string | null;
  severity: string | null;
  video_url: string | null;
  source?: string | null;
  source_id?: string | null;
  source_url?: string | null;
  thumbnail_url: string | null;
  status: string | null;
  created_by: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface MaintenanceFaultDto {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  deviceType: string;
  brand: string;
  severity: MaintenanceSeverity;
  videoUrl: string;
  source: VideoSource | null;
  sourceId: string;
  sourceUrl: string;
  thumbnailUrl: string;
  youtubeId: string | null;
  isShort: boolean;
  status: MaintenanceStatus;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

const MAINT_SCHEMA_READY = new WeakSet<NonNullable<AuthD1Env['DB']>>();
const MAINT_SCHEMA_INFLIGHT = new WeakMap<
  NonNullable<AuthD1Env['DB']>,
  Promise<void>
>();

async function ensureMaintenanceSchema(
  db: NonNullable<AuthD1Env['DB']>
): Promise<void> {
  if (MAINT_SCHEMA_READY.has(db)) return;
  const inflight = MAINT_SCHEMA_INFLIGHT.get(db);
  if (inflight) {
    await inflight;
    return;
  }

  const task = (async () => {
    try {
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS maintenance_faults (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            slug TEXT NOT NULL UNIQUE,
            summary TEXT NOT NULL DEFAULT '',
            description TEXT NOT NULL DEFAULT '',
            device_type TEXT NOT NULL DEFAULT 'mobile',
            brand TEXT NOT NULL DEFAULT 'generic',
            severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
            video_url TEXT NOT NULL DEFAULT '',
            source TEXT NOT NULL DEFAULT 'youtube',
            source_id TEXT NOT NULL DEFAULT '',
            source_url TEXT NOT NULL DEFAULT '',
            thumbnail_url TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
            created_by TEXT,
            created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
            updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
          )`
        )
        .run();

      const pragmaRes = await db
        .prepare('PRAGMA table_info(maintenance_faults)')
        .all<{ name: string }>()
        .catch(() => ({ results: [] as Array<{ name: string }> }));
      const cols = new Set(
        (pragmaRes.results || []).map((c) => String(c.name || '').toLowerCase())
      );

      if (cols.size > 0) {
        let addedSource = false;
        if (!cols.has('source')) {
          await db
            .prepare(
              "ALTER TABLE maintenance_faults ADD COLUMN source TEXT NOT NULL DEFAULT 'youtube'"
            )
            .run();
          addedSource = true;
        }
        if (!cols.has('source_id')) {
          await db
            .prepare(
              "ALTER TABLE maintenance_faults ADD COLUMN source_id TEXT NOT NULL DEFAULT ''"
            )
            .run();
        }
        if (!cols.has('source_url')) {
          await db
            .prepare(
              "ALTER TABLE maintenance_faults ADD COLUMN source_url TEXT NOT NULL DEFAULT ''"
            )
            .run();
        }

        if (addedSource) {
          await db
            .prepare(
              `UPDATE maintenance_faults
               SET source = ''
               WHERE TRIM(COALESCE(video_url, '')) = ''
                  OR (LOWER(video_url) NOT LIKE '%youtube%' AND LOWER(video_url) NOT LIKE '%youtu.be%')`
            )
            .run()
            .catch(() => undefined);
          await db
            .prepare(
              `UPDATE maintenance_faults
               SET source_url = video_url
               WHERE TRIM(COALESCE(source_url, '')) = '' AND TRIM(COALESCE(video_url, '')) != ''`
            )
            .run()
            .catch(() => undefined);
        }
      }

      await db
        .prepare(
          'CREATE INDEX IF NOT EXISTS idx_maintenance_faults_source ON maintenance_faults(source, source_id)'
        )
        .run()
        .catch(() => undefined);

      MAINT_SCHEMA_READY.add(db);
    } finally {
      MAINT_SCHEMA_INFLIGHT.delete(db);
    }
  })();

  MAINT_SCHEMA_INFLIGHT.set(db, task);
  await task;
}

const ALLOWED_SEVERITIES = new Set<MaintenanceSeverity>([
  'low',
  'medium',
  'high',
  'critical',
]);

const ALLOWED_STATUSES = new Set<MaintenanceStatus>(['draft', 'published']);

function normalizeSeverity(raw: unknown): MaintenanceSeverity {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return ALLOWED_SEVERITIES.has(s as MaintenanceSeverity)
    ? (s as MaintenanceSeverity)
    : 'medium';
}

function normalizeStatus(raw: unknown): MaintenanceStatus {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return ALLOWED_STATUSES.has(s as MaintenanceStatus)
    ? (s as MaintenanceStatus)
    : 'draft';
}

function normalizeStoredSource(raw: unknown): VideoSource | null {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (s === 'youtube' || s === 'tiktok' || s === 'facebook') {
    return s;
  }
  return null;
}

async function findDuplicateMaintenanceVideo(
  db: NonNullable<AuthD1Env['DB']>,
  videoMeta: {
    source: VideoSource | null;
    sourceId: string;
    sourceUrl: string;
    youtubeId: string | null;
  },
  excludeId?: string
): Promise<boolean> {
  if (!videoMeta.sourceUrl) return false;
  const clauses: string[] = [];
  const bindings: unknown[] = [];

  if (videoMeta.source && videoMeta.sourceId) {
    clauses.push(
      "(source = ? AND TRIM(COALESCE(source_id, '')) != '' AND source_id = ?)"
    );
    bindings.push(videoMeta.source, videoMeta.sourceId);
  }

  clauses.push(
    "(TRIM(COALESCE(source_url, '')) != '' AND source_url = ?)",
    "(TRIM(COALESCE(video_url, '')) != '' AND video_url = ?)"
  );
  bindings.push(videoMeta.sourceUrl, videoMeta.sourceUrl);

  if (videoMeta.source === 'youtube' && videoMeta.youtubeId) {
    const encoded = encodeURIComponent(videoMeta.youtubeId);
    clauses.push('video_url IN (?, ?)');
    bindings.push(
      `https://www.youtube.com/watch?v=${encoded}`,
      `https://www.youtube.com/shorts/${encoded}`
    );
  }

  const sql = excludeId
    ? `SELECT id FROM maintenance_faults WHERE (${clauses.join(' OR ')}) AND id != ? LIMIT 1`
    : `SELECT id FROM maintenance_faults WHERE (${clauses.join(' OR ')}) LIMIT 1`;
  const row = await db
    .prepare(sql)
    .bind(...(excludeId ? [...bindings, excludeId] : bindings))
    .first<{ id: string }>();
  return Boolean(row);
}

function mapRowToDto(row: MaintenanceFaultRow): MaintenanceFaultDto {
  const videoUrl = (row.video_url || '').trim();
  const parsedFromUrl = videoUrl ? parseVideoUrl(videoUrl) : null;

  let source = normalizeStoredSource(row.source);
  let sourceId = (row.source_id || '').trim();
  let sourceUrl = (row.source_url || '').trim() || videoUrl;

  if (!sourceId && parsedFromUrl?.valid && parsedFromUrl.source) {
    source = parsedFromUrl.source;
    sourceId = parsedFromUrl.sourceId || '';
    if (!sourceUrl) {
      sourceUrl = parsedFromUrl.sourceUrl;
    }
  } else if (source === 'youtube' && !sourceId && !parsedFromUrl?.valid) {
    source = null;
  }

  const youtubeId =
    source === 'youtube' && sourceId
      ? sourceId
      : source === 'youtube' && parsedFromUrl?.youtubeId
        ? parsedFromUrl.youtubeId
        : null;
  const isShort =
    source === 'youtube' ? Boolean(parsedFromUrl?.isShort) : false;

  const rawThumb = (row.thumbnail_url || '').trim();
  const thumbnailUrl =
    rawThumb || (youtubeId ? buildYouTubeThumbnailUrl(youtubeId) : '');

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    summary: (row.summary || '').trim(),
    description: (row.description || '').trim(),
    deviceType: (row.device_type || 'mobile').trim(),
    brand: (row.brand || 'generic').trim(),
    severity: normalizeSeverity(row.severity),
    videoUrl: videoUrl || sourceUrl,
    source,
    sourceId,
    sourceUrl: sourceUrl || videoUrl,
    thumbnailUrl,
    youtubeId,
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
  return `fault-${fallbackId.slice(0, 8)}`;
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
          .prepare('SELECT id FROM maintenance_faults WHERE slug = ? AND id != ? LIMIT 1')
          .bind(candidate, excludeId)
          .first<{ id: string }>()
      : await db
          .prepare('SELECT id FROM maintenance_faults WHERE slug = ? LIMIT 1')
          .bind(candidate)
          .first<{ id: string }>();
    if (!existing) {
      return candidate;
    }
    candidate = `${desiredSlug.slice(0, 68)}-${i + 2}`;
  }
  return `${desiredSlug.slice(0, 64)}-${crypto.randomUUID().slice(0, 6)}`;
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export type CreateMaintenanceResult =
  | { ok: true; item: MaintenanceFaultDto }
  | { ok: false; status: number; error: string };

export async function createMaintenanceFaultRecord(
  db: NonNullable<AuthD1Env['DB']>,
  request: Request,
  actor: { id: string | number; email: string },
  body: Record<string, unknown>
): Promise<CreateMaintenanceResult> {
  await ensureMaintenanceSchema(db);

  const rawUrlInput = body.videoUrl ?? body.sourceUrl ?? body.youtubeUrl;
  const videoMeta = await resolveVideoSourceOnServer(rawUrlInput, true);

  if (!videoMeta.valid) {
    return {
      ok: false,
      status: 400,
      error: videoMeta.error || UNSUPPORTED_VIDEO_URL_ERROR,
    };
  }

  if (videoMeta.sourceUrl) {
    const isDuplicate = await findDuplicateMaintenanceVideo(db, videoMeta);
    if (isDuplicate) {
      return { ok: false, status: 409, error: 'الرابط ده متسجل بالفعل' };
    }
  }

  const rawThumb =
    typeof body.thumbnailUrl === 'string' ? body.thumbnailUrl.trim() : '';
  if (rawThumb && !isSafeHttpUrl(rawThumb)) {
    return { ok: false, status: 400, error: 'رابط الصورة المصغرة غير صالح.' };
  }

  const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
  const shouldFetchMeta =
    (!rawTitle && Boolean(videoMeta.source)) ||
    (videoMeta.source === 'tiktok' && !rawThumb);
  const fetchedMeta = shouldFetchMeta
    ? await fetchPlatformMetadata(
        videoMeta.source,
        videoMeta.sourceUrl,
        videoMeta.youtubeId,
        videoMeta.isShort
      )
    : { title: '', thumbnailUrl: '' };

  let title = rawTitle || fetchedMeta.title;
  if (!title && videoMeta.source === 'tiktok') {
    title = 'فيديو تيك توك';
  } else if (!title && videoMeta.source === 'facebook') {
    title = 'فيديو فيسبوك';
  } else if (!title && videoMeta.source === 'youtube' && videoMeta.youtubeId) {
    title = `فيديو يوتيوب (${videoMeta.youtubeId})`;
  }

  if (!title) {
    return {
      ok: false,
      status: 400,
      error: 'يرجى إدخال عنوان عطل الصيانة أو رابط فيديو لجلب العنوان تلقائيًا.',
    };
  }

  const id = crypto.randomUUID();
  const rawSlug = typeof body.slug === 'string' ? body.slug.trim() : '';
  const desiredSlug = slugifyTitle(rawSlug || title, id);
  const slug = await ensureUniqueSlug(db, desiredSlug);

  const summary =
    typeof body.summary === 'string' ? body.summary.trim().slice(0, 500) : '';
  const description =
    typeof body.description === 'string' ? body.description.trim().slice(0, 10000) : '';
  const deviceType =
    typeof body.deviceType === 'string' && body.deviceType.trim()
      ? body.deviceType.trim().slice(0, 64)
      : 'mobile';
  const brand =
    typeof body.brand === 'string' && body.brand.trim()
      ? body.brand.trim().slice(0, 64)
      : 'generic';
  const severity = normalizeSeverity(body.severity);

  const thumbnailUrl =
    rawThumb ||
    (videoMeta.source === 'tiktok'
      ? fetchedMeta.thumbnailUrl
      : videoMeta.thumbnailUrl);

  const status = normalizeStatus(body.status);
  const nowIso = new Date().toISOString();
  const ip = getClientIp(request);
  const userAgent = getUserAgent(request);

  const storedSource = videoMeta.source || '';
  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO maintenance_faults
          (id, title, slug, summary, description, device_type, brand, severity, video_url, source, source_id, source_url, thumbnail_url, status, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        title,
        slug,
        summary,
        description,
        deviceType,
        brand,
        severity,
        videoMeta.sourceUrl,
        storedSource,
        videoMeta.sourceId,
        videoMeta.sourceUrl,
        thumbnailUrl,
        status,
        String(actor.id),
        nowIso,
        nowIso
      ),
    buildAuditStatement(db, {
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: 'maintenance.create',
      targetType: 'maintenance_fault',
      targetId: id,
      details: {
        title,
        slug,
        source: storedSource,
        sourceId: videoMeta.sourceId,
        brand,
        deviceType,
        severity,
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
      `SELECT id, title, slug, summary, description, device_type, brand, severity, video_url, source, source_id, source_url, thumbnail_url, status, created_by, created_at, updated_at
       FROM maintenance_faults WHERE id = ? LIMIT 1`
    )
    .bind(id)
    .first<MaintenanceFaultRow>();

  return {
    ok: true,
    item: created
      ? mapRowToDto(created)
      : mapRowToDto({
          id,
          title,
          slug,
          summary,
          description,
          device_type: deviceType,
          brand,
          severity,
          video_url: videoMeta.sourceUrl,
          source: storedSource,
          source_id: videoMeta.sourceId,
          source_url: videoMeta.sourceUrl,
          thumbnail_url: thumbnailUrl,
          status,
          created_by: String(actor.id),
          created_at: nowIso,
          updated_at: nowIso,
        }),
  };
}

export async function deleteMaintenanceFaultRecord(
  db: D1Database,
  request: Request,
  actor: { id: string | number; email: string },
  faultId: string
): Promise<
  | { ok: true; id: string; title: string; slug: string }
  | { ok: false; status: number; error: string }
> {
  const cleanId = faultId.trim();
  if (!cleanId) {
    return { ok: false, status: 400, error: 'معرف العطل مطلوب.' };
  }

  const existing = await db
    .prepare('SELECT id, title, slug FROM maintenance_faults WHERE id = ? LIMIT 1')
    .bind(cleanId)
    .first<{ id: string; title: string; slug: string }>();

  if (!existing) {
    return { ok: false, status: 404, error: 'عطل الصيانة غير موجود.' };
  }

  const nowIso = new Date().toISOString();
  const ip = getClientIp(request);
  const userAgent = getUserAgent(request);

  await db.batch([
    db.prepare('DELETE FROM maintenance_faults WHERE id = ?').bind(cleanId),
    buildAuditStatement(db, {
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: 'maintenance.delete',
      targetType: 'maintenance_fault',
      targetId: cleanId,
      details: { title: existing.title, slug: existing.slug },
      ip,
      userAgent,
      createdAt: nowIso,
    }),
  ]);

  return { ok: true, id: cleanId, title: existing.title, slug: existing.slug };
}

export async function handleMaintenanceApi(
  request: Request,
  env?: AuthD1Env
): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  const isPublicList = path === '/api/maintenance' || path === '/api/maintenance/';
  const publicSlugMatch = path.match(/^\/api\/maintenance\/([^/]+)\/?$/);
  const isAdminListOrCreate =
    path === '/api/admin/maintenance' || path === '/api/admin/maintenance/';
  const adminItemMatch = path.match(/^\/api\/admin\/maintenance\/([^/]+)\/?$/);

  if (!isPublicList && !publicSlugMatch && !isAdminListOrCreate && !adminItemMatch) {
    return null;
  }

  try {
    if (env?.DB) {
      await ensureMaintenanceSchema(env.DB);
    }
  // 1) GET /api/maintenance — Public, published only, with search, filter, sort & pagination
  if (isPublicList && method === 'GET') {
    if (!env?.DB) {
      return jsonResp({
        items: [],
        total: 0,
        page: 1,
        limit: 24,
        totalPages: 0,
        filters: { brands: [], deviceTypes: [], severities: [] },
      });
    }

    const db = env.DB;
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const brand = (url.searchParams.get('brand') || '').trim();
    const deviceType = (url.searchParams.get('deviceType') || '').trim();
    const severity = (url.searchParams.get('severity') || '').trim();
    const sort = (url.searchParams.get('sort') || 'newest').trim();

    const pageRaw = Number(url.searchParams.get('page') || 1);
    const limitRaw = Number(url.searchParams.get('limit') || 24);
    const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
    const limit =
      Number.isFinite(limitRaw) && limitRaw >= 1
        ? Math.min(100, Math.floor(limitRaw))
        : 24;

    const whereParts: string[] = ["status = 'published'"];
    const bindings: unknown[] = [];

    if (brand && brand !== 'all') {
      whereParts.push('LOWER(brand) = ?');
      bindings.push(brand.toLowerCase());
    }
    if (deviceType && deviceType !== 'all') {
      whereParts.push('LOWER(device_type) = ?');
      bindings.push(deviceType.toLowerCase());
    }
    if (severity && severity !== 'all') {
      whereParts.push('LOWER(severity) = ?');
      bindings.push(severity.toLowerCase());
    }
    if (q) {
      const like = `%${q}%`;
      whereParts.push(
        '(LOWER(title) LIKE ? OR LOWER(summary) LIKE ? OR LOWER(description) LIKE ? OR LOWER(brand) LIKE ? OR LOWER(device_type) LIKE ?)'
      );
      bindings.push(like, like, like, like, like);
    }

    const whereSql = whereParts.join(' AND ');
    const orderSql =
      sort === 'oldest'
        ? 'created_at ASC'
        : sort === 'alpha'
          ? 'title ASC, updated_at DESC'
          : 'updated_at DESC, created_at DESC';

    const offset = (page - 1) * limit;

    const [countRow, listRes, allPublishedFacets] = await Promise.all([
      db
        .prepare(`SELECT COUNT(*) AS cnt FROM maintenance_faults WHERE ${whereSql}`)
        .bind(...bindings)
        .first<{ cnt: number }>(),
      db
        .prepare(
          `SELECT id, title, slug, summary, '' AS description, device_type, brand, severity, video_url, source, source_id, source_url, thumbnail_url, status, created_by, created_at, updated_at
           FROM maintenance_faults
           WHERE ${whereSql}
           ORDER BY ${orderSql}
           LIMIT ? OFFSET ?`
        )
        .bind(...bindings, limit, offset)
        .all<MaintenanceFaultRow>(),
      db
        .prepare(
          `SELECT brand, device_type, severity
           FROM maintenance_faults
           WHERE status = 'published'
           GROUP BY brand, device_type, severity`
        )
        .all<{ brand: string | null; device_type: string | null; severity: string | null }>(),
    ]);

    const total = Number(countRow?.cnt || 0);
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    const brandsSet = new Set<string>();
    const devicesSet = new Set<string>();
    const severitiesSet = new Set<string>();
    for (const row of allPublishedFacets.results || []) {
      if (row.brand && row.brand.trim()) brandsSet.add(row.brand.trim());
      if (row.device_type && row.device_type.trim()) devicesSet.add(row.device_type.trim());
      if (row.severity && row.severity.trim()) severitiesSet.add(row.severity.trim());
    }

    return jsonResp({
      items: (listRes.results || []).map(mapRowToDto),
      total,
      page,
      limit,
      totalPages,
      filters: {
        brands: Array.from(brandsSet),
        deviceTypes: Array.from(devicesSet),
        severities: Array.from(severitiesSet),
      },
    });
  }

  // 2) GET /api/maintenance/:slug — Public detail endpoint
  if (publicSlugMatch && method === 'GET') {
    const gated = await gateCheck('videoPlayback', request, env);
    if (gated) return gated;
    if (!env?.DB) {
      return jsonResp({ error: 'العطل غير موجود.' }, 404);
    }

    const rawSlug = decodeURIComponent(publicSlugMatch[1]).trim();
    if (!rawSlug) {
      return jsonResp({ error: 'العطل غير موجود.' }, 404);
    }

    const row = await env.DB.prepare(
      `SELECT id, title, slug, summary, description, device_type, brand, severity, video_url, source, source_id, source_url, thumbnail_url, status, created_by, created_at, updated_at
       FROM maintenance_faults
       WHERE slug = ? AND status = 'published'
       LIMIT 1`
    )
      .bind(rawSlug)
      .first<MaintenanceFaultRow>();

    if (!row) {
      return jsonResp({ error: 'عطل الصيانة غير موجود.' }, 404);
    }

    return jsonResp({ item: mapRowToDto(row) });
  }

  if (isPublicList || publicSlugMatch) {
    return jsonResp({ error: 'Method not allowed' }, 405);
  }

  // 3) Admin endpoints below require same-origin (mutations) + auth + maintenance.manage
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
  const requiredPerm = method === 'DELETE' ? 'maintenance.delete' : 'maintenance.manage';
  const permCheck = await requirePermission(env, actor, requiredPerm);
  if (permCheck.ok === false) {
    return permCheck.response;
  }

  const db = env!.DB!;

  // GET /api/admin/maintenance?page=1&limit=12&q=...&status=...
  if (isAdminListOrCreate && method === 'GET') {
    const statusFilter = (url.searchParams.get('status') || '').trim();
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();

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
    if (q) {
      const like = `%${q}%`;
      whereParts.push(
        '(LOWER(title) LIKE ? OR LOWER(summary) LIKE ? OR LOWER(brand) LIKE ? OR LOWER(device_type) LIKE ? OR LOWER(slug) LIKE ?)'
      );
      bindings.push(like, like, like, like, like);
    }

    const whereClause = whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';

    const [countRow, listRes, allFacets] = await Promise.all([
      db
        .prepare(`SELECT COUNT(*) AS cnt FROM maintenance_faults ${whereClause}`)
        .bind(...bindings)
        .first<{ cnt: number }>(),
      db
        .prepare(
          `SELECT id, title, slug, summary, '' AS description, device_type, brand, severity, video_url, source, source_id, source_url, thumbnail_url, status, created_by, created_at, updated_at
           FROM maintenance_faults
           ${whereClause}
           ORDER BY updated_at DESC, created_at DESC
           LIMIT ? OFFSET ?`
        )
        .bind(...bindings, limit, offset)
        .all<MaintenanceFaultRow>(),
      db
        .prepare(
          `SELECT brand, device_type, severity
           FROM maintenance_faults
           GROUP BY brand, device_type, severity`
        )
        .all<{ brand: string | null; device_type: string | null; severity: string | null }>(),
    ]);

    const total = Number(countRow?.cnt || 0);
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    const brandsSet = new Set<string>();
    const devicesSet = new Set<string>();
    const severitiesSet = new Set<string>();
    for (const row of allFacets.results || []) {
      if (row.brand && row.brand.trim()) brandsSet.add(row.brand.trim());
      if (row.device_type && row.device_type.trim()) devicesSet.add(row.device_type.trim());
      if (row.severity && row.severity.trim()) severitiesSet.add(row.severity.trim());
    }

    return jsonResp({
      items: (listRes.results || []).map(mapRowToDto),
      total,
      page,
      limit,
      totalPages,
      filters: {
        brands: Array.from(brandsSet),
        deviceTypes: Array.from(devicesSet),
        severities: Array.from(severitiesSet),
      },
    });
  }

  // POST /api/admin/maintenance
  if (isAdminListOrCreate && method === 'POST') {
    const body = await readJsonBody(request);
    const result = await createMaintenanceFaultRecord(db, request, actor, body);
    if (result.ok === false) {
      return jsonResp({ error: result.error }, result.status);
    }
    return jsonResp({ ok: true, item: result.item }, 201);
  }

  // Single item operations: GET / PUT / PATCH / DELETE /api/admin/maintenance/:id
  if (adminItemMatch) {
    const faultId = decodeURIComponent(adminItemMatch[1]).trim();
    if (!faultId) {
      return jsonResp({ error: 'عطل الصيانة غير موجود.' }, 404);
    }

    const existing = await db
      .prepare(
        `SELECT id, title, slug, summary, description, device_type, brand, severity, video_url, source, source_id, source_url, thumbnail_url, status, created_by, created_at, updated_at
         FROM maintenance_faults WHERE id = ? LIMIT 1`
      )
      .bind(faultId)
      .first<MaintenanceFaultRow>();

    if (!existing) {
      return jsonResp({ error: 'عطل الصيانة غير موجود.' }, 404);
    }

    if (method === 'GET') {
      return jsonResp({ item: mapRowToDto(existing) });
    }

    if (method === 'PUT' || method === 'PATCH') {
      const body = await readJsonBody(request);
      const prevDto = mapRowToDto(existing);
      const hasVideoInput =
        body.videoUrl !== undefined ||
        body.sourceUrl !== undefined ||
        body.youtubeUrl !== undefined;

      let nextSource = prevDto.source;
      let nextSourceId = prevDto.sourceId;
      let nextSourceUrl = prevDto.sourceUrl;
      let nextYoutubeId = prevDto.youtubeId;
      let nextIsShort = prevDto.isShort;
      let resolvedDefaultThumb =
        prevDto.source === 'youtube' && prevDto.youtubeId
          ? buildYouTubeThumbnailUrl(prevDto.youtubeId)
          : '';

      if (hasVideoInput) {
        const rawVideoInput = body.videoUrl ?? body.sourceUrl ?? body.youtubeUrl;
        const videoMeta = await resolveVideoSourceOnServer(rawVideoInput, true);
        if (!videoMeta.valid) {
          return jsonResp(
            { error: videoMeta.error || UNSUPPORTED_VIDEO_URL_ERROR },
            400
          );
        }

        if (videoMeta.sourceUrl) {
          const isDuplicate = await findDuplicateMaintenanceVideo(
            db,
            videoMeta,
            faultId
          );
          if (isDuplicate) {
            return jsonResp({ error: 'الرابط ده متسجل بالفعل' }, 409);
          }
        }

        nextSource = videoMeta.source;
        nextSourceId = videoMeta.sourceId;
        nextSourceUrl = videoMeta.sourceUrl;
        nextYoutubeId = videoMeta.youtubeId;
        nextIsShort = videoMeta.isShort;
        resolvedDefaultThumb = videoMeta.thumbnailUrl;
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
        (needsTitleLookup && nextSource) || needsTikTokMeta
          ? await fetchPlatformMetadata(
              nextSource,
              nextSourceUrl,
              nextYoutubeId,
              nextIsShort
            )
          : { title: '', thumbnailUrl: '' };

      let title = existing.title;
      if (body.title !== undefined) {
        const trimmedTitle = String(body.title || '').trim();
        if (trimmedTitle) {
          title = trimmedTitle;
        } else if (nextSource) {
          title =
            fetchedMeta.title ||
            (nextSource === 'tiktok'
              ? 'فيديو تيك توك'
              : nextSource === 'facebook'
                ? 'فيديو فيسبوك'
                : nextYoutubeId
                  ? `فيديو يوتيوب (${nextYoutubeId})`
                  : '');
          if (!title) {
            return jsonResp({ error: 'عنوان عطل الصيانة مطلوب.' }, 400);
          }
        } else {
          return jsonResp({ error: 'عنوان عطل الصيانة مطلوب.' }, 400);
        }
      }

      const nextSlugBase =
        body.slug !== undefined && String(body.slug || '').trim()
          ? slugifyTitle(String(body.slug), faultId)
          : body.title !== undefined && String(body.title || '').trim() && !existing.slug
            ? slugifyTitle(title, faultId)
            : existing.slug;
      const slug =
        nextSlugBase !== existing.slug
          ? await ensureUniqueSlug(db, nextSlugBase, faultId)
          : existing.slug;

      const summary =
        body.summary !== undefined
          ? String(body.summary || '').trim().slice(0, 500)
          : existing.summary || '';
      const description =
        body.description !== undefined
          ? String(body.description || '').trim().slice(0, 10000)
          : existing.description || '';
      const deviceType =
        body.deviceType !== undefined
          ? String(body.deviceType || '').trim().slice(0, 64) || 'mobile'
          : existing.device_type || 'mobile';
      const brand =
        body.brand !== undefined
          ? String(body.brand || '').trim().slice(0, 64) || 'generic'
          : existing.brand || 'generic';
      const severity =
        body.severity !== undefined
          ? normalizeSeverity(body.severity)
          : normalizeSeverity(existing.severity);

      const prevAutoThumb =
        prevDto.source === 'youtube' && prevDto.youtubeId
          ? buildYouTubeThumbnailUrl(prevDto.youtubeId)
          : '';
      const existingThumb = (existing.thumbnail_url || '').trim();
      const isOldAutoThumb = Boolean(prevAutoThumb && existingThumb === prevAutoThumb);

      if (nextSource === 'tiktok' && fetchedMeta.thumbnailUrl) {
        resolvedDefaultThumb = fetchedMeta.thumbnailUrl;
      }

      let thumbnailUrl: string;
      if (rawThumbInput !== undefined) {
        thumbnailUrl = rawThumbInput || resolvedDefaultThumb;
      } else if (
        hasVideoInput &&
        (nextSource !== prevDto.source ||
          nextSourceId !== prevDto.sourceId ||
          !existingThumb ||
          isOldAutoThumb)
      ) {
        thumbnailUrl = resolvedDefaultThumb;
      } else {
        thumbnailUrl = existingThumb || resolvedDefaultThumb;
      }

      const status =
        body.status !== undefined
          ? normalizeStatus(body.status)
          : normalizeStatus(existing.status);

      const nowIso = new Date().toISOString();
      const ip = getClientIp(request);
      const userAgent = getUserAgent(request);
      const storedSource = nextSource || '';

      await db.batch([
        db
          .prepare(
            `UPDATE maintenance_faults
             SET title = ?,
                 slug = ?,
                 summary = ?,
                 description = ?,
                 device_type = ?,
                 brand = ?,
                 severity = ?,
                 video_url = ?,
                 source = ?,
                 source_id = ?,
                 source_url = ?,
                 thumbnail_url = ?,
                 status = ?,
                 updated_at = ?
             WHERE id = ?`
          )
          .bind(
            title,
            slug,
            summary,
            description,
            deviceType,
            brand,
            severity,
            nextSourceUrl,
            storedSource,
            nextSourceId,
            nextSourceUrl,
            thumbnailUrl,
            status,
            nowIso,
            faultId
          ),
        buildAuditStatement(db, {
          actorUserId: actor.id,
          actorEmail: actor.email,
          action: 'maintenance.update',
          targetType: 'maintenance_fault',
          targetId: faultId,
          details: {
            title,
            slug,
            source: storedSource,
            sourceId: nextSourceId,
            status,
          },
          ip,
          userAgent,
          createdAt: nowIso,
        }),
      ]);

      const updated = await db
        .prepare(
          `SELECT id, title, slug, summary, description, device_type, brand, severity, video_url, source, source_id, source_url, thumbnail_url, status, created_by, created_at, updated_at
           FROM maintenance_faults WHERE id = ? LIMIT 1`
        )
        .bind(faultId)
        .first<MaintenanceFaultRow>();

      return jsonResp({
        ok: true,
        item: updated ? mapRowToDto(updated) : null,
      });
    }

    if (method === 'DELETE') {
      const deletePermCheck = await requirePermission(env, actor, 'maintenance.delete');
      if (deletePermCheck.ok === false) {
        return deletePermCheck.response;
      }

      const delRes = await deleteMaintenanceFaultRecord(db, request, actor, faultId);
      if (delRes.ok === false) {
        return jsonResp({ error: delRes.error }, delRes.status);
      }

      return jsonResp({ ok: true, id: delRes.id });
    }
  }

  return jsonResp({ error: 'Method not allowed' }, 405);
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : String(err);
    console.error('[maintenance] D1/handler error:', err);
    return jsonResp(
      {
        error: 'حدث خطأ أثناء معالجة طلب أعطال الصيانة',
        detail,
      },
      500
    );
  }
}
