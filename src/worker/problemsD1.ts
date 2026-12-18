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
import { gateCheck } from './accessGate';
import {
  checkRateLimit,
  ensureAccountsSchema,
  peekRateLimit,
  rateLimitExceededResponse,
} from './rateLimitD1';
import { ensureVideoPermissionsCatalog } from './videoSchemaD1';

export type ProblemStatus = 'open' | 'locked' | 'deleted';

export interface ProblemRow {
  id: string;
  slug: string;
  user_id: string;
  title: string;
  body: string;
  device_tag: string;
  status: ProblemStatus;
  pinned: number;
  last_activity: string;
  created_at: string;
  updated_at: string;
  author_name?: string | null;
  author_username?: string | null;
  author_email?: string | null;
  author_moderation_flag?: string | null;
  author_deleted?: number | null;
  replies_count?: number;
}

export interface ProblemReplyRow {
  id: string;
  problem_id: string;
  user_id: string;
  body: string;
  status: 'visible' | 'deleted';
  created_at: string;
  updated_at: string;
  author_name?: string | null;
  author_username?: string | null;
  author_deleted?: number | null;
}

export interface ProblemDto {
  id: string;
  slug: string;
  userId: string;
  title: string;
  body: string;
  deviceTag: string;
  status: ProblemStatus;
  pinned: boolean;
  lastActivity: string;
  createdAt: string;
  updatedAt: string;
  authorName: string;
  authorUsername: string | null;
  repliesCount: number;
  authorEmail?: string | null;
  authorModerationFlag?: string | null;
  authorDeleted?: boolean;
}

export interface ProblemReplyDto {
  id: string;
  problemId: string;
  userId: string;
  body: string;
  status: 'visible' | 'deleted';
  createdAt: string;
  updatedAt: string;
  authorName: string;
  authorUsername: string | null;
  authorDeleted?: boolean;
}

const PROBLEMS_SCHEMA_READY = new WeakSet<D1Database>();
const PROBLEMS_SCHEMA_INFLIGHT = new WeakMap<D1Database, Promise<void>>();

