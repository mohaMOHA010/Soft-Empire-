import type { D1Database } from './authD1';

export interface RateLimitResult {
  allowed: boolean;
  retryAfter: number;
  count: number;
  resetAt: number;
}

const ACCOUNTS_SCHEMA_READY = new WeakSet<D1Database>();
const ACCOUNTS_SCHEMA_INFLIGHT = new WeakMap<D1Database, Promise<void>>();

export async function ensureAccountsSchema(db: D1Database): Promise<void> {
  if (ACCOUNTS_SCHEMA_READY.has(db)) return;
  const inflight = ACCOUNTS_SCHEMA_INFLIGHT.get(db);
  if (inflight) {
    await inflight;
    return;
  }

  const task = (async () => {
    try {
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS rate_limits (
            key TEXT PRIMARY KEY,
            count INTEGER NOT NULL,
            reset_at INTEGER NOT NULL
          )`
        )
        .run();

      await db
        .prepare(
          'CREATE INDEX IF NOT EXISTS idx_rate_limits_reset ON rate_limits(reset_at)'
        )
        .run()
        .catch(() => undefined);

      const pragmaRes = await db
        .prepare('PRAGMA table_info(users)')
        .all<{ name: string }>()
        .catch(() => ({ results: [] as Array<{ name: string }> }));

      const cols = new Set(
        (pragmaRes.results || []).map((c) => String(c.name || '').toLowerCase())
      );

      if (cols.size > 0) {
        const missingDefs: Array<{ name: string; sql: string }> = [
          { name: 'username', sql: 'username TEXT' },
          { name: 'phone', sql: 'phone TEXT' },
          { name: 'email_normalized', sql: 'email_normalized TEXT' },
          { name: 'phone_normalized', sql: 'phone_normalized TEXT' },
          {
            name: 'moderation_flag',
            sql: "moderation_flag TEXT NOT NULL DEFAULT 'ok'",
          },
          {
            name: 'submission_count',
            sql: 'submission_count INTEGER NOT NULL DEFAULT 0',
          },
          { name: 'last_login_at', sql: 'last_login_at TEXT' },
        ];

        for (const col of missingDefs) {
          if (!cols.has(col.name)) {
            await db
              .prepare(`ALTER TABLE users ADD COLUMN ${col.sql}`)
              .run()
              .catch(() => undefined);
          }
        }

        await db
          .prepare(
            "UPDATE users SET email_normalized = LOWER(TRIM(email)) WHERE email_normalized IS NULL AND email IS NOT NULL AND TRIM(email) != ''"
          )
          .run()
          .catch(() => undefined);

        await db
          .prepare(
            'CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_unique ON users(LOWER(username)) WHERE username IS NOT NULL'
          )
          .run()
          .catch(() => undefined);

        await db
          .prepare(
            'CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_norm_unique ON users(email_normalized) WHERE email_normalized IS NOT NULL'
          )
          .run()
          .catch(() => undefined);

        await db
          .prepare(
            'CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone_norm_unique ON users(phone_normalized) WHERE phone_normalized IS NOT NULL'
          )
          .run()
          .catch(() => undefined);
      }

      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS deleted_users (
            id TEXT PRIMARY KEY,
            email TEXT,
            username TEXT,
            phone TEXT,
            role TEXT,
            deleted_by TEXT,
            deleted_at TEXT NOT NULL,
            details TEXT
          )`
        )
        .run()
        .catch(() => undefined);

      ACCOUNTS_SCHEMA_READY.add(db);
    } finally {
      ACCOUNTS_SCHEMA_INFLIGHT.delete(db);
    }
  })();

  ACCOUNTS_SCHEMA_INFLIGHT.set(db, task);
  await task;
}

const SESSION_ID_IS_TEXT_CACHE = new WeakMap<D1Database, boolean>();

