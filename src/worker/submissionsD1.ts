import {
  type AuthD1Env,
  type D1Database,
  authenticateD1Session,
  buildAuditStatement,
  getClientIp,
  getUserAgent,
  jsonResp,
  requirePermission,
  verifySameOrigin,
} from './authD1';
import {
  createMaintenanceFaultRecord,
  deleteMaintenanceFaultRecord,
} from './maintenanceD1';
import {
  checkRateLimit,
  ensureAccountsSchema,
  peekRateLimit,
  rateLimitExceededResponse,
} from './rateLimitD1';
import {
  fetchPlatformMetadata,
  resolveVideoSourceOnServer,
} from './videoMetadataD1';
import { ensureVideoPermissionsCatalog } from './videoSchemaD1';
import {
  createVulnerabilityVideoRecord,
  deleteVulnerabilityVideoRecord,
} from './vulnerabilitiesD1';

export type SubmissionSection = 'vulnerabilities' | 'maintenance';
export type SubmissionStatus = 'pending' | 'approved' | 'rejected';

export interface UserSubmissionRow {
  id: string;
  user_id: string;
  section: SubmissionSection;
  source: 'youtube' | 'tiktok' | 'facebook';
  source_id: string;
  source_url: string;
  title: string;
  notes: string;
  status: SubmissionStatus;
  reject_reason: string;
  published_id: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
  delete_note?: string | null;
  submitter_name?: string | null;
  submitter_username?: string | null;
  submitter_email?: string | null;
  submitter_moderation_flag?: string | null;
  submitter_exists?: number | null;
}

export interface UserSubmissionDto {
  id: string;
  userId: string;
  section: SubmissionSection;
  source: 'youtube' | 'tiktok' | 'facebook';
  sourceId: string;
  sourceUrl: string;
  title: string;
  notes: string;
  status: SubmissionStatus;
  rejectReason: string;
  publishedId: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  submitterName?: string | null;
  submitterUsername?: string | null;
  submitterEmail?: string | null;
  submitterModerationFlag?: string | null;
  submitterDeleted?: boolean;
}

const SUBMISSIONS_SCHEMA_READY = new WeakSet<D1Database>();
const SUBMISSIONS_SCHEMA_INFLIGHT = new WeakMap<D1Database, Promise<void>>();

