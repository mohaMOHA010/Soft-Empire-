import { handleVulnerabilitiesApi } from './vulnerabilitiesD1';
import { handleMaintenanceApi } from './maintenanceD1';
import { handleSiteVideosApi } from './siteVideosD1';
import { handleIspVideosApi } from './ispVideosD1';
import { ensureVideoPermissionsCatalog } from './videoSchemaD1';

export interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta?: Record<string, unknown>;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
  exec?(query: string): Promise<unknown>;
}

export interface AuthD1Env {
  DB?: D1Database;
  ADMIN_SETUP_TOKEN?: string;
  APP_URL?: string;
}

export type UserRole = 'admin' | 'staff' | 'user';
export type UserStatus = 'invited' | 'active' | 'disabled';

export interface AuthUserRecord {
  id: string | number;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
  lastLoginAt: string | null;
}

export interface AuthenticatedSession {
  sessionId: string | number;
  user: AuthUserRecord;
}

export function toNumericBridgeId(id: string | number): number {
  if (typeof id === 'number' && Number.isFinite(id)) return id;
  const str = String(id ?? '').trim();
  if (/^\d+$/.test(str)) {
    const n = Number(str);
    if (Number.isSafeInteger(n)) return n;
  }
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 2000000000 + 1000;
}

export interface PermissionMeta {
  key: string;
  group_ar: string;
  label_ar: string;
  description_ar: string;
  sort_order: number;
}

export const SESSION_COOKIE_NAME = 'se_session';
export const SESSION_MAX_AGE_SECONDS = 604800; // 7 days
const PBKDF2_ITERATIONS = 100000;
const LAST_SEEN_THROTTLE_MS = 5 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_PURGE_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;

const textEncoder = new TextEncoder();

export function jsonResp(
  data: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...(extraHeaders || {}),
    },
  });
}

export function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export function validatePasswordBounds(password: unknown): string | null {
  if (typeof password !== 'string') {
    return 'كلمة المرور مطلوبة.';
  }
  if (password.length < 10) {
    return 'كلمة المرور لازم تكون 10 حروف على الأقل.';
  }
  if (password.length > 200) {
    return 'كلمة المرور لازم ما تزيدش عن 200 حرف.';
  }
  return null;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> | null {
  try {
    const binary = atob(b64);
    const out = new Uint8Array(new ArrayBuffer(binary.length));
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function randomTokenBase64Url(byteLength = 32): string {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
  return bytesToBase64Url(bytes);
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(input));
  return bytesToHex(new Uint8Array(digest));
}

export function constantTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function constantTimeEqualStrings(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', textEncoder.encode(a)),
    crypto.subtle.digest('SHA-256', textEncoder.encode(b)),
  ]);
  return (
    constantTimeEqualBytes(new Uint8Array(hashA), new Uint8Array(hashB)) &&
    a.length === b.length
  );
}

export async function hashPassword(password: string): Promise<string> {
  const err = validatePasswordBounds(password);
  if (err) {
    throw new Error(err);
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt,
      iterations: PBKDF2_ITERATIONS,
    },
    key,
    256
  );
  const hashBytes = new Uint8Array(derived);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(hashBytes)}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  if (
    typeof password !== 'string' ||
    password.length < 10 ||
    password.length > 200 ||
    typeof storedHash !== 'string' ||
    !storedHash
  ) {
    return false;
  }

  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') {
    return false;
  }

  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < PBKDF2_ITERATIONS || iterations > 1000000) {
    return false;
  }

  const salt = base64ToBytes(parts[2]);
  const expected = base64ToBytes(parts[3]);
  if (!salt || !expected || salt.length < 8 || expected.length !== 32) {
    return false;
  }

  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt,
      iterations,
    },
    key,
    expected.length * 8
  );
  return constantTimeEqualBytes(new Uint8Array(derived), expected);
}

export function buildSessionCookie(token: string): string {
  return `${SESSION_COOKIE_NAME}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}`;
}

export function buildClearSessionCookie(): string {
  return `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

export function parseCookies(cookieHeader: string | null): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

export function getClientIp(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip')?.trim() ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

export function getUserAgent(request: Request): string {
  return (request.headers.get('user-agent') || '').slice(0, 500);
}

export function verifySameOrigin(request: Request, env?: AuthD1Env): boolean {
  const origin = request.headers.get('origin')?.trim();
  if (!origin) {
    return false;
  }

  const allowed = new Set<string>();
  try {
    const reqUrl = new URL(request.url);
    allowed.add(reqUrl.origin);

    const xfProto =
      request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ||
      reqUrl.protocol.replace(':', '');
    const xfHost =
      request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
      request.headers.get('host')?.trim();
    if (xfHost) {
      allowed.add(`${xfProto}://${xfHost}`);
      allowed.add(`https://${xfHost}`);
      if (reqUrl.protocol === 'http:') {
        allowed.add(`http://${xfHost}`);
      }
    }
  } catch {
    return false;
  }

  if (env?.APP_URL) {
    try {
      allowed.add(new URL(env.APP_URL).origin);
    } catch {
      // ignore invalid APP_URL
    }
  }

  return allowed.has(origin);
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export async function permissionsFor(
  db: D1Database,
  user: Pick<AuthUserRecord, 'id' | 'role' | 'status'> | null
): Promise<Set<string>> {
  if (!user || user.status !== 'active') {
    return new Set();
  }
  await ensureVideoPermissionsCatalog(db).catch(() => undefined);
  if (user.role === 'admin') {
    const res = await db.prepare('SELECT key FROM permissions ORDER BY sort_order ASC').all<{
      key: string;
    }>();
    return new Set((res.results || []).map((r) => r.key));
  }
  if (user.role === 'staff') {
    const res = await db
      .prepare('SELECT permission_key FROM user_permissions WHERE user_id = ? OR CAST(user_id AS TEXT) = ?')
      .bind(user.id, String(user.id))
      .all<{ permission_key: string }>();
    return new Set((res.results || []).map((r) => r.permission_key));
  }
  return new Set();
}