export async function sessionIdIsText(db: D1Database): Promise<boolean> {
  const cached = SESSION_ID_IS_TEXT_CACHE.get(db);
  if (cached !== undefined) return cached;
  try {
    const pragma = await db
      .prepare('PRAGMA table_info(sessions)')
      .all<{ name: string; type: string }>();
    const idCol = (pragma.results || []).find(
      (col) => String(col.name || '').toLowerCase() === 'id'
    );
    const isText = Boolean(idCol && String(idCol.type || '').toUpperCase().includes('TEXT'));
    SESSION_ID_IS_TEXT_CACHE.set(db, isText);
    return isText;
  } catch {
    return false;
  }
}

export async function ensureRateLimitsTable(db: D1Database): Promise<void> {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS rate_limits (
        key TEXT PRIMARY KEY,
        count INTEGER NOT NULL,
        reset_at INTEGER NOT NULL
      )`
    )
    .run();
}

export async function checkRateLimit(
  db: D1Database,
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  await ensureRateLimitsTable(db);
  const nowSec = Math.floor(Date.now() / 1000);
  const nextReset = nowSec + Math.max(1, windowSeconds);

  await db
    .prepare(
      `INSERT INTO rate_limits (key, count, reset_at)
       VALUES (?, 1, ?)
       ON CONFLICT(key) DO UPDATE SET
         count = CASE WHEN rate_limits.reset_at <= ? THEN 1 ELSE rate_limits.count + 1 END,
         reset_at = CASE WHEN rate_limits.reset_at <= ? THEN ? ELSE rate_limits.reset_at END`
    )
    .bind(key, nextReset, nowSec, nowSec, nextReset)
    .run();

  const row = await db
    .prepare('SELECT count, reset_at FROM rate_limits WHERE key = ? LIMIT 1')
    .bind(key)
    .first<{ count: number; reset_at: number }>();

  const count = Number(row?.count || 1);
  const resetAt = Number(row?.reset_at || nextReset);
  const retryAfter = Math.max(1, resetAt - nowSec);

  return {
    allowed: count <= limit,
    retryAfter: count <= limit ? 0 : retryAfter,
    count,
    resetAt,
  };
}

export async function peekRateLimit(
  db: D1Database,
  key: string,
  limit: number
): Promise<RateLimitResult> {
  await ensureRateLimitsTable(db);
  const nowSec = Math.floor(Date.now() / 1000);
  const row = await db
    .prepare('SELECT count, reset_at FROM rate_limits WHERE key = ? LIMIT 1')
    .bind(key)
    .first<{ count: number; reset_at: number }>();

  if (!row || Number(row.reset_at) <= nowSec) {
    return { allowed: true, retryAfter: 0, count: 0, resetAt: nowSec };
  }

  const count = Number(row.count || 0);
  const resetAt = Number(row.reset_at);
  const allowed = count < limit;
  return {
    allowed,
    retryAfter: allowed ? 0 : Math.max(1, resetAt - nowSec),
    count,
    resetAt,
  };
}

export async function resetRateLimit(db: D1Database, key: string): Promise<void> {
  await db
    .prepare('DELETE FROM rate_limits WHERE key = ?')
    .bind(key)
    .run()
    .catch(() => undefined);
}

export function rateLimitExceededResponse(
  retryAfter: number,
  message = 'محاولات كثيرة جداً. حاول مرة أخرى لاحقاً.'
): Response {
  const safeRetry = Math.max(1, Math.ceil(retryAfter));
  return new Response(
    JSON.stringify({
      error: message,
      retryAfter: safeRetry,
    }),
    {
      status: 429,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Retry-After': String(safeRetry),
      },
    }
  );
}

export function normalizeUsername(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

export function isValidUsername(username: string): boolean {
  return /^[a-z0-9_]{3,30}$/.test(username);
}

export function normalizePhone(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let digits = raw.replace(/[^\d+]/g, '').trim();
  if (!digits) return '';
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (digits.startsWith('00')) digits = digits.slice(2);
  digits = digits.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('01')) {
    digits = `20${digits.slice(1)}`;
  }
  return digits;
}

export function isValidNormalizedPhone(phoneNorm: string): boolean {
  return /^\d{8,15}$/.test(phoneNorm);
}

export function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  str = str.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (/^[=+\-@\t]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