export async function ensureSubmissionsSchema(db: D1Database): Promise<void> {
  if (SUBMISSIONS_SCHEMA_READY.has(db)) return;
  const inflight = SUBMISSIONS_SCHEMA_INFLIGHT.get(db);
  if (inflight) {
    await inflight;
    return;
  }

  const task = (async () => {
    try {
      await ensureAccountsSchema(db).catch(() => undefined);
      await ensureVideoPermissionsCatalog(db).catch(() => undefined);

      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS user_submissions (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            section TEXT NOT NULL CHECK (section IN ('vulnerabilities', 'maintenance')),
            source TEXT NOT NULL CHECK (source IN ('youtube', 'tiktok', 'facebook')),
            source_id TEXT NOT NULL DEFAULT '',
            source_url TEXT NOT NULL,
            title TEXT NOT NULL,
            notes TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
            reject_reason TEXT NOT NULL DEFAULT '',
            published_id TEXT NOT NULL DEFAULT '',
            reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
            reviewed_at TEXT,
            created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
            updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
            deleted_at TEXT,
            delete_note TEXT
          )`
        )
        .run();

      const subPragma = await db
        .prepare('PRAGMA table_info(user_submissions)')
        .all<{ name: string }>()
        .catch(() => ({ results: [] as Array<{ name: string }> }));
      const subCols = new Set(
        (subPragma.results || []).map((c) => String(c.name || '').toLowerCase())
      );
      if (subCols.size > 0) {
        if (!subCols.has('deleted_at')) {
          await db
            .prepare('ALTER TABLE user_submissions ADD COLUMN deleted_at TEXT')
            .run()
            .catch(() => undefined);
        }
        if (!subCols.has('delete_note')) {
          await db
            .prepare('ALTER TABLE user_submissions ADD COLUMN delete_note TEXT')
            .run()
            .catch(() => undefined);
        }
      }

      await db
        .prepare(
          'CREATE INDEX IF NOT EXISTS idx_submissions_status_created ON user_submissions(status, created_at DESC)'
        )
        .run()
        .catch(() => undefined);
      await db
        .prepare(
          'CREATE INDEX IF NOT EXISTS idx_submissions_user_created ON user_submissions(user_id, created_at DESC)'
        )
        .run()
        .catch(() => undefined);
      await db
        .prepare(
          'CREATE INDEX IF NOT EXISTS idx_submissions_source ON user_submissions(source, source_id)'
        )
        .run()
        .catch(() => undefined);
      await db
        .prepare(
          'CREATE INDEX IF NOT EXISTS idx_submissions_deleted_at ON user_submissions(deleted_at)'
        )
        .run()
        .catch(() => undefined);

      SUBMISSIONS_SCHEMA_READY.add(db);
    } finally {
      SUBMISSIONS_SCHEMA_INFLIGHT.delete(db);
    }
  })();

  SUBMISSIONS_SCHEMA_INFLIGHT.set(db, task);
  await task;
}

function mapSubmissionRowToDto(row: UserSubmissionRow): UserSubmissionDto {
  const isDeletedUser =
    row.submitter_exists !== undefined && Number(row.submitter_exists) === 0;
  return {
    id: row.id,
    userId: String(row.user_id),
    section: row.section,
    source: row.source,
    sourceId: row.source_id || '',
    sourceUrl: row.source_url,
    title: row.title,
    notes: row.notes || '',
    status: row.status,
    rejectReason: row.reject_reason || '',
    publishedId: row.published_id || '',
    reviewedBy: row.reviewed_by ?? null,
    reviewedAt: row.reviewed_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...(row.submitter_name !== undefined
      ? {
          submitterName: isDeletedUser
            ? 'مستخدم محذوف'
            : row.submitter_name ?? null,
        }
      : {}),
    ...(row.submitter_username !== undefined
      ? {
          submitterUsername: isDeletedUser
            ? null
            : row.submitter_username ?? null,
        }
      : {}),
    ...(row.submitter_email !== undefined
      ? {
          submitterEmail: isDeletedUser ? null : row.submitter_email ?? null,
        }
      : {}),
    ...(row.submitter_moderation_flag !== undefined
      ? {
          submitterModerationFlag: isDeletedUser
            ? null
            : row.submitter_moderation_flag ?? null,
        }
      : {}),
    ...(isDeletedUser ? { submitterDeleted: true } : {}),
  };
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export async function handleSubmissionsApi(
  request: Request,
  env?: AuthD1Env
): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  const isUserSubmit = path === '/api/submissions';
  const isUserMine = path === '/api/submissions/mine';
  const isAdminList = path === '/api/admin/submissions';
  const approveMatch = path.match(/^\/api\/admin\/submissions\/([^/]+)\/approve$/);
  const rejectMatch = path.match(/^\/api\/admin\/submissions\/([^/]+)\/reject$/);
  const deleteMatch = path.match(/^\/api\/admin\/submissions\/([^/]+)$/);

  if (
    !isUserSubmit &&
    !isUserMine &&
    !isAdminList &&
    !approveMatch &&
    !rejectMatch &&
    !deleteMatch
  ) {
    return null;
  }

  if (method !== 'GET' && method !== 'HEAD') {
    if (!verifySameOrigin(request, env)) {
      return jsonResp(
        { error: 'طلب غير مصرح به: مصدر الطلب غير مطابق للموقع' },
        403
      );
    }
  }

  if (!env?.DB) {
    return jsonResp(
      { error: 'قاعدة البيانات مش مربوطة', dbConfigured: false },
      503
    );
  }

  const db = env.DB;
  await ensureSubmissionsSchema(db);

  const authSession = await authenticateD1Session(request, env);
  if (!authSession) {
    return jsonResp({ error: 'يجب تسجيل الدخول للمتابعة' }, 401);
  }
  const actor = authSession.user;

  // POST /api/submissions
  if (isUserSubmit && method === 'POST') {
    if (actor.moderation_flag === 'muted') {
      return jsonResp(
        { error: 'حسابك مكتوم حالياً ولا يمكنه إرسال روابط جديدة.' },
        403
      );
    }

    const submitRateKey = `submit:user:${String(actor.id)}`;
    const preRate = await peekRateLimit(db, submitRateKey, 5);
    if (!preRate.allowed) {
      return rateLimitExceededResponse(
        preRate.retryAfter,
        'تم تجاوز الحد المسموح لتقديم الروابط (5 روابط في الساعة). حاول لاحقاً.'
      );
    }

    const body = await readJsonBody(request);
    const rawSection =
      typeof body.section === 'string' ? body.section.trim().toLowerCase() : '';
    if (rawSection !== 'vulnerabilities' && rawSection !== 'maintenance') {
      return jsonResp(
        { error: 'يرجى اختيار القسم الصحيح (الثغرات أو أعطال الصيانة).' },
        400
      );
    }
    const section: SubmissionSection = rawSection;

    const rawUrl = body.videoUrl ?? body.sourceUrl ?? body.url;
    const resolved = await resolveVideoSourceOnServer(rawUrl, false);
    if (!resolved.valid || !resolved.source || !resolved.sourceUrl) {
      return jsonResp(
        {
          error:
            resolved.error ||
            'يرجى إدخال رابط فيديو صحيح من يوتيوب أو تيك توك أو فيسبوك.',
        },
        400
      );
    }

    const rawTitle =
      typeof body.title === 'string' ? body.title.trim().slice(0, 240) : '';
    if (
      (resolved.source === 'tiktok' || resolved.source === 'facebook') &&
      rawTitle.length < 3
    ) {
      return jsonResp(
        { error: 'العنوان مطلوب (3 أحرف على الأقل) لروابط تيك توك وفيسبوك.' },
        400
      );
    }

    const rate = await checkRateLimit(db, submitRateKey, 5, 3600);
    if (!rate.allowed) {
      return rateLimitExceededResponse(
        rate.retryAfter,
        'تم تجاوز الحد المسموح لتقديم الروابط (5 روابط في الساعة). حاول لاحقاً.'
      );
    }

    let finalTitle = rawTitle;
    if (!finalTitle && resolved.source === 'youtube') {
      const meta = await fetchPlatformMetadata(
        'youtube',
        resolved.sourceUrl,
        resolved.youtubeId,
        resolved.isShort
      );
      finalTitle =
        meta.title ||
        (resolved.youtubeId ? `فيديو يوتيوب (${resolved.youtubeId})` : 'فيديو يوتيوب');
    }

    const notes =
      typeof body.notes === 'string' ? body.notes.trim().slice(0, 1500) : '';

    // Check duplicate against existing active pending submission or target section table
    const duplicatePending = await db
      .prepare(
        `SELECT id FROM user_submissions
         WHERE status = 'pending'
           AND deleted_at IS NULL
           AND section = ?
           AND (
             (source = ? AND TRIM(COALESCE(source_id, '')) != '' AND source_id = ?)
             OR source_url = ?
           )
         LIMIT 1`
      )
      .bind(section, resolved.source, resolved.sourceId, resolved.sourceUrl)
      .first<{ id: string }>();

    if (duplicatePending) {
      return jsonResp(
        { error: 'هذا الرابط موجود بالفعل في قائمة المراجعة لهذا القسم.' },
        409
      );
    }

    const duplicatePublished =
      section === 'vulnerabilities'
        ? await db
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
            .first<{ id: string }>()
            .catch(() => null)
        : await db
            .prepare(
              `SELECT id FROM maintenance_faults
               WHERE (source = ? AND TRIM(COALESCE(source_id, '')) != '' AND source_id = ?)
                  OR (TRIM(COALESCE(source_url, '')) != '' AND source_url = ?)
               LIMIT 1`
            )
            .bind(resolved.source, resolved.sourceId, resolved.sourceUrl)
            .first<{ id: string }>()
            .catch(() => null);

    if (duplicatePublished) {
      return jsonResp(
        { error: 'هذا الرابط منشور بالفعل في القسم المختار.' },
        409
      );
    }

    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);

    await db.batch([
      db
        .prepare(
          `INSERT INTO user_submissions
            (id, user_id, section, source, source_id, source_url, title, notes, status, reject_reason, published_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', '', '', ?, ?)`
        )
        .bind(
          id,
          String(actor.id),
          section,
          resolved.source,
          resolved.sourceId,
          resolved.sourceUrl,
          finalTitle,
          notes,
          nowIso,
          nowIso
        ),
      db
        .prepare(
          'UPDATE users SET submission_count = COALESCE(submission_count, 0) + 1, updated_at = ? WHERE id = ? OR CAST(id AS TEXT) = ?'
        )
        .bind(nowIso, actor.id, String(actor.id)),
      buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: 'submission.create',
        targetType: 'submission',
        targetId: id,
        details: {
          section,
          source: resolved.source,
          sourceId: resolved.sourceId,
          title: finalTitle,
        },
        ip,
        userAgent,
        createdAt: nowIso,
      }),
    ]);

    return jsonResp(
      {
        ok: true,
        submission: mapSubmissionRowToDto({
          id,
          user_id: String(actor.id),
          section,
          source: resolved.source,
          source_id: resolved.sourceId,
          source_url: resolved.sourceUrl,
          title: finalTitle,
          notes,
          status: 'pending',
          reject_reason: '',
          published_id: '',
          reviewed_by: null,
          reviewed_at: null,
          created_at: nowIso,
          updated_at: nowIso,
        }),
      },
      201
    );
  }

  // GET /api/submissions/mine
  if (isUserMine && method === 'GET') {
    const res = await db
      .prepare(
        `SELECT id, user_id, section, source, source_id, source_url, title, notes, status, reject_reason, published_id, reviewed_by, reviewed_at, created_at, updated_at
         FROM user_submissions
         WHERE (user_id = ? OR CAST(user_id AS TEXT) = ?) AND deleted_at IS NULL
         ORDER BY created_at DESC
         LIMIT 100`
      )
      .bind(actor.id, String(actor.id))
      .all<UserSubmissionRow>();

    return jsonResp({
      items: (res.results || []).map(mapSubmissionRowToDto),
    });
  }

  // Admin Review Routes require submissions.manage permission
  const permCheck = await requirePermission(env, actor, 'submissions.manage');
  if (permCheck.ok === false) {
    return permCheck.response;
  }

  // GET /api/admin/submissions?status=pending|approved|rejected|all&page=1&limit=20
  if (isAdminList && method === 'GET') {
    const statusParam = (url.searchParams.get('status') || 'pending')
      .trim()
      .toLowerCase();
    const pageRaw = Number(url.searchParams.get('page') || 1);
    const limitRaw = Number(url.searchParams.get('limit') || 20);
    const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
    const limit =
      Number.isFinite(limitRaw) && limitRaw >= 1
        ? Math.min(100, Math.floor(limitRaw))
        : 20;
    const offset = (page - 1) * limit;

    const validStatus =
      statusParam === 'pending' ||
      statusParam === 'approved' ||
      statusParam === 'rejected';
    const whereSql = validStatus
      ? 'WHERE s.deleted_at IS NULL AND s.status = ?'
      : 'WHERE s.deleted_at IS NULL';
    const bindings = validStatus ? [statusParam] : [];

    const [countRow, rows] = await Promise.all([
      db
        .prepare(`SELECT COUNT(*) AS cnt FROM user_submissions s ${whereSql}`)
        .bind(...bindings)
        .first<{ cnt: number }>(),
      db
        .prepare(
          `SELECT
             s.id, s.user_id, s.section, s.source, s.source_id, s.source_url,
             s.title, s.notes, s.status, s.reject_reason, s.published_id,
             s.reviewed_by, s.reviewed_at, s.created_at, s.updated_at,
             (CASE WHEN u.id IS NOT NULL THEN 1 ELSE 0 END) AS submitter_exists,
             u.name AS submitter_name,
             u.username AS submitter_username,
             u.email AS submitter_email,
             u.moderation_flag AS submitter_moderation_flag
           FROM user_submissions s
           LEFT JOIN users u ON CAST(u.id AS TEXT) = CAST(s.user_id AS TEXT)
           ${whereSql}
           ORDER BY
             CASE s.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
             s.created_at DESC
           LIMIT ? OFFSET ?`
        )
        .bind(...bindings, limit, offset)
        .all<UserSubmissionRow>(),
    ]);

    const total = Number(countRow?.cnt || 0);
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return jsonResp({
      items: (rows.results || []).map(mapSubmissionRowToDto),
      total,
      page,
      limit,
      totalPages,
    });
  }

  // POST /api/admin/submissions/:id/approve
  if (approveMatch && method === 'POST') {
    const subId = decodeURIComponent(approveMatch[1]).trim();
    if (!subId) {
      return jsonResp({ error: 'التقديم غير موجود.' }, 404);
    }

    const sub = await db
      .prepare(
        `SELECT id, user_id, section, source, source_id, source_url, title, notes, status, reject_reason, published_id, reviewed_by, reviewed_at, created_at, updated_at
         FROM user_submissions WHERE id = ? AND deleted_at IS NULL LIMIT 1`
      )
      .bind(subId)
      .first<UserSubmissionRow>();

    if (!sub) {
      return jsonResp({ error: 'التقديم غير موجود.' }, 404);
    }
    if (sub.status !== 'pending') {
      return jsonResp({ error: 'تمت مراجعة هذا التقديم بالفعل.' }, 409);
    }

    const body = await readJsonBody(request);
    const overrideTitle =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 240)
        : sub.title;
    const overrideNotes =
      typeof body.notes === 'string' ? body.notes.trim().slice(0, 1500) : sub.notes;

    let publishedId = '';
    if (sub.section === 'vulnerabilities') {
      const pubRes = await createVulnerabilityVideoRecord(db, request, actor, {
        videoUrl: sub.source_url,
        title: overrideTitle,
        category: typeof body.category === 'string' ? body.category : 'android',
        brand: typeof body.brand === 'string' ? body.brand : 'generic',
        kind: typeof body.kind === 'string' ? body.kind : 'frp_bypass',
        lang: typeof body.lang === 'string' ? body.lang : 'ar',
        isPublished: true,
      });
      if (pubRes.ok === false) {
        return jsonResp({ error: pubRes.error }, pubRes.status);
      }
      publishedId = pubRes.video.id;
    } else {
      const pubRes = await createMaintenanceFaultRecord(db, request, actor, {
        videoUrl: sub.source_url,
        title: overrideTitle,
        summary: overrideNotes.slice(0, 500),
        description: overrideNotes,
        deviceType: typeof body.deviceType === 'string' ? body.deviceType : 'mobile',
        brand: typeof body.brand === 'string' ? body.brand : 'generic',
        severity: typeof body.severity === 'string' ? body.severity : 'medium',
        status: 'published',
      });
      if (pubRes.ok === false) {
        return jsonResp({ error: pubRes.error }, pubRes.status);
      }
      publishedId = pubRes.item.id;
    }

    const nowIso = new Date().toISOString();
    await db.batch([
      db
        .prepare(
          `UPDATE user_submissions
           SET status = 'approved', title = ?, published_id = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ?
           WHERE id = ? AND status = 'pending'`
        )
        .bind(
          overrideTitle,
          publishedId,
          String(actor.id),
          nowIso,
          nowIso,
          sub.id
        ),
      buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: 'submission.approve',
        targetType: 'submission',
        targetId: sub.id,
        details: {
          section: sub.section,
          source: sub.source,
          publishedId,
          submitterUserId: sub.user_id,
        },
        ip: getClientIp(request),
        userAgent: getUserAgent(request),
        createdAt: nowIso,
      }),
    ]);

    return jsonResp({
      ok: true,
      publishedId,
      submission: mapSubmissionRowToDto({
        ...sub,
        title: overrideTitle,
        status: 'approved',
        published_id: publishedId,
        reviewed_by: String(actor.id),
        reviewed_at: nowIso,
        updated_at: nowIso,
      }),
    });
  }

  // POST /api/admin/submissions/:id/reject
  if (rejectMatch && method === 'POST') {
    const subId = decodeURIComponent(rejectMatch[1]).trim();
    if (!subId) {
      return jsonResp({ error: 'التقديم غير موجود.' }, 404);
    }

    const body = await readJsonBody(request);
    const reason =
      typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) : '';
    if (reason.length < 3) {
      return jsonResp(
        { error: 'يرجى كتابة سبب الرفض (3 أحرف على الأقل).' },
        400
      );
    }

    const sub = await db
      .prepare(
        `SELECT id, user_id, section, source, source_id, source_url, title, notes, status, reject_reason, published_id, reviewed_by, reviewed_at, created_at, updated_at
         FROM user_submissions WHERE id = ? AND deleted_at IS NULL LIMIT 1`
      )
      .bind(subId)
      .first<UserSubmissionRow>();

    if (!sub) {
      return jsonResp({ error: 'التقديم غير موجود.' }, 404);
    }
    if (sub.status !== 'pending') {
      return jsonResp({ error: 'تمت مراجعة هذا التقديم بالفعل.' }, 409);
    }

    const nowIso = new Date().toISOString();
    await db.batch([
      db
        .prepare(
          `UPDATE user_submissions
           SET status = 'rejected', reject_reason = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ?
           WHERE id = ? AND status = 'pending' AND deleted_at IS NULL`
        )
        .bind(reason, String(actor.id), nowIso, nowIso, sub.id),
      buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: 'submission.reject',
        targetType: 'submission',
        targetId: sub.id,
        details: {
          section: sub.section,
          reason,
          submitterUserId: sub.user_id,
        },
        ip: getClientIp(request),
        userAgent: getUserAgent(request),
        createdAt: nowIso,
      }),
    ]);

    return jsonResp({
      ok: true,
      submission: mapSubmissionRowToDto({
        ...sub,
        status: 'rejected',
        reject_reason: reason,
        reviewed_by: String(actor.id),
        reviewed_at: nowIso,
        updated_at: nowIso,
      }),
    });
  }

  // DELETE /api/admin/submissions/:id
  if (deleteMatch && method === 'DELETE') {
    const subId = decodeURIComponent(deleteMatch[1]).trim();
    if (!subId) {
      return jsonResp({ error: 'التقديم غير موجود.' }, 404);
    }

    const sub = await db
      .prepare(
        `SELECT id, user_id, section, source, source_id, source_url, title, notes, status, reject_reason, published_id, reviewed_by, reviewed_at, created_at, updated_at
         FROM user_submissions WHERE id = ? AND deleted_at IS NULL LIMIT 1`
      )
      .bind(subId)
      .first<UserSubmissionRow>();

    if (!sub) {
      return jsonResp({ error: 'التقديم غير موجود أو تم حذفه بالفعل.' }, 404);
    }

    const body = await readJsonBody(request);
    const keepPublished =
      typeof body.keepPublished === 'boolean' ? body.keepPublished : true;
    const rawNote =
      typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '';

    let publishedDeleted = false;
    let finalDeleteNote = rawNote;

    if (sub.status === 'approved' && sub.published_id) {
      if (!keepPublished) {
        const delRes =
          sub.section === 'vulnerabilities'
            ? await deleteVulnerabilityVideoRecord(
                db,
                request,
                actor,
                sub.published_id
              )
            : await deleteMaintenanceFaultRecord(
                db,
                request,
                actor,
                sub.published_id
              );

        if (delRes.ok) {
          publishedDeleted = true;
        } else if (delRes.status !== 404) {
          return jsonResp({ error: delRes.error }, delRes.status);
        }
      } else {
        const keptInfo = `تم الإبقاء على الفيديو المنشور (${sub.published_id})`;
        finalDeleteNote = rawNote ? `${rawNote} — ${keptInfo}` : keptInfo;
      }
    }

    const nowIso = new Date().toISOString();
    await db.batch([
      db
        .prepare(
          `UPDATE user_submissions
           SET deleted_at = ?, delete_note = ?, updated_at = ?
           WHERE id = ? AND deleted_at IS NULL`
        )
        .bind(nowIso, finalDeleteNote, nowIso, sub.id),
      buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: 'submission.delete',
        targetType: 'submission',
        targetId: sub.id,
        details: {
          section: sub.section,
          previousStatus: sub.status,
          publishedId: sub.published_id || null,
          keepPublished,
          publishedDeleted,
          note: finalDeleteNote,
          submitterUserId: sub.user_id,
        },
        ip: getClientIp(request),
        userAgent: getUserAgent(request),
        createdAt: nowIso,
      }),
    ]);

    return jsonResp({
      ok: true,
      id: sub.id,
      publishedId: sub.published_id || null,
      keepPublished,
      publishedDeleted,
      deletedAt: nowIso,
      deleteNote: finalDeleteNote,
    });
  }

  return jsonResp({ error: 'Method not allowed' }, 405);
}
