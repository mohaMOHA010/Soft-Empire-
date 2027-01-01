import type { D1Database } from './authD1.ts';

/**
 * Zoom diagnostics: the phone-side numbers for the board viewer, posted by the
 * client so a black screen still reports what the DOM and the viewport were
 * doing at that moment.
 */
const READ_KEY = 'se-diag-7Q4m2x';
const MAX_BODY = 8192;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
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
        payload TEXT
      )`
    )
    .run();
  schemaReady = true;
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
      const raw = await request.text();
      if (raw.length > MAX_BODY) return json({ error: 'too large' }, 413);
      let body: Record<string, unknown>;
      try {
        body = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        return json({ error: 'bad json' }, 400);
      }
      await ensureSchema(db);
      const kind = String(body.kind ?? 'zoom').slice(0, 40);
      const ua = (request.headers.get('user-agent') || '').slice(0, 300);
      const country = (request.headers.get('cf-ipcountry') || '').slice(0, 8);
      await db
        .prepare(
          'INSERT INTO zoom_diag (created_at, kind, ua, country, payload) VALUES (?, ?, ?, ?, ?)'
        )
        .bind(
          new Date().toISOString(),
          kind,
          ua,
          country,
          JSON.stringify(body).slice(0, MAX_BODY)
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
