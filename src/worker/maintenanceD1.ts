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
import {
  buildDefaultThumbnailUrl,
  extractYouTubeInfo,
  resolveYouTubeTitle,
} from './vulnerabilitiesD1';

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
  thumbnailUrl: string;
  youtubeId: string | null;
  isShort: boolean;
  status: MaintenanceStatus;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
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

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isYouTubeHostUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    return host === 'youtube.com' || host === 'youtu.be' || host === 'youtube-nocookie.com';
  } catch {
    return false;
  }
}

function resolveVideoMetadata(rawVideoUrl: unknown): {
  valid: boolean;
  videoUrl: string;
  youtubeId: string | null;
  isShort: boolean;
  defaultThumb: string;
} {
  const raw = typeof rawVideoUrl === 'string' ? rawVideoUrl.trim() : '';
  if (!raw) {
    return {
      valid: true,
      videoUrl: '',
      youtubeId: null,
      isShort: false,
      defaultThumb: '',
    };
  }

  const yt = extractYouTubeInfo(raw);
  if (yt.id) {
    const canonical = yt.detectedShort
      ? `https://www.youtube.com/shorts/${encodeURIComponent(yt.id)}`
      : `https://www.youtube.com/watch?v=${encodeURIComponent(yt.id)}`;
    return {
      valid: true,
      videoUrl: canonical,
      youtubeId: yt.id,
      isShort: yt.detectedShort,
      defaultThumb: buildDefaultThumbnailUrl(yt.id),
    };
  }

  // Reject malformed YouTube URLs explicitly instead of treating them as direct video URLs
  if (isYouTubeHostUrl(raw)) {
    return {
      valid: false,
      videoUrl: '',
      youtubeId: null,
      isShort: false,
      defaultThumb: '',
    };
  }

  if (isSafeHttpUrl(raw)) {
    return {
      valid: true,
      videoUrl: raw,
      youtubeId: null,
      isShort: false,
      defaultThumb: '',
    };
  }

  return {
    valid: false,
    videoUrl: '',
    youtubeId: null,
    isShort: false,
    defaultThumb: '',
  };
}

async function findDuplicateMaintenanceVideo(
  db: NonNullable<AuthD1Env['DB']>,
  videoMeta: { videoUrl: string; youtubeId: string | null },
  excludeId?: string
): Promise<boolean> {
  if (!videoMeta.videoUrl) return false;
  const candidates = new Set<string>([videoMeta.videoUrl]);
  if (videoMeta.youtubeId) {
    const encoded = encodeURIComponent(videoMeta.youtubeId);
    candidates.add(`https://www.youtube.com/watch?v=${encoded}`);
    candidates.add(`https://www.youtube.com/shorts/${encoded}`);
  }
  const candidateList = Array.from(candidates);
  const placeholders = candidateList.map(() => '?').join(', ');
  const sql = excludeId
    ? `SELECT id FROM maintenance_faults WHERE video_url IN (${placeholders}) AND id != ? LIMIT 1`
    : `SELECT id FROM maintenance_faults WHERE video_url IN (${placeholders}) LIMIT 1`;
  const row = await db
    .prepare(sql)
    .bind(...(excludeId ? [...candidateList, excludeId] : candidateList))
    .first<{ id: string }>();
  return Boolean(row);
}