export async function requirePermission(
  env: AuthD1Env | undefined,
  user: AuthUserRecord | null,
  permissionKey: string
): Promise<{ ok: true } | { ok: false; response: Response }> {
  if (!env?.DB) {
    return {
      ok: false,
      response: jsonResp({ error: 'قاعدة البيانات مش مربوطة', dbConfigured: false }, 503),
    };
  }
  if (!user || user.status !== 'active') {
    return {
      ok: false,
      response: jsonResp({ error: 'يجب تسجيل الدخول أولاً' }, 401),
    };
  }
  if (user.role === 'admin') {
    return { ok: true };
  }
  const perms = await permissionsFor(env.DB, user);
  if (!perms.has(permissionKey)) {
    return {
      ok: false,
      response: jsonResp(
        { error: 'مالكش صلاحية لتنفيذ الإجراء ده', missingPermission: permissionKey },
        403
      ),
    };
  }
  return { ok: true };
}

export function buildAuditStatement(
  db: D1Database,
  params: {
    actorUserId: string | number | null;
    actorEmail: string;
    action: string;
    targetType: string;
    targetId: string;
    details?: Record<string, unknown>;
    ip: string;
    userAgent: string;
    createdAt?: string;
  }
): D1PreparedStatement {
  const detailsStr = JSON.stringify(params.details || {});
  const createdAt = params.createdAt || new Date().toISOString();
  return db
    .prepare(
      'INSERT INTO audit_log (actor_user_id, actor_email, action, target_type, target_id, details, ip, user_agent, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .bind(
      params.actorUserId,
      params.actorEmail,
      params.action,
      params.targetType,
      params.targetId,
      detailsStr.slice(0, 2000),
      params.ip,
      params.userAgent,
      createdAt
    );
}

export async function recordAuditLog(
  env: AuthD1Env | undefined,
  request: Request,
  params: {
    actorUserId: string | number | null;
    actorEmail: string;
    action: string;
    targetType: string;
    targetId: string;
    details?: Record<string, unknown>;
  }
): Promise<void> {
  if (!env?.DB) return;
  await buildAuditStatement(env.DB, {
    ...params,
    ip: getClientIp(request),
    userAgent: getUserAgent(request),
  }).run();
}

export async function authenticateD1Session(
  request: Request,
  env?: AuthD1Env
): Promise<AuthenticatedSession | null> {
  if (!env?.DB) return null;
  const cookies = parseCookies(request.headers.get('cookie'));
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken || rawToken.length < 16) return null;

  const tokenHash = await sha256Hex(rawToken);
  const nowIso = new Date().toISOString();

  const row = await env.DB.prepare(
    `SELECT
       s.id AS session_id,
       s.expires_at,
       s.revoked_at,
       s.last_seen_at,
       u.id AS user_id,
       u.email,
       u.name,
       u.role,
       u.status,
       u.last_login_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?
       AND s.revoked_at IS NULL
       AND s.expires_at > ?
       AND u.status = 'active'
     LIMIT 1`
  )
    .bind(tokenHash, nowIso)
    .first<{
      session_id: string | number;
      expires_at: string;
      revoked_at: string | null;
      last_seen_at: string;
      user_id: string | number;
      email: string;
      name: string;
      role: UserRole;
      status: UserStatus;
      last_login_at: string | null;
    }>();

  if (!row) {
    return null;
  }

  const lastSeenMs = new Date(row.last_seen_at).getTime();
  if (Number.isNaN(lastSeenMs) || Date.now() - lastSeenMs >= LAST_SEEN_THROTTLE_MS) {
    await env.DB.prepare('UPDATE sessions SET last_seen_at = ? WHERE id = ?')
      .bind(nowIso, row.session_id)
      .run();
  }

  return {
    sessionId: row.session_id,
    user: {
      id: row.user_id,
      email: row.email,
      name: row.name,
      role: row.role,
      status: row.status,
      lastLoginAt: row.last_login_at,
    },
  };
}

function internalAuthErrorResponse(path: string, err: unknown): Response {
  const requestId = crypto.randomUUID();
  const detail = err instanceof Error ? err.message : String(err);
  console.error(`[auth] ${path} failed (requestId=${requestId}):`, err);
  return jsonResp(
    { error: 'حصل خطأ غير متوقع، جرب تاني', detail, requestId },
    500
  );
}

