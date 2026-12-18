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
  checkRateLimit,
  ensureAccountsSchema,
  peekRateLimit,
  rateLimitExceededResponse,
} from './rateLimitD1';
import { ensureVideoPermissionsCatalog } from './videoSchemaD1';

export type CommentVideoSource = 'youtube' | 'tiktok' | 'facebook' | 'mp4';
export type CommentStatus = 'visible' | 'hidden' | 'deleted';

export interface CommentRow {
  id: string;
  video_source: CommentVideoSource;
  video_id: string;
  user_id: string;
  body: string;
  status: CommentStatus;
  created_at: string;
  updated_at: string;
  author_name?: string | null;
  author_username?: string | null;
  author_email?: string | null;
  author_moderation_flag?: string | null;
  author_deleted?: number | null;
}

export interface VideoCommentDto {
  id: string;
  videoSource: CommentVideoSource;
  videoId: string;
  userId: string;
  body: string;
  status: CommentStatus;
  createdAt: string;
  updatedAt: string;
  authorName: string;
  authorUsername: string | null;
  authorEmail?: string | null;
  authorModerationFlag?: string | null;
  authorDeleted?: boolean;
}

const VALID_SOURCES = new Set<CommentVideoSource>([
  'youtube',
  'tiktok',
  'facebook',
  'mp4',
]);

const COMMENTS_SCHEMA_READY = new WeakSet<D1Database>();
const COMMENTS_SCHEMA_INFLIGHT = new WeakMap<D1Database, Promise<void>>();

export async function ensureCommentsSchema(db: D1Database): Promise<void> {
  if (COMMENTS_SCHEMA_READY.has(db)) return;
  const inflight = COMMENTS_SCHEMA_INFLIGHT.get(db);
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
          `CREATE TABLE IF NOT EXISTS comments (
            id TEXT PRIMARY KEY,
            video_source TEXT NOT NULL CHECK (video_source IN ('youtube', 'tiktok', 'facebook', 'mp4')),
            video_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            body TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'hidden', 'deleted')),
            created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
            updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
            author_deleted INTEGER NOT NULL DEFAULT 0
          )`
        )
        .run();

      const cPragma = await db
        .prepare('PRAGMA table_info(comments)')
        .all<{ name: string }>()
        .catch(() => ({ results: [] as Array<{ name: string }> }));
      const cCols = new Set(
        (cPragma.results || []).map((c) => String(c.name || '').toLowerCase())
      );
      if (cCols.size > 0 && !cCols.has('author_deleted')) {
        await db
          .prepare('ALTER TABLE comments ADD COLUMN author_deleted INTEGER NOT NULL DEFAULT 0')
          .run()
          .catch(() => undefined);
      }

      await db
        .prepare(
          'CREATE INDEX IF NOT EXISTS idx_comments_video ON comments(video_source, video_id, status, created_at DESC)'
        )
        .run()
        .catch(() => undefined);
      await db
        .prepare(
          'CREATE INDEX IF NOT EXISTS idx_comments_user ON comments(user_id, created_at DESC)'
        )
        .run()
        .catch(() => undefined);

      COMMENTS_SCHEMA_READY.add(db);
    } finally {
      COMMENTS_SCHEMA_INFLIGHT.delete(db);
    }
  })();

  COMMENTS_SCHEMA_INFLIGHT.set(db, task);
  await task;
}

function normalizeCommentSource(raw: unknown): CommentVideoSource | null {
  if (typeof raw !== 'string') return null;
  const val = raw.trim().toLowerCase() as CommentVideoSource;
  return VALID_SOURCES.has(val) ? val : null;
}

function normalizeVideoId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, 160);
}

