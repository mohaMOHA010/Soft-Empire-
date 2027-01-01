import type { D1Database } from './authD1.ts';

/**
 * Zoom diagnostics: the phone-side numbers for the board viewer, posted by the
 * client so a black screen still reports what the DOM and the viewport were
 * doing at that moment.
 *
 * Temporary and short-lived. Writes are capped in size, shape-checked and rate
 * limited per client; reads need a key. Delete this file, its route, the client
 * reporter and the zoom_diag table once the investigation closes.
 */
const READ_KEY = 'se-diag-7Q4m2x';
const MAX_BODY = 8192;
const MAX_KEYS = 40;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 600;
const MAX_ROWS = 20000;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
    },
  });
}

let schemaReady = false;
async function ensureSchema(db: D1Database): Promise<void> {
  if (schemaReady) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS zoom_diag (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at TEXT NOT NULL,
        kind TEXT,
        ua TEXT,
        country TEXT,
        ip TEXT,
        payload TEXT
      )`
    )
    .run();
  // Older rows predate the ip column; adding it is best effort.
  try {
    await db.prepare('ALTER TABLE zoom_diag ADD COLUMN ip TEXT').run();
  } catch {
    /* column already there */
  }
  schemaReady = true;
}

function clientHash(request: Request): string {
  const ip =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for') ||
    '';
  let h = 2166136261;
  for (let i = 0; i < ip.length; i++) {
    h ^= ip.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export async function handleZoomDiag(
  request: Request,
  db: D1Database | undefined
): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== '/api/diag/zoom') return null;
  if (!db) return json({ error: 'db unavailable' }, 503);
  const method = request.method.toUpperCase();

  try {
    if (method === 'POST') {
      const contentType = request.headers.get('content-type') || '';
      if (!contentType.toLowerCase().includes('application/json')) {
        return json({ error: 'json required' }, 415);
      }
      const raw = await request.text();
      if (raw.length > MAX_BODY) return json({ error: 'too large' }, 413);
      let body: unknown;
      try {
        body = JSON.parse(raw);
      } catch {
        return json({ error: 'bad json' }, 400);
      }
      if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        return json({ error: 'object required' }, 400);
      }
      const record = body as Record<string, unknown>;
      if (Object.keys(record).length > MAX_KEYS) {
        return json({ error: 'too many fields' }, 413);
      }
      if (typeof record.kind !== 'string' || record.kind.length === 0) {
        return json({ error: 'kind required' }, 400);
      }

      await ensureSchema(db);

      const ip = clientHash(request);
      const since = new Date(Date.now() - WINDOW_MS).toISOString();
      const recent = await db
        .prepare('SELECT COUNT(*) AS n FROM zoom_diag WHERE ip = ? AND created_at > ?')
        .bind(ip, since)
        .first<{ n: number }>();
      if (recent && Number(recent.n) >= MAX_PER_WINDOW) {
        return json({ error: 'rate limited' }, 429);
      }
      const total = await db
        .prepare('SELECT COUNT(*) AS n FROM zoom_diag')
        .first<{ n: number }>();
      if (total && Number(total.n) >= MAX_ROWS) {
        return json({ error: 'full' }, 507);
      }

      await db
        .prepare(
          'INSERT INTO zoom_diag (created_at, kind, ua, country, ip, payload) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .bind(
          new Date().toISOString(),
          record.kind.slice(0, 40),
          (request.headers.get('user-agent') || '').slice(0, 300),
          (request.headers.get('cf-ipcountry') || '').slice(0, 8),
          ip,
          JSON.stringify(record).slice(0, MAX_BODY)
        )
        .run();
      return json({ ok: true });
    }

    if (method === 'GET') {
      if (url.searchParams.get('key') !== READ_KEY) {
        return json({ error: 'forbidden' }, 403);
      }
      await ensureSchema(db);
      const limit = Math.min(
        200,
        Math.max(1, Number(url.searchParams.get('limit') || 50))
      );
      const res = await db
        .prepare(
          'SELECT id, created_at, kind, ua, country, payload FROM zoom_diag ORDER BY id DESC LIMIT ?'
        )
        .bind(limit)
        .all();
      return json({ count: res.results?.length ?? 0, rows: res.results ?? [] });
    }

    return json({ error: 'method not allowed' }, 405);
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : 'diagnostic write failed' },
      500
    );
  }
}