function mapRowToDto(row: MaintenanceFaultRow): MaintenanceFaultDto {
  const videoUrl = (row.video_url || '').trim();
  const yt = videoUrl ? extractYouTubeInfo(videoUrl) : { id: null, detectedShort: false };
  const rawThumb = (row.thumbnail_url || '').trim();
  const thumbnailUrl = rawThumb || (yt.id ? buildDefaultThumbnailUrl(yt.id) : '');

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    summary: (row.summary || '').trim(),
    description: (row.description || '').trim(),
    deviceType: (row.device_type || 'mobile').trim(),
    brand: (row.brand || 'generic').trim(),
    severity: normalizeSeverity(row.severity),
    videoUrl,
    thumbnailUrl,
    youtubeId: yt.id,
    isShort: yt.detectedShort,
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
          `SELECT id, title, slug, summary, '' AS description, device_type, brand, severity, video_url, thumbnail_url, status, created_by, created_at, updated_at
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
    if (!env?.DB) {
      return jsonResp({ error: 'العطل غير موجود.' }, 404);
    }

    const rawSlug = decodeURIComponent(publicSlugMatch[1]).trim();
    if (!rawSlug) {
      return jsonResp({ error: 'العطل غير موجود.' }, 404);
    }

    const row = await env.DB.prepare(
      `SELECT id, title, slug, summary, description, device_type, brand, severity, video_url, thumbnail_url, status, created_by, created_at, updated_at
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
          `SELECT id, title, slug, summary, '' AS description, device_type, brand, severity, video_url, thumbnail_url, status, created_by, created_at, updated_at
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
    const videoMeta = resolveVideoMetadata(body.videoUrl ?? body.youtubeUrl);

    if (!videoMeta.valid) {
      return jsonResp(
        { error: 'رابط الفيديو غير صالح. أدخل رابط يوتيوب صحيح أو رابط فيديو مباشر (http/https).' },
        400
      );
    }

    if (videoMeta.videoUrl) {
      const isDuplicate = await findDuplicateMaintenanceVideo(db, videoMeta);
      if (isDuplicate) {
        return jsonResp({ error: 'الرابط ده متسجل بالفعل' }, 409);
      }
    }

    const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
    let title = rawTitle;
    if (!title && videoMeta.youtubeId) {
      title = await resolveYouTubeTitle(
        body.videoUrl ?? body.youtubeUrl,
        videoMeta.youtubeId,
        videoMeta.isShort
      );
    }

    if (!title && !videoMeta.youtubeId) {
      return jsonResp(
        { error: 'يرجى إدخال عنوان عطل الصيانة أو رابط يوتيوب لجلب العنوان تلقائيًا.' },
        400
      );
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

    const rawThumb =
      typeof body.thumbnailUrl === 'string' ? body.thumbnailUrl.trim() : '';
    if (rawThumb && !isSafeHttpUrl(rawThumb)) {
      return jsonResp({ error: 'رابط الصورة المصغرة غير صالح.' }, 400);
    }
    const thumbnailUrl = rawThumb || videoMeta.defaultThumb;

    const status = normalizeStatus(body.status);
    const nowIso = new Date().toISOString();
    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);

    const stmts: D1PreparedStatement[] = [
      db
        .prepare(
          `INSERT INTO maintenance_faults
            (id, title, slug, summary, description, device_type, brand, severity, video_url, thumbnail_url, status, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
          videoMeta.videoUrl,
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
        details: { title, slug, brand, deviceType, severity, status },
        ip,
        userAgent,
        createdAt: nowIso,
      }),
    ];

    await db.batch(stmts);

    const created = await db
      .prepare(
        `SELECT id, title, slug, summary, description, device_type, brand, severity, video_url, thumbnail_url, status, created_by, created_at, updated_at
         FROM maintenance_faults WHERE id = ? LIMIT 1`
      )
      .bind(id)
      .first<MaintenanceFaultRow>();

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
              device_type: deviceType,
              brand,
              severity,
              video_url: videoMeta.videoUrl,
              thumbnail_url: thumbnailUrl,
              status,
              created_by: String(actor.id),
              created_at: nowIso,
              updated_at: nowIso,
            }),
      },
      201
    );
  }

  // Single item operations: GET / PUT / PATCH / DELETE /api/admin/maintenance/:id
  if (adminItemMatch) {
    const faultId = decodeURIComponent(adminItemMatch[1]).trim();
    if (!faultId) {
      return jsonResp({ error: 'عطل الصيانة غير موجود.' }, 404);
    }

    const existing = await db
      .prepare(
        `SELECT id, title, slug, summary, description, device_type, brand, severity, video_url, thumbnail_url, status, created_by, created_at, updated_at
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
      const hasVideoInput = body.videoUrl !== undefined || body.youtubeUrl !== undefined;
      const rawVideoInput = hasVideoInput
        ? body.videoUrl ?? body.youtubeUrl
        : existing.video_url || '';

      const videoMeta = resolveVideoMetadata(rawVideoInput);
      if (!videoMeta.valid) {
        return jsonResp(
          { error: 'رابط الفيديو غير صالح. أدخل رابط يوتيوب صحيح أو رابط فيديو مباشر (http/https).' },
          400
        );
      }

      if (hasVideoInput && videoMeta.videoUrl) {
        const isDuplicate = await findDuplicateMaintenanceVideo(db, videoMeta, faultId);
        if (isDuplicate) {
          return jsonResp({ error: 'الرابط ده متسجل بالفعل' }, 409);
        }
      }

      let title = existing.title;
      if (body.title !== undefined) {
        const trimmedTitle = String(body.title || '').trim();
        if (trimmedTitle) {
          title = trimmedTitle;
        } else if (videoMeta.youtubeId) {
          title = await resolveYouTubeTitle(
            rawVideoInput,
            videoMeta.youtubeId,
            videoMeta.isShort
          );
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

      const prevYt = existing.video_url
        ? extractYouTubeInfo(existing.video_url).id
        : null;
      const prevAutoThumb = prevYt ? buildDefaultThumbnailUrl(prevYt) : '';
      const existingThumb = (existing.thumbnail_url || '').trim();

      let thumbnailUrl: string;
      if (body.thumbnailUrl !== undefined) {
        const rawThumb = String(body.thumbnailUrl || '').trim();
        if (rawThumb && !isSafeHttpUrl(rawThumb)) {
          return jsonResp({ error: 'رابط الصورة المصغرة غير صالح.' }, 400);
        }
        thumbnailUrl = rawThumb || videoMeta.defaultThumb;
      } else if (
        hasVideoInput &&
        (!existingThumb || (prevAutoThumb && existingThumb === prevAutoThumb))
      ) {
        thumbnailUrl = videoMeta.defaultThumb;
      } else {
        thumbnailUrl = existingThumb || videoMeta.defaultThumb;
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
            `UPDATE maintenance_faults
             SET title = ?,
                 slug = ?,
                 summary = ?,
                 description = ?,
                 device_type = ?,
                 brand = ?,
                 severity = ?,
                 video_url = ?,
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
            videoMeta.videoUrl,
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
          details: { title, slug, status },
          ip,
          userAgent,
          createdAt: nowIso,
        }),
      ]);

      const updated = await db
        .prepare(
          `SELECT id, title, slug, summary, description, device_type, brand, severity, video_url, thumbnail_url, status, created_by, created_at, updated_at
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

      const nowIso = new Date().toISOString();
      const ip = getClientIp(request);
      const userAgent = getUserAgent(request);

      await db.batch([
        db.prepare('DELETE FROM maintenance_faults WHERE id = ?').bind(faultId),
        buildAuditStatement(db, {
          actorUserId: actor.id,
          actorEmail: actor.email,
          action: 'maintenance.delete',
          targetType: 'maintenance_fault',
          targetId: faultId,
          details: { title: existing.title, slug: existing.slug },
          ip,
          userAgent,
          createdAt: nowIso,
        }),
      ]);

      return jsonResp({ ok: true, id: faultId });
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