function sanitizeCommentBody(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  // Strip ASCII control characters except newlines/tabs, collapse excessive blank lines
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

function mapCommentRowToDto(
  row: CommentRow,
  includeAdminFields = false
): VideoCommentDto {
  const isDeletedAuthor = Boolean(row.author_deleted);
  const dto: VideoCommentDto = {
    id: row.id,
    videoSource: row.video_source,
    videoId: row.video_id,
    userId: String(row.user_id),
    body: row.body,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    authorName: isDeletedAuthor
      ? 'مستخدم محذوف'
      : (row.author_name && row.author_name.trim()) ||
        (row.author_username && row.author_username.trim()) ||
        'عضو Soft Empire',
    authorUsername: isDeletedAuthor ? null : row.author_username ?? null,
    ...(isDeletedAuthor ? { authorDeleted: true } : {}),
  };
  if (includeAdminFields) {
    dto.authorEmail = isDeletedAuthor ? null : row.author_email ?? null;
    dto.authorModerationFlag = isDeletedAuthor
      ? null
      : row.author_moderation_flag ?? null;
  }
  return dto;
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

export async function handleCommentsApi(
  request: Request,
  env?: AuthD1Env
): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  const isPublicOrCreate = path === '/api/comments' || path === '/api/comments/';
  const isAdminList =
    path === '/api/admin/comments' || path === '/api/admin/comments/';
  const adminHideMatch = path.match(/^\/api\/admin\/comments\/([^/]+)\/hide\/?$/);
  const adminDeleteMatch = path.match(/^\/api\/admin\/comments\/([^/]+)\/?$/);

  if (!isPublicOrCreate && !isAdminList && !adminHideMatch && !adminDeleteMatch) {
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
  await ensureCommentsSchema(db);

  // 1) GET /api/comments?videoSource=&videoId= — Public list of visible comments
  if (isPublicOrCreate && method === 'GET') {
    const videoSource = normalizeCommentSource(url.searchParams.get('videoSource'));
    const videoId = normalizeVideoId(url.searchParams.get('videoId'));

    if (!videoSource || !videoId) {
      return jsonResp(
        { error: 'يرجى تحديد مصدر الفيديو والمعرف لعرض التعليقات.' },
        400
      );
    }

    const res = await db
      .prepare(
        `SELECT c.id, c.video_source, c.video_id, c.user_id, c.body, c.status, c.created_at, c.updated_at,
                c.author_deleted,
                u.name AS author_name, u.username AS author_username
         FROM comments c
         LEFT JOIN users u ON CAST(c.user_id AS TEXT) = CAST(u.id AS TEXT)
         WHERE c.video_source = ? AND c.video_id = ? AND c.status = 'visible'
         ORDER BY c.created_at DESC
         LIMIT 100`
      )
      .bind(videoSource, videoId)
      .all<CommentRow>();

    return jsonResp({
      comments: (res.results || []).map((row) => mapCommentRowToDto(row, false)),
    });
  }

  // All routes below require authenticated user session
  const authSession = await authenticateD1Session(request, env);
  if (!authSession) {
    return jsonResp({ error: 'يجب تسجيل الدخول للمتابعة' }, 401);
  }
  const actor = authSession.user;

  // 2) POST /api/comments — Authenticated user posts a comment
  if (isPublicOrCreate && method === 'POST') {
    if (actor.moderation_flag === 'muted') {
      return jsonResp(
        { error: 'حسابك مكتوم حالياً ولا يمكنه إضافة تعليقات جديدة.' },
        403
      );
    }

    const coolKey = `comment:cool:user:${String(actor.id)}`;
    const hourKey = `comment:hr:user:${String(actor.id)}`;

    const [preCool, preHour] = await Promise.all([
      peekRateLimit(db, coolKey, 1),
      peekRateLimit(db, hourKey, 20),
    ]);
    if (!preCool.allowed) {
      return rateLimitExceededResponse(
        preCool.retryAfter,
        'يرجى الانتظار 20 ثانية قبل إرسال تعليق آخر.'
      );
    }
    if (!preHour.allowed) {
      return rateLimitExceededResponse(
        preHour.retryAfter,
        'تم تجاوز الحد المسموح للتعليقات (20 تعليق في الساعة).'
      );
    }

    const rawBody = await readJsonBody(request);
    const videoSource = normalizeCommentSource(rawBody.videoSource);
    const videoId = normalizeVideoId(rawBody.videoId);
    const commentText = sanitizeCommentBody(rawBody.body);

    if (!videoSource || !videoId) {
      return jsonResp(
        { error: 'تعذر تحديد الفيديو المرتبط بالتعليق.' },
        400
      );
    }
    if (commentText.length < 1) {
      return jsonResp({ error: 'يرجى كتابة نص التعليق قبل الإرسال.' }, 400);
    }
    if (commentText.length > 2000) {
      return jsonResp(
        { error: 'الحد الأقصى للتعليق هو 2000 حرف.' },
        400
      );
    }

    const hourRate = await checkRateLimit(db, hourKey, 20, 3600);
    if (!hourRate.allowed) {
      return rateLimitExceededResponse(
        hourRate.retryAfter,
        'تم تجاوز الحد المسموح للتعليقات (20 تعليق في الساعة).'
      );
    }
    const coolRate = await checkRateLimit(db, coolKey, 1, 20);
    if (!coolRate.allowed) {
      return rateLimitExceededResponse(
        coolRate.retryAfter,
        'يرجى الانتظار 20 ثانية قبل إرسال تعليق آخر.'
      );
    }

    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);

    await db.batch([
      db
        .prepare(
          `INSERT INTO comments (id, video_source, video_id, user_id, body, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'visible', ?, ?)`
        )
        .bind(
          id,
          videoSource,
          videoId,
          String(actor.id),
          commentText,
          nowIso,
          nowIso
        ),
      buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: 'comment.create',
        targetType: 'comment',
        targetId: id,
        details: {
          videoSource,
          videoId,
          bodyLength: commentText.length,
        },
        ip,
        userAgent,
        createdAt: nowIso,
      }),
    ]);

    return jsonResp(
      {
        ok: true,
        comment: mapCommentRowToDto(
          {
            id,
            video_source: videoSource,
            video_id: videoId,
            user_id: String(actor.id),
            body: commentText,
            status: 'visible',
            created_at: nowIso,
            updated_at: nowIso,
            author_name: actor.name,
            author_username: actor.username,
          },
          false
        ),
      },
      201
    );
  }

  if (isPublicOrCreate) {
    return jsonResp({ error: 'Method not allowed' }, 405);
  }

  // 3) Admin endpoints require comments.manage permission
  const permCheck = await requirePermission(env, actor, 'comments.manage');
  if (permCheck.ok === false) {
    return permCheck.response;
  }

  // GET /api/admin/comments?status=visible|hidden|deleted|all&q=&page=1&limit=25
  if (isAdminList && method === 'GET') {
    const statusParam = (url.searchParams.get('status') || 'all').trim();
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const pageRaw = Number(url.searchParams.get('page') || 1);
    const limitRaw = Number(url.searchParams.get('limit') || 25);
    const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
    const limit =
      Number.isFinite(limitRaw) && limitRaw >= 1
        ? Math.min(100, Math.floor(limitRaw))
        : 25;
    const offset = (page - 1) * limit;

    const whereParts: string[] = [];
    const bindings: unknown[] = [];

    if (
      statusParam === 'visible' ||
      statusParam === 'hidden' ||
      statusParam === 'deleted'
    ) {
      whereParts.push('c.status = ?');
      bindings.push(statusParam);
    }

    if (q) {
      const like = `%${q}%`;
      whereParts.push(
        "(LOWER(c.body) LIKE ? OR LOWER(c.video_id) LIKE ? OR LOWER(COALESCE(u.name, '')) LIKE ? OR LOWER(COALESCE(u.username, '')) LIKE ? OR LOWER(COALESCE(u.email, '')) LIKE ?)"
      );
      bindings.push(like, like, like, like, like);
    }

    const whereClause =
      whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';

    const [countRow, listRes, countsRes] = await Promise.all([
      db
        .prepare(
          `SELECT COUNT(*) AS cnt
           FROM comments c
           LEFT JOIN users u ON CAST(c.user_id AS TEXT) = CAST(u.id AS TEXT)
           ${whereClause}`
        )
        .bind(...bindings)
        .first<{ cnt: number }>(),
      db
        .prepare(
          `SELECT c.id, c.video_source, c.video_id, c.user_id, c.body, c.status, c.created_at, c.updated_at,
                  c.author_deleted,
                  u.name AS author_name, u.username AS author_username, u.email AS author_email,
                  u.moderation_flag AS author_moderation_flag
           FROM comments c
           LEFT JOIN users u ON CAST(c.user_id AS TEXT) = CAST(u.id AS TEXT)
           ${whereClause}
           ORDER BY c.created_at DESC
           LIMIT ? OFFSET ?`
        )
        .bind(...bindings, limit, offset)
        .all<CommentRow>(),
      db
        .prepare('SELECT status, COUNT(*) AS cnt FROM comments GROUP BY status')
        .all<{ status: CommentStatus; cnt: number }>(),
    ]);

    const counts: Record<'visible' | 'hidden' | 'deleted' | 'all', number> = {
      visible: 0,
      hidden: 0,
      deleted: 0,
      all: 0,
    };
    for (const r of countsRes.results || []) {
      const c = Number(r.cnt || 0);
      if (r.status === 'visible' || r.status === 'hidden' || r.status === 'deleted') {
        counts[r.status] = c;
      }
      counts.all += c;
    }

    const total = Number(countRow?.cnt || 0);
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return jsonResp({
      items: (listRes.results || []).map((row) => mapCommentRowToDto(row, true)),
      counts,
      total,
      page,
      limit,
      totalPages,
    });
  }

  // POST /api/admin/comments/:id/hide
  if (adminHideMatch && method === 'POST') {
    const commentId = decodeURIComponent(adminHideMatch[1]).trim();
    const existing = await db
      .prepare('SELECT id, status, video_source, video_id FROM comments WHERE id = ? LIMIT 1')
      .bind(commentId)
      .first<{
        id: string;
        status: CommentStatus;
        video_source: string;
        video_id: string;
      }>();

    if (!existing) {
      return jsonResp({ error: 'التعليق غير موجود.' }, 404);
    }
    if (existing.status === 'deleted') {
      return jsonResp({ error: 'لا يمكن تعديل تعليق محذوف.' }, 400);
    }

    const body = await readJsonBody(request);
    const nextStatus: CommentStatus =
      typeof body.hidden === 'boolean'
        ? body.hidden
          ? 'hidden'
          : 'visible'
        : existing.status === 'visible'
          ? 'hidden'
          : 'visible';

    const nowIso = new Date().toISOString();
    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);

    await db.batch([
      db
        .prepare('UPDATE comments SET status = ?, updated_at = ? WHERE id = ?')
        .bind(nextStatus, nowIso, commentId),
      buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: nextStatus === 'hidden' ? 'comment.hide' : 'comment.unhide',
        targetType: 'comment',
        targetId: commentId,
        details: {
          previousStatus: existing.status,
          nextStatus,
          videoSource: existing.video_source,
          videoId: existing.video_id,
        },
        ip,
        userAgent,
        createdAt: nowIso,
      }),
    ]);

    return jsonResp({ ok: true, id: commentId, status: nextStatus });
  }

  // DELETE /api/admin/comments/:id
  if (adminDeleteMatch && method === 'DELETE') {
    const commentId = decodeURIComponent(adminDeleteMatch[1]).trim();
    const existing = await db
      .prepare('SELECT id, status, video_source, video_id FROM comments WHERE id = ? LIMIT 1')
      .bind(commentId)
      .first<{
        id: string;
        status: CommentStatus;
        video_source: string;
        video_id: string;
      }>();

    if (!existing) {
      return jsonResp({ error: 'التعليق غير موجود.' }, 404);
    }

    const nowIso = new Date().toISOString();
    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);

    await db.batch([
      db
        .prepare("UPDATE comments SET status = 'deleted', updated_at = ? WHERE id = ?")
        .bind(nowIso, commentId),
      buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: 'comment.delete',
        targetType: 'comment',
        targetId: commentId,
        details: {
          previousStatus: existing.status,
          videoSource: existing.video_source,
          videoId: existing.video_id,
        },
        ip,
        userAgent,
        createdAt: nowIso,
      }),
    ]);

    return jsonResp({ ok: true, id: commentId, status: 'deleted' });
  }

  return jsonResp({ error: 'Method not allowed' }, 405);
}