export async function ensureProblemsSchema(db: D1Database): Promise<void> {
  if (PROBLEMS_SCHEMA_READY.has(db)) return;
  const inflight = PROBLEMS_SCHEMA_INFLIGHT.get(db);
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
          `CREATE TABLE IF NOT EXISTS problems (
            id TEXT PRIMARY KEY,
            slug TEXT NOT NULL UNIQUE,
            user_id TEXT NOT NULL,
            title TEXT NOT NULL,
            body TEXT NOT NULL,
            device_tag TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'locked', 'deleted')),
            pinned INTEGER NOT NULL DEFAULT 0,
            last_activity TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
            created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
            updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
            author_deleted INTEGER NOT NULL DEFAULT 0
          )`
        )
        .run();

      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS problem_replies (
            id TEXT PRIMARY KEY,
            problem_id TEXT NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
            user_id TEXT NOT NULL,
            body TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'deleted')),
            created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
            updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
            author_deleted INTEGER NOT NULL DEFAULT 0
          )`
        )
        .run();

      const [pPragma, rPragma] = await Promise.all([
        db
          .prepare('PRAGMA table_info(problems)')
          .all<{ name: string }>()
          .catch(() => ({ results: [] as Array<{ name: string }> })),
        db
          .prepare('PRAGMA table_info(problem_replies)')
          .all<{ name: string }>()
          .catch(() => ({ results: [] as Array<{ name: string }> })),
      ]);

      const pCols = new Set(
        (pPragma.results || []).map((c) => String(c.name || '').toLowerCase())
      );
      if (pCols.size > 0 && !pCols.has('author_deleted')) {
        await db
          .prepare('ALTER TABLE problems ADD COLUMN author_deleted INTEGER NOT NULL DEFAULT 0')
          .run()
          .catch(() => undefined);
      }

      const rCols = new Set(
        (rPragma.results || []).map((c) => String(c.name || '').toLowerCase())
      );
      if (rCols.size > 0 && !rCols.has('author_deleted')) {
        await db
          .prepare('ALTER TABLE problem_replies ADD COLUMN author_deleted INTEGER NOT NULL DEFAULT 0')
          .run()
          .catch(() => undefined);
      }

      await db
        .prepare(
          'CREATE INDEX IF NOT EXISTS idx_problems_feed ON problems(pinned DESC, last_activity DESC)'
        )
        .run()
        .catch(() => undefined);
      await db
        .prepare('CREATE INDEX IF NOT EXISTS idx_problems_slug ON problems(slug)')
        .run()
        .catch(() => undefined);
      await db
        .prepare(
          'CREATE INDEX IF NOT EXISTS idx_problem_replies_problem ON problem_replies(problem_id, status, created_at ASC)'
        )
        .run()
        .catch(() => undefined);

      PROBLEMS_SCHEMA_READY.add(db);
    } finally {
      PROBLEMS_SCHEMA_INFLIGHT.delete(db);
    }
  })();

  PROBLEMS_SCHEMA_INFLIGHT.set(db, task);
  await task;
}

function sanitizeText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

function slugifyProblemTitle(title: string, fallbackId: string): string {
  const cleaned = title
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  if (cleaned) return cleaned;
  return `problem-${fallbackId.slice(0, 8)}`;
}

async function ensureUniqueProblemSlug(
  db: D1Database,
  desired: string
): Promise<string> {
  let candidate = desired;
  for (let i = 0; i < 20; i += 1) {
    const existing = await db
      .prepare('SELECT id FROM problems WHERE slug = ? LIMIT 1')
      .bind(candidate)
      .first<{ id: string }>();
    if (!existing) return candidate;
    candidate = `${desired.slice(0, 62)}-${i + 2}`;
  }
  return `${desired.slice(0, 56)}-${crypto.randomUUID().slice(0, 6)}`;
}

function mapProblemRowToDto(
  row: ProblemRow,
  includeAdminFields = false
): ProblemDto {
  const isDeletedAuthor = Boolean(row.author_deleted);
  const dto: ProblemDto = {
    id: row.id,
    slug: row.slug,
    userId: String(row.user_id),
    title: row.title,
    body: row.body,
    deviceTag: row.device_tag || '',
    status: row.status,
    pinned: Boolean(row.pinned),
    lastActivity: row.last_activity,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    authorName: isDeletedAuthor
      ? 'مستخدم محذوف'
      : (row.author_name && row.author_name.trim()) ||
        (row.author_username && row.author_username.trim()) ||
        'عضو Soft Empire',
    authorUsername: isDeletedAuthor ? null : row.author_username ?? null,
    repliesCount: Number(row.replies_count || 0),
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

function mapReplyRowToDto(row: ProblemReplyRow): ProblemReplyDto {
  const isDeletedAuthor = Boolean(row.author_deleted);
  return {
    id: row.id,
    problemId: row.problem_id,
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

export async function handleProblemsApi(
  request: Request,
  env?: AuthD1Env
): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  const isPublicListOrCreate =
    path === '/api/problems' || path === '/api/problems/';
  const publicRepliesMatch = path.match(/^\/api\/problems\/([^/]+)\/replies\/?$/);
  const publicDetailMatch = path.match(/^\/api\/problems\/([^/]+)\/?$/);
  const isAdminList =
    path === '/api/admin/problems' || path === '/api/admin/problems/';
  const adminPinMatch = path.match(/^\/api\/admin\/problems\/([^/]+)\/pin\/?$/);
  const adminLockMatch = path.match(/^\/api\/admin\/problems\/([^/]+)\/lock\/?$/);
  const adminDeleteMatch = path.match(/^\/api\/admin\/problems\/([^/]+)\/?$/);

  if (
    !isPublicListOrCreate &&
    !publicRepliesMatch &&
    !publicDetailMatch &&
    !isAdminList &&
    !adminPinMatch &&
    !adminLockMatch &&
    !adminDeleteMatch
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
  await ensureProblemsSchema(db);

  // 1) GET /api/problems?page=1&limit=20&q=&deviceTag=
  if (isPublicListOrCreate && method === 'GET') {
    const gated = await gateCheck('problemsSection', request, env);
    if (gated) return gated;

    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const deviceTag = (url.searchParams.get('deviceTag') || '').trim();
    const pageRaw = Number(url.searchParams.get('page') || 1);
    const limitRaw = Number(url.searchParams.get('limit') || 20);
    const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
    const limit =
      Number.isFinite(limitRaw) && limitRaw >= 1
        ? Math.min(50, Math.floor(limitRaw))
        : 20;
    const offset = (page - 1) * limit;

    const whereParts: string[] = ["p.status != 'deleted'"];
    const bindings: unknown[] = [];

    if (deviceTag && deviceTag !== 'all') {
      whereParts.push('LOWER(p.device_tag) = ?');
      bindings.push(deviceTag.toLowerCase());
    }

    if (q) {
      const like = `%${q}%`;
      whereParts.push(
        '(LOWER(p.title) LIKE ? OR LOWER(p.body) LIKE ? OR LOWER(p.device_tag) LIKE ?)'
      );
      bindings.push(like, like, like);
    }

    const whereSql = whereParts.join(' AND ');

    const [countRow, listRes, tagsRes] = await Promise.all([
      db
        .prepare(`SELECT COUNT(*) AS cnt FROM problems p WHERE ${whereSql}`)
        .bind(...bindings)
        .first<{ cnt: number }>(),
      db
        .prepare(
          `SELECT p.id, p.slug, p.user_id, p.title, p.body, p.device_tag, p.status, p.pinned, p.last_activity, p.created_at, p.updated_at,
                  p.author_deleted,
                  u.name AS author_name, u.username AS author_username,
                  (SELECT COUNT(*) FROM problem_replies pr WHERE pr.problem_id = p.id AND pr.status = 'visible') AS replies_count
           FROM problems p
           LEFT JOIN users u ON CAST(p.user_id AS TEXT) = CAST(u.id AS TEXT)
           WHERE ${whereSql}
           ORDER BY p.pinned DESC, p.last_activity DESC
           LIMIT ? OFFSET ?`
        )
        .bind(...bindings, limit, offset)
        .all<ProblemRow>(),
      db
        .prepare(
          `SELECT DISTINCT TRIM(device_tag) AS tag
           FROM problems
           WHERE status != 'deleted' AND TRIM(device_tag) != ''
           ORDER BY tag ASC
           LIMIT 40`
        )
        .all<{ tag: string }>(),
    ]);

    const total = Number(countRow?.cnt || 0);
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return jsonResp({
      items: (listRes.results || []).map((r) => mapProblemRowToDto(r, false)),
      deviceTags: (tagsRes.results || []).map((t) => t.tag),
      total,
      page,
      limit,
      totalPages,
    });
  }

  // 2) GET /api/problems/:slug
  if (publicDetailMatch && method === 'GET') {
    const gated = await gateCheck('problemsSection', request, env);
    if (gated) return gated;

    const rawSlug = decodeURIComponent(publicDetailMatch[1]).trim();
    if (!rawSlug) {
      return jsonResp({ error: 'الموضوع غير موجود.' }, 404);
    }

    const problemRow = await db
      .prepare(
        `SELECT p.id, p.slug, p.user_id, p.title, p.body, p.device_tag, p.status, p.pinned, p.last_activity, p.created_at, p.updated_at,
                p.author_deleted,
                u.name AS author_name, u.username AS author_username,
                (SELECT COUNT(*) FROM problem_replies pr WHERE pr.problem_id = p.id AND pr.status = 'visible') AS replies_count
         FROM problems p
         LEFT JOIN users u ON CAST(p.user_id AS TEXT) = CAST(u.id AS TEXT)
         WHERE p.slug = ? AND p.status != 'deleted'
         LIMIT 1`
      )
      .bind(rawSlug)
      .first<ProblemRow>();

    if (!problemRow) {
      return jsonResp({ error: 'الموضوع غير موجود.' }, 404);
    }

    const repliesRes = await db
      .prepare(
        `SELECT r.id, r.problem_id, r.user_id, r.body, r.status, r.created_at, r.updated_at,
                r.author_deleted,
                u.name AS author_name, u.username AS author_username
         FROM problem_replies r
         LEFT JOIN users u ON CAST(r.user_id AS TEXT) = CAST(u.id AS TEXT)
         WHERE r.problem_id = ? AND r.status = 'visible'
         ORDER BY r.created_at ASC
         LIMIT 200`
      )
      .bind(problemRow.id)
      .all<ProblemReplyRow>();

    return jsonResp({
      problem: mapProblemRowToDto(problemRow, false),
      replies: (repliesRes.results || []).map(mapReplyRowToDto),
    });
  }

  // Authenticated routes below
  const authSession = await authenticateD1Session(request, env);
  if (!authSession) {
    return jsonResp({ error: 'يجب تسجيل الدخول للمتابعة' }, 401);
  }
  const actor = authSession.user;

  // 3) POST /api/problems — Create new topic (3 / 24h)
  if (isPublicListOrCreate && method === 'POST') {
    if (actor.moderation_flag === 'muted') {
      return jsonResp(
        { error: 'حسابك مكتوم حالياً ولا يمكنه نشر مواضيع جديدة.' },
        403
      );
    }

    const rateKey = `problem:user:${String(actor.id)}`;
    const preRate = await peekRateLimit(db, rateKey, 3);
    if (!preRate.allowed) {
      return rateLimitExceededResponse(
        preRate.retryAfter,
        'تم تجاوز الحد المسموح لنشر المواضيع (3 مواضيع يومياً). حاول لاحقاً.'
      );
    }

    const rawBody = await readJsonBody(request);
    const title = sanitizeText(rawBody.title);
    const bodyText = sanitizeText(rawBody.body);
    const deviceTag = sanitizeText(rawBody.deviceTag).slice(0, 50);

    if (title.length < 5 || title.length > 140) {
      return jsonResp(
        { error: 'عنوان المشكلة يجب أن يكون بين 5 و 140 حرفاً.' },
        400
      );
    }
    if (bodyText.length < 20 || bodyText.length > 20000) {
      return jsonResp(
        { error: 'تفاصيل المشكلة يجب أن تكون بين 20 و 20000 حرف.' },
        400
      );
    }

    const rate = await checkRateLimit(db, rateKey, 3, 86400);
    if (!rate.allowed) {
      return rateLimitExceededResponse(
        rate.retryAfter,
        'تم تجاوز الحد المسموح لنشر المواضيع (3 مواضيع يومياً). حاول لاحقاً.'
      );
    }

    const id = crypto.randomUUID();
    const slug = await ensureUniqueProblemSlug(db, slugifyProblemTitle(title, id));
    const nowIso = new Date().toISOString();
    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);

    await db.batch([
      db
        .prepare(
          `INSERT INTO problems (id, slug, user_id, title, body, device_tag, status, pinned, last_activity, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'open', 0, ?, ?, ?)`
        )
        .bind(
          id,
          slug,
          String(actor.id),
          title,
          bodyText,
          deviceTag,
          nowIso,
          nowIso,
          nowIso
        ),
      buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: 'problem.create',
        targetType: 'problem',
        targetId: id,
        details: { slug, title, deviceTag },
        ip,
        userAgent,
        createdAt: nowIso,
      }),
    ]);

    return jsonResp(
      {
        ok: true,
        problem: mapProblemRowToDto(
          {
            id,
            slug,
            user_id: String(actor.id),
            title,
            body: bodyText,
            device_tag: deviceTag,
            status: 'open',
            pinned: 0,
            last_activity: nowIso,
            created_at: nowIso,
            updated_at: nowIso,
            author_name: actor.name,
            author_username: actor.username,
            replies_count: 0,
          },
          false
        ),
      },
      201
    );
  }

  // 4) POST /api/problems/:slug/replies
  if (publicRepliesMatch && method === 'POST') {
    if (actor.moderation_flag === 'muted') {
      return jsonResp(
        { error: 'حسابك مكتوم حالياً ولا يمكنه إضافة ردود جديدة.' },
        403
      );
    }

    const rawSlug = decodeURIComponent(publicRepliesMatch[1]).trim();
    const problemRow = await db
      .prepare('SELECT id, slug, status FROM problems WHERE slug = ? AND status != \'deleted\' LIMIT 1')
      .bind(rawSlug)
      .first<{ id: string; slug: string; status: ProblemStatus }>();

    if (!problemRow) {
      return jsonResp({ error: 'الموضوع غير موجود.' }, 404);
    }

    if (problemRow.status === 'locked') {
      return jsonResp(
        { error: 'الموضوع مقفول ولا يمكن إضافة ردود جديدة.' },
        403
      );
    }

    const replyRateKey = `reply:user:${String(actor.id)}`;
    const preRate = await peekRateLimit(db, replyRateKey, 15);
    if (!preRate.allowed) {
      return rateLimitExceededResponse(
        preRate.retryAfter,
        'تم تجاوز الحد المسموح للردود (15 رداً في الساعة). حاول لاحقاً.'
      );
    }

    const rawBody = await readJsonBody(request);
    const bodyText = sanitizeText(rawBody.body);
    if (bodyText.length < 2 || bodyText.length > 10000) {
      return jsonResp(
        { error: 'الرد يجب أن يكون بين حرفين و 10000 حرف.' },
        400
      );
    }

    const rate = await checkRateLimit(db, replyRateKey, 15, 3600);
    if (!rate.allowed) {
      return rateLimitExceededResponse(
        rate.retryAfter,
        'تم تجاوز الحد المسموح للردود (15 رداً في الساعة). حاول لاحقاً.'
      );
    }

    const replyId = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);

    await db.batch([
      db
        .prepare(
          `INSERT INTO problem_replies (id, problem_id, user_id, body, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'visible', ?, ?)`
        )
        .bind(replyId, problemRow.id, String(actor.id), bodyText, nowIso, nowIso),
      db
        .prepare('UPDATE problems SET last_activity = ?, updated_at = ? WHERE id = ?')
        .bind(nowIso, nowIso, problemRow.id),
      buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: 'problem.reply',
        targetType: 'problem',
        targetId: problemRow.id,
        details: { replyId, slug: problemRow.slug },
        ip,
        userAgent,
        createdAt: nowIso,
      }),
    ]);

    return jsonResp(
      {
        ok: true,
        reply: mapReplyRowToDto({
          id: replyId,
          problem_id: problemRow.id,
          user_id: String(actor.id),
          body: bodyText,
          status: 'visible',
          created_at: nowIso,
          updated_at: nowIso,
          author_name: actor.name,
          author_username: actor.username,
        }),
      },
      201
    );
  }

  if (isPublicListOrCreate || publicDetailMatch || publicRepliesMatch) {
    return jsonResp({ error: 'Method not allowed' }, 405);
  }

  // 5) Admin endpoints require problems.manage
  const permCheck = await requirePermission(env, actor, 'problems.manage');
  if (permCheck.ok === false) {
    return permCheck.response;
  }

  // GET /api/admin/problems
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
      statusParam === 'open' ||
      statusParam === 'locked' ||
      statusParam === 'deleted'
    ) {
      whereParts.push('p.status = ?');
      bindings.push(statusParam);
    }
    if (q) {
      const like = `%${q}%`;
      whereParts.push(
        "(LOWER(p.title) LIKE ? OR LOWER(p.body) LIKE ? OR LOWER(p.device_tag) LIKE ? OR LOWER(COALESCE(u.username, '')) LIKE ? OR LOWER(COALESCE(u.email, '')) LIKE ?)"
      );
      bindings.push(like, like, like, like, like);
    }

    const whereSql =
      whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';

    const [countRow, listRes, countsRes] = await Promise.all([
      db
        .prepare(
          `SELECT COUNT(*) AS cnt
           FROM problems p
           LEFT JOIN users u ON CAST(p.user_id AS TEXT) = CAST(u.id AS TEXT)
           ${whereSql}`
        )
        .bind(...bindings)
        .first<{ cnt: number }>(),
      db
        .prepare(
          `SELECT p.id, p.slug, p.user_id, p.title, p.body, p.device_tag, p.status, p.pinned, p.last_activity, p.created_at, p.updated_at,
                  p.author_deleted,
                  u.name AS author_name, u.username AS author_username, u.email AS author_email,
                  u.moderation_flag AS author_moderation_flag,
                  (SELECT COUNT(*) FROM problem_replies pr WHERE pr.problem_id = p.id AND pr.status = 'visible') AS replies_count
           FROM problems p
           LEFT JOIN users u ON CAST(p.user_id AS TEXT) = CAST(u.id AS TEXT)
           ${whereSql}
           ORDER BY p.pinned DESC, p.last_activity DESC
           LIMIT ? OFFSET ?`
        )
        .bind(...bindings, limit, offset)
        .all<ProblemRow>(),
      db
        .prepare('SELECT status, COUNT(*) AS cnt FROM problems GROUP BY status')
        .all<{ status: ProblemStatus; cnt: number }>(),
    ]);

    const counts: Record<'open' | 'locked' | 'deleted' | 'all', number> = {
      open: 0,
      locked: 0,
      deleted: 0,
      all: 0,
    };
    for (const r of countsRes.results || []) {
      const c = Number(r.cnt || 0);
      if (r.status === 'open' || r.status === 'locked' || r.status === 'deleted') {
        counts[r.status] = c;
      }
      counts.all += c;
    }

    const total = Number(countRow?.cnt || 0);
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return jsonResp({
      items: (listRes.results || []).map((r) => mapProblemRowToDto(r, true)),
      counts,
      total,
      page,
      limit,
      totalPages,
    });
  }

  // POST /api/admin/problems/:id/pin
  if (adminPinMatch && method === 'POST') {
    const id = decodeURIComponent(adminPinMatch[1]).trim();
    const existing = await db
      .prepare('SELECT id, pinned, status, title FROM problems WHERE id = ? LIMIT 1')
      .bind(id)
      .first<{ id: string; pinned: number; status: ProblemStatus; title: string }>();

    if (!existing) {
      return jsonResp({ error: 'الموضوع غير موجود.' }, 404);
    }
    if (existing.status === 'deleted') {
      return jsonResp({ error: 'لا يمكن تثبيت موضوع محذوف.' }, 400);
    }

    const body = await readJsonBody(request);
    const nextPinned =
      typeof body.pinned === 'boolean'
        ? body.pinned
          ? 1
          : 0
        : existing.pinned
          ? 0
          : 1;

    const nowIso = new Date().toISOString();
    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);

    await db.batch([
      db
        .prepare('UPDATE problems SET pinned = ?, updated_at = ? WHERE id = ?')
        .bind(nextPinned, nowIso, id),
      buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: nextPinned ? 'problem.pin' : 'problem.unpin',
        targetType: 'problem',
        targetId: id,
        details: { title: existing.title, pinned: Boolean(nextPinned) },
        ip,
        userAgent,
        createdAt: nowIso,
      }),
    ]);

    return jsonResp({ ok: true, id, pinned: Boolean(nextPinned) });
  }

  // POST /api/admin/problems/:id/lock
  if (adminLockMatch && method === 'POST') {
    const id = decodeURIComponent(adminLockMatch[1]).trim();
    const existing = await db
      .prepare('SELECT id, status, title FROM problems WHERE id = ? LIMIT 1')
      .bind(id)
      .first<{ id: string; status: ProblemStatus; title: string }>();

    if (!existing) {
      return jsonResp({ error: 'الموضوع غير موجود.' }, 404);
    }
    if (existing.status === 'deleted') {
      return jsonResp({ error: 'لا يمكن قفل موضوع محذوف.' }, 400);
    }

    const body = await readJsonBody(request);
    const nextStatus: 'open' | 'locked' =
      typeof body.locked === 'boolean'
        ? body.locked
          ? 'locked'
          : 'open'
        : existing.status === 'locked'
          ? 'open'
          : 'locked';

    const nowIso = new Date().toISOString();
    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);

    await db.batch([
      db
        .prepare('UPDATE problems SET status = ?, updated_at = ? WHERE id = ?')
        .bind(nextStatus, nowIso, id),
      buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: nextStatus === 'locked' ? 'problem.lock' : 'problem.unlock',
        targetType: 'problem',
        targetId: id,
        details: { title: existing.title, status: nextStatus },
        ip,
        userAgent,
        createdAt: nowIso,
      }),
    ]);

    return jsonResp({ ok: true, id, status: nextStatus });
  }

  // DELETE /api/admin/problems/:id
  if (adminDeleteMatch && method === 'DELETE') {
    const id = decodeURIComponent(adminDeleteMatch[1]).trim();
    const existing = await db
      .prepare('SELECT id, status, title FROM problems WHERE id = ? LIMIT 1')
      .bind(id)
      .first<{ id: string; status: ProblemStatus; title: string }>();

    if (!existing) {
      return jsonResp({ error: 'الموضوع غير موجود.' }, 404);
    }

    const nowIso = new Date().toISOString();
    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);

    await db.batch([
      db
        .prepare("UPDATE problems SET status = 'deleted', updated_at = ? WHERE id = ?")
        .bind(nowIso, id),
      buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: 'problem.delete',
        targetType: 'problem',
        targetId: id,
        details: { previousStatus: existing.status, title: existing.title },
        ip,
        userAgent,
        createdAt: nowIso,
      }),
    ]);

    return jsonResp({ ok: true, id, status: 'deleted' });
  }

  return jsonResp({ error: 'Method not allowed' }, 405);
}