export async function handleAuthApi(
  request: Request,
  env?: AuthD1Env
): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  try {
    const vulnResponse = await handleVulnerabilitiesApi(request, env);
    if (vulnResponse) {
      return vulnResponse;
    }

    const maintenanceResponse = await handleMaintenanceApi(request, env);
    if (maintenanceResponse) {
      return maintenanceResponse;
    }

    const siteVideosResponse = await handleSiteVideosApi(request, env);
    if (siteVideosResponse) {
      return siteVideosResponse;
    }

    const ispVideosResponse = await handleIspVideosApi(request, env);
    if (ispVideosResponse) {
      return ispVideosResponse;
    }
  } catch (e: unknown) {
    return internalAuthErrorResponse(path, e);
  }

  const isAuthPath = path.startsWith('/api/auth/');
  const isAdminUsersPath =
    path === '/api/admin/users' ||
    path === '/api/admin/users/invite' ||
    /^\/api\/admin\/users\/[^/]+(\/(disable|enable|permissions|permissions\/toggle))?$/.test(path);
  const isAdminAuditPath = path === '/api/admin/audit';

  if (!isAuthPath && !isAdminUsersPath && !isAdminAuditPath) {
    return null;
  }

  if (method !== 'GET' && method !== 'HEAD') {
    if (!verifySameOrigin(request, env)) {
      return jsonResp({ error: 'طلب غير مصرح به: مصدر الطلب غير مطابق للموقع' }, 403);
    }
  }

  // Graceful response when D1 binding is missing
  if (!env?.DB) {
    if (path === '/api/auth/status' && method === 'GET') {
      return jsonResp({
        dbConfigured: false,
        pendingAdminActivation: false,
        setupTokenConfigured: Boolean(env?.ADMIN_SETUP_TOKEN),
      });
    }
    if (path === '/api/auth/me' && method === 'GET') {
      return jsonResp({
        dbConfigured: false,
        authenticated: false,
        user: null,
        permissions: [],
      });
    }
    if (path === '/api/auth/logout' && method === 'POST') {
      return jsonResp(
        { ok: true },
        200,
        { 'Set-Cookie': buildClearSessionCookie() }
      );
    }
    return jsonResp({ error: 'قاعدة البيانات مش مربوطة', dbConfigured: false }, 503);
  }

  const db = env.DB;

  // GET /api/auth/status
  if (path === '/api/auth/status' && method === 'GET') {
    try {
      const pending = await db
        .prepare(
          "SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin' AND status = 'invited' AND (password_hash IS NULL OR password_hash = '')"
        )
        .first<{ cnt: number }>();
      return jsonResp({
        dbConfigured: true,
        pendingAdminActivation: Number(pending?.cnt || 0) > 0,
        setupTokenConfigured: Boolean(env.ADMIN_SETUP_TOKEN && env.ADMIN_SETUP_TOKEN.trim()),
      });
    } catch {
      return jsonResp({
        dbConfigured: false,
        pendingAdminActivation: false,
        setupTokenConfigured: Boolean(env.ADMIN_SETUP_TOKEN && env.ADMIN_SETUP_TOKEN.trim()),
      });
    }
  }

  // GET /api/auth/me
  if (path === '/api/auth/me' && method === 'GET') {
    try {
      const authSession = await authenticateD1Session(request, env);
      if (!authSession) {
        return jsonResp({
          dbConfigured: true,
          authenticated: false,
          user: null,
          permissions: [],
        });
      }
      const perms = await permissionsFor(db, authSession.user);
      return jsonResp({
        dbConfigured: true,
        authenticated: true,
        user: authSession.user,
        permissions: Array.from(perms),
      });
    } catch (e: unknown) {
      return internalAuthErrorResponse(path, e);
    }
  }

  // POST /api/auth/activate-admin
  if (path === '/api/auth/activate-admin' && method === 'POST') {
    try {
      const secret = (env.ADMIN_SETUP_TOKEN || '').trim();
      if (!secret) {
        return jsonResp(
          {
            error:
              'متغير ADMIN_SETUP_TOKEN غير مضبوط في إعدادات الخادم. أضفه أولاً لتفعيل حساب المدير الأول.',
          },
          503
        );
      }

      const body = await readJsonBody(request);
      const email = normalizeEmail(body.email);
      const setupToken = typeof body.setupToken === 'string' ? body.setupToken.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const confirmPassword =
        typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

      if (!isValidEmail(email)) {
        return jsonResp({ error: 'يرجى إدخال بريد إلكتروني صحيح.' }, 400);
      }
      if (!setupToken) {
        return jsonResp({ error: 'يرجى إدخال رمز التفعيل (ADMIN_SETUP_TOKEN).' }, 400);
      }
      const pwErr = validatePasswordBounds(password);
      if (pwErr) {
        return jsonResp({ error: pwErr }, 400);
      }
      if (password !== confirmPassword) {
        return jsonResp({ error: 'كلمتا المرور غير متطابقتين.' }, 400);
      }

      const tokenMatches = await constantTimeEqualStrings(setupToken, secret);
      if (!tokenMatches) {
        return jsonResp({ error: 'رمز التفعيل غير صحيح.' }, 403);
      }

      const adminRow = await db
        .prepare(
          "SELECT id, email, role, status, password_hash FROM users WHERE LOWER(TRIM(email)) = ? AND role = 'admin' AND status = 'invited' LIMIT 1"
        )
        .bind(email)
        .first<{
          id: string | number | null;
          email: string;
          role: string;
          status: string;
          password_hash: string;
        }>();

      if (!adminRow || (adminRow.password_hash && adminRow.password_hash.trim() !== '')) {
        return jsonResp(
          { error: 'حساب المدير غير موجود أو تم تفعيله بالفعل.' },
          400
        );
      }

      const existingAdminId =
        adminRow.id !== null &&
        adminRow.id !== undefined &&
        String(adminRow.id).trim() !== ''
          ? String(adminRow.id).trim()
          : crypto.randomUUID();
      const adminUserId: string | number = existingAdminId;

      const adminEmail = normalizeEmail(adminRow.email);
      const passwordHash = await hashPassword(password);
      const nowIso = new Date().toISOString();
      const ip = getClientIp(request);
      const userAgent = getUserAgent(request);

      await db.batch([
        db
          .prepare(
            "UPDATE users SET id = ?, password_hash = ?, status = 'active', updated_at = ? WHERE LOWER(TRIM(email)) = ? AND role = 'admin' AND status = 'invited'"
          )
          .bind(existingAdminId, passwordHash, nowIso, adminEmail),
        buildAuditStatement(db, {
          actorUserId: adminUserId,
          actorEmail: adminEmail,
          action: 'admin.activate',
          targetType: 'user',
          targetId: String(existingAdminId),
          details: { role: 'admin' },
          ip,
          userAgent,
          createdAt: nowIso,
        }),
      ]);

      return jsonResp({
        ok: true,
        message: 'تم تفعيل حساب المدير الأول بنجاح. يمكنك تسجيل الدخول الآن.',
      });
    } catch (e: unknown) {
      return internalAuthErrorResponse(path, e);
    }
  }

  // POST /api/auth/login
  if (path === '/api/auth/login' && method === 'POST') {
    try {
      const body = await readJsonBody(request);
      const email = normalizeEmail(body.email);
      const password = typeof body.password === 'string' ? body.password : '';
      const ip = getClientIp(request);
      const userAgent = getUserAgent(request);

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const windowStartIso = new Date(nowMs - LOGIN_WINDOW_MS).toISOString();
      const purgeCutoffIso = new Date(nowMs - LOGIN_PURGE_AGE_MS).toISOString();

      // Opportunistic cleanup of old login_attempts (> 7 days)
      await db
        .prepare('DELETE FROM login_attempts WHERE created_at < ?')
        .bind(purgeCutoffIso)
        .run();

      // Rate limit check BEFORE password verification
      const emailFailRow = await db
        .prepare(
          `SELECT COUNT(*) AS cnt
           FROM login_attempts
           WHERE email = ?
             AND succeeded = 0
             AND created_at >= ?
             AND created_at > COALESCE(
               (SELECT MAX(created_at) FROM login_attempts WHERE email = ? AND succeeded = 1),
               ''
             )`
        )
        .bind(email, windowStartIso, email)
        .first<{ cnt: number }>();

      let ipFailures = 0;
      if (ip !== 'unknown') {
        const ipFailRow = await db
          .prepare(
            `SELECT COUNT(*) AS cnt
             FROM login_attempts
             WHERE ip = ?
               AND succeeded = 0
               AND created_at >= ?
               AND created_at > COALESCE(
                 (SELECT MAX(created_at) FROM login_attempts WHERE ip = ? AND succeeded = 1),
                 ''
               )`
          )
          .bind(ip, windowStartIso, ip)
          .first<{ cnt: number }>();
        ipFailures = Number(ipFailRow?.cnt || 0);
      }

      if (Number(emailFailRow?.cnt || 0) >= LOGIN_MAX_FAILURES || ipFailures >= LOGIN_MAX_FAILURES) {
        return jsonResp({ error: 'حاول تاني بعد ١٥ دقيقة' }, 429);
      }

      if (!email || !password) {
        await db
          .prepare(
            'INSERT INTO login_attempts (email, ip, succeeded, created_at) VALUES (?, ?, 0, ?)'
          )
          .bind(email || '', ip, nowIso)
          .run();
        return jsonResp({ error: 'الإيميل أو الباسورد غير صح' }, 401);
      }

      const userRow = await db
        .prepare(
          'SELECT id, email, name, password_hash, role, status FROM users WHERE LOWER(TRIM(email)) = ? LIMIT 1'
        )
        .bind(email)
        .first<{
          id: string | number | null;
          email: string;
          name: string;
          password_hash: string;
          role: UserRole;
          status: UserStatus;
        }>();

      const validPassword =
        userRow && userRow.status === 'active' && userRow.password_hash
          ? await verifyPassword(password, userRow.password_hash)
          : false;

      if (!userRow || userRow.status !== 'active' || !validPassword) {
        await db
          .prepare(
            'INSERT INTO login_attempts (email, ip, succeeded, created_at) VALUES (?, ?, 0, ?)'
          )
          .bind(email, ip, nowIso)
          .run();
        return jsonResp({ error: 'الإيميل أو الباسورد غير صح' }, 401);
      }

      if (
        userRow.id === null ||
        userRow.id === undefined ||
        String(userRow.id).trim() === ''
      ) {
        return jsonResp(
          { error: 'تعذر تحديد معرف المستخدم لإنشاء الجلسة.' },
          500
        );
      }

      const rawSessionUserId = userRow.id;
      const sessionUserId: string | number =
        typeof rawSessionUserId === 'number'
          ? rawSessionUserId
          : String(rawSessionUserId).trim();
      const userEmail = normalizeEmail(userRow.email) || email;
      const sessionId = crypto.randomUUID();
      const rawSessionToken = randomTokenBase64Url(32);
      const tokenHash = await sha256Hex(rawSessionToken);
      const expiresAtIso = new Date(
        nowMs + SESSION_MAX_AGE_SECONDS * 1000
      ).toISOString();

      await db.batch([
        db
          .prepare(
            'INSERT INTO login_attempts (email, ip, succeeded, created_at) VALUES (?, ?, 1, ?)'
          )
          .bind(email, ip, nowIso),
        db
          .prepare(
            'UPDATE users SET last_login_at = ?, updated_at = ? WHERE LOWER(TRIM(email)) = ?'
          )
          .bind(nowIso, nowIso, userEmail),
        db
          .prepare(
            'INSERT INTO sessions (id, user_id, token_hash, expires_at, revoked_at, last_seen_at, ip, user_agent, created_at) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)'
          )
          .bind(
            sessionId,
            sessionUserId,
            tokenHash,
            expiresAtIso,
            nowIso,
            ip,
            userAgent,
            nowIso
          ),
        buildAuditStatement(db, {
          actorUserId: sessionUserId,
          actorEmail: userEmail,
          action: 'auth.login',
          targetType: 'user',
          targetId: String(sessionUserId),
          details: { role: userRow.role },
          ip,
          userAgent,
          createdAt: nowIso,
        }),
      ]);

      const authUser: AuthUserRecord = {
        id: sessionUserId,
        email: userEmail,
        name: userRow.name,
        role: userRow.role,
        status: userRow.status,
        lastLoginAt: nowIso,
      };
      const perms = await permissionsFor(db, authUser);

      return jsonResp(
        {
          user: authUser,
          permissions: Array.from(perms),
        },
        200,
        { 'Set-Cookie': buildSessionCookie(rawSessionToken) }
      );
    } catch (e: unknown) {
      return internalAuthErrorResponse(path, e);
    }
  }

  // POST /api/auth/logout
  if (path === '/api/auth/logout' && method === 'POST') {
    try {
      const cookies = parseCookies(request.headers.get('cookie'));
      const rawToken = cookies[SESSION_COOKIE_NAME];
      const nowIso = new Date().toISOString();
      const ip = getClientIp(request);
      const userAgent = getUserAgent(request);

      if (rawToken) {
        const tokenHash = await sha256Hex(rawToken);
        const sessionOwner = await db
          .prepare(
            'SELECT s.user_id, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? LIMIT 1'
          )
          .bind(tokenHash)
          .first<{ user_id: string | number; email: string }>();

        const stmts: D1PreparedStatement[] = [
          db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash),
        ];
        if (sessionOwner) {
          stmts.push(
            buildAuditStatement(db, {
              actorUserId: sessionOwner.user_id,
              actorEmail: sessionOwner.email,
              action: 'auth.logout',
              targetType: 'user',
              targetId: String(sessionOwner.user_id),
              details: {},
              ip,
              userAgent,
              createdAt: nowIso,
            })
          );
        }
        await db.batch(stmts);
      }

      return jsonResp(
        { ok: true },
        200,
        { 'Set-Cookie': buildClearSessionCookie() }
      );
    } catch (e: unknown) {
      return internalAuthErrorResponse(path, e);
    }
  }

  // GET /api/auth/invite-info?token=...
  if (path === '/api/auth/invite-info' && method === 'GET') {
    try {
      const token = (url.searchParams.get('token') || '').trim();
      if (!token || token.length < 16) {
        return jsonResp({ valid: false, error: 'رابط الدعوة غير صالح.' }, 400);
      }
      const tokenHash = await sha256Hex(token);
      const nowIso = new Date().toISOString();

      const row = await db
        .prepare(
          "SELECT id, email, name, role FROM users WHERE invite_token_hash = ? AND status = 'invited' AND invite_expires_at > ? LIMIT 1"
        )
        .bind(tokenHash, nowIso)
        .first<{ id: string | number | null; email: string; name: string; role: UserRole }>();

      if (!row) {
        return jsonResp(
          { valid: false, error: 'رابط الدعوة غير صالح أو منتهي الصلاحية.' },
          404
        );
      }

      return jsonResp({
        valid: true,
        email: row.email,
        name: row.name,
        role: row.role,
      });
    } catch (e: unknown) {
      return internalAuthErrorResponse(path, e);
    }
  }

  // POST /api/auth/accept-invite
  if (path === '/api/auth/accept-invite' && method === 'POST') {
    try {
      const body = await readJsonBody(request);
      const token = typeof body.token === 'string' ? body.token.trim() : '';
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const confirmPassword =
        typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

      if (!token || token.length < 16) {
        return jsonResp({ error: 'رابط الدعوة غير صالح.' }, 400);
      }
      const pwErr = validatePasswordBounds(password);
      if (pwErr) {
        return jsonResp({ error: pwErr }, 400);
      }
      if (password !== confirmPassword) {
        return jsonResp({ error: 'كلمتا المرور غير متطابقتين.' }, 400);
      }

      const inviteHash = await sha256Hex(token);
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const ip = getClientIp(request);
      const userAgent = getUserAgent(request);

      const invitedUser = await db
        .prepare(
          "SELECT id, email, name, role FROM users WHERE invite_token_hash = ? AND status = 'invited' AND invite_expires_at > ? LIMIT 1"
        )
        .bind(inviteHash, nowIso)
        .first<{
          id: string | null;
          email: string;
          name: string;
          role: UserRole;
        }>();

      if (!invitedUser) {
        return jsonResp(
          { error: 'رابط الدعوة غير صالح أو انتهت صلاحيته.' },
          400
        );
      }

      const newUserId =
        invitedUser.id !== null &&
        invitedUser.id !== undefined &&
        String(invitedUser.id).trim() !== ''
          ? String(invitedUser.id).trim()
          : crypto.randomUUID();
      const sessionUserId: string | number = newUserId;

      const invitedEmail = normalizeEmail(invitedUser.email);
      const passwordHash = await hashPassword(password);
      const finalName = name || invitedUser.name || invitedEmail.split('@')[0];
      const sessionId = crypto.randomUUID();
      const rawSessionToken = randomTokenBase64Url(32);
      const sessionHash = await sha256Hex(rawSessionToken);
      const expiresAtIso = new Date(
        nowMs + SESSION_MAX_AGE_SECONDS * 1000
      ).toISOString();

      await db.batch([
        db
          .prepare(
            "UPDATE users SET id = ?, password_hash = ?, name = ?, status = 'active', invite_token_hash = NULL, invite_expires_at = NULL, last_login_at = ?, updated_at = ? WHERE LOWER(TRIM(email)) = ? AND status = 'invited'"
          )
          .bind(
            newUserId,
            passwordHash,
            finalName,
            nowIso,
            nowIso,
            invitedEmail
          ),
        db
          .prepare(
            'INSERT INTO sessions (id, user_id, token_hash, expires_at, revoked_at, last_seen_at, ip, user_agent, created_at) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)'
          )
          .bind(
            sessionId,
            newUserId,
            sessionHash,
            expiresAtIso,
            nowIso,
            ip,
            userAgent,
            nowIso
          ),
        buildAuditStatement(db, {
          actorUserId: sessionUserId,
          actorEmail: invitedEmail,
          action: 'auth.login',
          targetType: 'user',
          targetId: newUserId,
          details: { via: 'invite_accept', role: invitedUser.role },
          ip,
          userAgent,
          createdAt: nowIso,
        }),
      ]);

      const authUser: AuthUserRecord = {
        id: sessionUserId,
        email: invitedEmail,
        name: finalName,
        role: invitedUser.role,
        status: 'active',
        lastLoginAt: nowIso,
      };
      const perms = await permissionsFor(db, authUser);

      return jsonResp(
        {
          user: authUser,
          permissions: Array.from(perms),
        },
        200,
        { 'Set-Cookie': buildSessionCookie(rawSessionToken) }
      );
    } catch (e: unknown) {
      return internalAuthErrorResponse(path, e);
    }
  }

  // Protected Admin/Staff Endpoints below
  try {
    const authSession = await authenticateD1Session(request, env);
    if (!authSession) {
      return jsonResp({ error: 'يجب تسجيل الدخول للمتابعة' }, 401);
    }
    const actor = authSession.user;

    // GET /api/admin/users
    if (path === '/api/admin/users' && method === 'GET') {
      const check = await requirePermission(env, actor, 'users.view');
      if (check.ok === false) return check.response;

      await ensureVideoPermissionsCatalog(db).catch(() => undefined);

      const totalPermsRow = await db
        .prepare('SELECT COUNT(*) AS cnt FROM permissions')
        .first<{ cnt: number }>();
      const totalPermsCount = Number(totalPermsRow?.cnt || 0);

      const rows = await db
        .prepare(
          `SELECT
             u.id,
             u.email,
             u.name,
             u.role,
             u.status,
             u.last_login_at,
             u.created_at,
             (SELECT COUNT(*) FROM user_permissions up WHERE up.user_id = u.id OR CAST(up.user_id AS TEXT) = CAST(u.id AS TEXT)) AS granted_count
           FROM users u
           ORDER BY
             CASE u.role WHEN 'admin' THEN 0 WHEN 'staff' THEN 1 ELSE 2 END,
             u.created_at DESC`
        )
        .all<{
          id: string | number | null;
          email: string;
          name: string;
          role: UserRole;
          status: UserStatus;
          last_login_at: string | null;
          created_at: string;
          granted_count: number;
        }>();

      const usersList = (rows.results || []).map((u) => ({
        id: u.id ?? '',
        email: u.email,
        name: u.name,
        role: u.role,
        status: u.status,
        lastLoginAt: u.last_login_at,
        createdAt: u.created_at,
        permissionsCount:
          u.role === 'admin'
            ? totalPermsCount
            : u.role === 'staff'
              ? Number(u.granted_count || 0)
              : 0,
        totalPermissionsAvailable: totalPermsCount,
      }));

      return jsonResp({ users: usersList });
    }

    // POST /api/admin/users/invite
    if (path === '/api/admin/users/invite' && method === 'POST') {
      const check = await requirePermission(env, actor, 'users.invite');
      if (check.ok === false) return check.response;

      const body = await readJsonBody(request);
      const email = normalizeEmail(body.email);
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';

      if (!isValidEmail(email)) {
        return jsonResp({ error: 'يرجى إدخال بريد إلكتروني صحيح للموظف.' }, 400);
      }

      const existing = await db
        .prepare('SELECT id, status FROM users WHERE LOWER(TRIM(email)) = ? LIMIT 1')
        .bind(email)
        .first<{ id: string | number | null; status: UserStatus }>();

      if (existing) {
        return jsonResp(
          { error: 'هذا البريد الإلكتروني مسجل بالفعل في النظام.' },
          409
        );
      }

      const newUserId = crypto.randomUUID();
      const inviteToken = randomTokenBase64Url(32);
      const inviteTokenHash = await sha256Hex(inviteToken);
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const expiresAtIso = new Date(nowMs + 7 * 24 * 60 * 60 * 1000).toISOString();
      const displayName = name || email.split('@')[0];

      await db.batch([
        db
          .prepare(
            "INSERT INTO users (id, email, name, password_hash, role, status, invite_token_hash, invite_expires_at, created_at, updated_at) VALUES (?, ?, ?, '', 'staff', 'invited', ?, ?, ?, ?)"
          )
          .bind(newUserId, email, displayName, inviteTokenHash, expiresAtIso, nowIso, nowIso),
        buildAuditStatement(db, {
          actorUserId: actor.id,
          actorEmail: actor.email,
          action: 'user.invite',
          targetType: 'user',
          targetId: newUserId,
          details: { email, role: 'staff', expiresAt: expiresAtIso },
          ip: getClientIp(request),
          userAgent: getUserAgent(request),
          createdAt: nowIso,
        }),
      ]);

      return jsonResp(
        {
          ok: true,
          user: {
            id: newUserId,
            email,
            name: displayName,
            role: 'staff',
            status: 'invited',
          },
          invitePath: `/login?invite=${inviteToken}`,
          expiresAt: expiresAtIso,
        },
        201
      );
    }

    // POST /api/admin/users/:id/disable
    const disableMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/disable$/);
    if (disableMatch && method === 'POST') {
      const check = await requirePermission(env, actor, 'users.manage');
      if (check.ok === false) return check.response;

      const rawTargetId = decodeURIComponent(disableMatch[1]).trim();
      if (!rawTargetId) {
        return jsonResp({ error: 'المستخدم غير موجود.' }, 404);
      }

      const target = await db
        .prepare(
          'SELECT id, email, role, status FROM users WHERE id = ? OR CAST(id AS TEXT) = ? LIMIT 1'
        )
        .bind(rawTargetId, rawTargetId)
        .first<{ id: string | number | null; email: string; role: UserRole; status: UserStatus }>();

      if (!target) {
        return jsonResp({ error: 'المستخدم غير موجود.' }, 404);
      }
      if (target.id === null || target.id === undefined || String(target.id).trim() === '') {
        return jsonResp(
          { error: 'حساب المستخدم لا يملك معرّف UUID صالح في قاعدة البيانات.' },
          409
        );
      }
      if (String(target.id) === String(actor.id)) {
        return jsonResp({ error: 'لا يمكنك تعطيل حسابك الحالي.' }, 400);
      }

      const targetId = String(target.id).trim();
      const nowIso = new Date().toISOString();
      const ip = getClientIp(request);
      const userAgent = getUserAgent(request);

      await db.batch([
        db
          .prepare("UPDATE users SET status = 'disabled', updated_at = ? WHERE id = ? OR CAST(id AS TEXT) = ?")
          .bind(nowIso, target.id, targetId),
        db
          .prepare('UPDATE sessions SET revoked_at = ? WHERE (user_id = ? OR CAST(user_id AS TEXT) = ?) AND revoked_at IS NULL')
          .bind(nowIso, target.id, targetId),
        buildAuditStatement(db, {
          actorUserId: actor.id,
          actorEmail: actor.email,
          action: 'user.disable',
          targetType: 'user',
          targetId,
          details: { targetEmail: target.email, previousStatus: target.status },
          ip,
          userAgent,
          createdAt: nowIso,
        }),
      ]);

      return jsonResp({ ok: true, status: 'disabled' });
    }

    // POST /api/admin/users/:id/enable
    const enableMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/enable$/);
    if (enableMatch && method === 'POST') {
      const check = await requirePermission(env, actor, 'users.manage');
      if (check.ok === false) return check.response;

      const rawTargetId = decodeURIComponent(enableMatch[1]).trim();
      if (!rawTargetId) {
        return jsonResp({ error: 'المستخدم غير موجود.' }, 404);
      }

      const target = await db
        .prepare(
          'SELECT id, email, role, status, password_hash FROM users WHERE id = ? OR CAST(id AS TEXT) = ? LIMIT 1'
        )
        .bind(rawTargetId, rawTargetId)
        .first<{
          id: string | number | null;
          email: string;
          role: UserRole;
          status: UserStatus;
          password_hash: string;
        }>();

      if (!target) {
        return jsonResp({ error: 'المستخدم غير موجود.' }, 404);
      }
      if (target.id === null || target.id === undefined || String(target.id).trim() === '') {
        return jsonResp(
          { error: 'حساب المستخدم لا يملك معرّف UUID صالح في قاعدة البيانات.' },
          409
        );
      }
      if (!target.password_hash) {
        return jsonResp(
          { error: 'هذا الحساب لم يقبل الدعوة أو يضبط كلمة المرور بعد.' },
          400
        );
      }

      const targetId = String(target.id).trim();
      const nowIso = new Date().toISOString();
      const ip = getClientIp(request);
      const userAgent = getUserAgent(request);

      await db.batch([
        db
          .prepare("UPDATE users SET status = 'active', updated_at = ? WHERE id = ? OR CAST(id AS TEXT) = ?")
          .bind(nowIso, target.id, targetId),
        buildAuditStatement(db, {
          actorUserId: actor.id,
          actorEmail: actor.email,
          action: 'user.enable',
          targetType: 'user',
          targetId,
          details: { targetEmail: target.email, previousStatus: target.status },
          ip,
          userAgent,
          createdAt: nowIso,
        }),
      ]);

      return jsonResp({ ok: true, status: 'active' });
    }

    // GET /api/admin/users/:id/permissions
    const getPermsMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/permissions$/);
    if (getPermsMatch && method === 'GET') {
      const checkManage = await requirePermission(env, actor, 'permissions.manage');
      if (checkManage.ok === false) {
        const checkView = await requirePermission(env, actor, 'users.view');
        if (checkView.ok === false) return checkManage.response;
      }

      const rawTargetId = decodeURIComponent(getPermsMatch[1]).trim();
      if (!rawTargetId) {
        return jsonResp({ error: 'المستخدم غير موجود.' }, 404);
      }

      const target = await db
        .prepare(
          'SELECT id, email, name, role, status FROM users WHERE id = ? OR CAST(id AS TEXT) = ? LIMIT 1'
        )
        .bind(rawTargetId, rawTargetId)
        .first<{
          id: string | number | null;
          email: string;
          name: string;
          role: UserRole;
          status: UserStatus;
        }>();

      if (!target) {
        return jsonResp({ error: 'المستخدم غير موجود.' }, 404);
      }

      await ensureVideoPermissionsCatalog(db).catch(() => undefined);

      const targetIdStr = target.id !== null && target.id !== undefined ? String(target.id) : '';
      const [allPermsRes, grantedRes] = await Promise.all([
        db
          .prepare(
            'SELECT key, group_ar, label_ar, description_ar, sort_order FROM permissions ORDER BY sort_order ASC, key ASC'
          )
          .all<PermissionMeta>(),
        targetIdStr
          ? db
              .prepare(
                'SELECT permission_key, granted_at FROM user_permissions WHERE user_id = ? OR CAST(user_id AS TEXT) = ?'
              )
              .bind(target.id, targetIdStr)
              .all<{ permission_key: string; granted_at: string | null }>()
          : Promise.resolve({
              results: [] as Array<{ permission_key: string; granted_at: string | null }>,
              success: true,
            }),
      ]);

      const grantedKeys =
        target.role === 'admin'
          ? (allPermsRes.results || []).map((p) => p.key)
          : (grantedRes.results || []).map((r) => r.permission_key);

      return jsonResp({
        user: target,
        permissions: allPermsRes.results || [],
        grantedKeys,
      });
    }

    // POST /api/admin/users/:id/permissions/toggle
    const togglePermMatch = path.match(
      /^\/api\/admin\/users\/([^/]+)\/permissions\/toggle$/
    );
    if (togglePermMatch && method === 'POST') {
      const check = await requirePermission(env, actor, 'permissions.manage');
      if (check.ok === false) return check.response;

      const rawTargetId = decodeURIComponent(togglePermMatch[1]).trim();
      if (!rawTargetId) {
        return jsonResp({ error: 'المستخدم غير موجود.' }, 404);
      }

      const body = await readJsonBody(request);
      const permissionKey = typeof body.key === 'string' ? body.key.trim() : '';
      const grant =
        typeof body.grant === 'boolean'
          ? body.grant
          : body.grant === 'true' || body.grant === 1
            ? true
            : body.grant === 'false' || body.grant === 0
              ? false
              : null;

      if (!permissionKey) {
        return jsonResp({ error: 'مفتاح الصلاحية مطلوب.' }, 400);
      }
      if (grant === null) {
        return jsonResp({ error: 'قيمة grant مطلوبة (true أو false).' }, 400);
      }

      await ensureVideoPermissionsCatalog(db).catch(() => undefined);

      const [target, permExists] = await Promise.all([
        db
          .prepare(
            'SELECT id, email, role FROM users WHERE id = ? OR CAST(id AS TEXT) = ? LIMIT 1'
          )
          .bind(rawTargetId, rawTargetId)
          .first<{ id: string | number | null; email: string; role: UserRole }>(),
        db
          .prepare('SELECT key FROM permissions WHERE key = ? LIMIT 1')
          .bind(permissionKey)
          .first<{ key: string }>(),
      ]);

      if (!target) {
        return jsonResp({ error: 'المستخدم غير موجود.' }, 404);
      }
      if (target.id === null || target.id === undefined || String(target.id).trim() === '') {
        return jsonResp(
          { error: 'حساب المستخدم لا يملك معرّف UUID صالح في قاعدة البيانات.' },
          409
        );
      }
      if (!permExists) {
        return jsonResp({ error: 'الصلاحية المطلوبة غير موجودة.' }, 404);
      }
      if (target.role !== 'staff') {
        return jsonResp(
          { error: 'تعديل الصلاحيات الفردية متاح لحسابات الموظفين (staff) فقط.' },
          400
        );
      }

      const targetUserId = String(target.id).trim();
      const actorUserId = String(actor.id).trim();
      const nowIso = new Date().toISOString();
      const ip = getClientIp(request);
      const userAgent = getUserAgent(request);

      if (grant) {
        await db.batch([
          db
            .prepare(
              'INSERT OR IGNORE INTO user_permissions (user_id, permission_key, granted_by, granted_at) VALUES (?, ?, ?, ?)'
            )
            .bind(targetUserId, permissionKey, actorUserId || null, nowIso),
          buildAuditStatement(db, {
            actorUserId: actorUserId || actor.id,
            actorEmail: actor.email,
            action: 'permission.grant',
            targetType: 'user',
            targetId: targetUserId,
            details: { targetEmail: target.email, permissionKey },
            ip,
            userAgent,
            createdAt: nowIso,
          }),
        ]);
      } else {
        await db.batch([
          db
            .prepare(
              'DELETE FROM user_permissions WHERE (user_id = ? OR CAST(user_id AS TEXT) = ?) AND permission_key = ?'
            )
            .bind(target.id, targetUserId, permissionKey),
          buildAuditStatement(db, {
            actorUserId: actorUserId || actor.id,
            actorEmail: actor.email,
            action: 'permission.revoke',
            targetType: 'user',
            targetId: targetUserId,
            details: { targetEmail: target.email, permissionKey },
            ip,
            userAgent,
            createdAt: nowIso,
          }),
        ]);
      }

      return jsonResp({ ok: true, key: permissionKey, granted: grant });
    }

    // GET /api/admin/audit?page=1&limit=12&action=...
    if (path === '/api/admin/audit' && method === 'GET') {
      const check = await requirePermission(env, actor, 'audit.view');
      if (check.ok === false) return check.response;

      const actionFilter = (url.searchParams.get('action') || '').trim();
      const pageRaw = Number(url.searchParams.get('page') || 1);
      const limitRaw = Number(url.searchParams.get('limit') || 12);
      const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
      const limit =
        Number.isFinite(limitRaw) && limitRaw >= 1
          ? Math.min(100, Math.floor(limitRaw))
          : 12;
      const offset = (page - 1) * limit;

      const hasAction = Boolean(actionFilter && actionFilter !== 'all');
      const whereSql = hasAction ? 'WHERE action = ?' : '';
      const bindings = hasAction ? [actionFilter] : [];

      const [countRow, logsRes, actionsRes] = await Promise.all([
        db
          .prepare(`SELECT COUNT(*) AS cnt FROM audit_log ${whereSql}`)
          .bind(...bindings)
          .first<{ cnt: number }>(),
        db
          .prepare(
            `SELECT id, actor_user_id, actor_email, action, target_type, target_id, details, ip, user_agent, created_at
             FROM audit_log
             ${whereSql}
             ORDER BY id DESC
             LIMIT ? OFFSET ?`
          )
          .bind(...bindings, limit, offset)
          .all(),
        db
          .prepare('SELECT DISTINCT action FROM audit_log ORDER BY action ASC')
          .all<{ action: string }>(),
      ]);

      const total = Number(countRow?.cnt || 0);
      const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

      return jsonResp({
        logs: logsRes.results || [],
        actions: (actionsRes.results || []).map((a) => a.action),
        total,
        page,
        limit,
        totalPages,
      });
    }
  } catch (e: unknown) {
    return internalAuthErrorResponse(path, e);
  }

  return null;
}
