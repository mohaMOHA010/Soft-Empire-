import {
  type AuthD1Env,
  type AuthUserRecord,
  type D1Database,
  type D1PreparedStatement,
  authenticateD1Session,
  buildAuditStatement,
  constantTimeEqualStrings,
  getClientIp,
  getUserAgent,
  jsonResp,
  requirePermission,
  verifySameOrigin,
} from './authD1';

type SupportOperation = { key: string; labelAr: string; categorySlug: string };

export const SUPPORT_OPERATIONS: SupportOperation[] = [
  { key: 'frp', labelAr: 'إزالة حساب جوجل (FRP)', categorySlug: 'frp' },
  { key: 'format', labelAr: 'فورمات / إعادة ضبط', categorySlug: 'software-tools' },
  { key: 'flash', labelAr: 'فلاشة / سوفت وير', categorySlug: 'software-tools' },
  { key: 'icloud', labelAr: 'iCloud / Find My iPhone', categorySlug: 'icloud' },
  { key: 'mi_account', labelAr: 'حساب شاومي (Mi Cloud)', categorySlug: 'software-tools' },
  { key: 'imei', labelAr: 'IMEI / فك شفرة الشبكة', categorySlug: 'unlock' },
  {
    key: 'company_account',
    labelAr: 'حساب الشركة المصنعة (Oppo / Huawei / Honor)',
    categorySlug: 'software-tools',
  },
  { key: 'bootloader', labelAr: 'فتح البوت لودر', categorySlug: 'software-tools' },
];

const OPERATION_KEYS = new Set(SUPPORT_OPERATIONS.map((operation) => operation.key));
const SCHEMA_READY = new WeakSet<object>();
const SCHEMA_INFLIGHT = new WeakMap<object, Promise<void>>();

export async function ensureSupportSchema(db: D1Database | undefined): Promise<void> {
  if (!db) return;
  if (SCHEMA_READY.has(db)) return;
  const inflight = SCHEMA_INFLIGHT.get(db);
  if (inflight) {
    await inflight;
    return;
  }
  const task = (async () => {
    try {
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS support_devices (
             id TEXT PRIMARY KEY,
             brand TEXT NOT NULL,
             model_name TEXT NOT NULL,
             slug TEXT NOT NULL UNIQUE,
             search_text TEXT NOT NULL DEFAULT '',
             codes_text TEXT NOT NULL DEFAULT '',
             chipset TEXT NOT NULL DEFAULT '',
             chipset_family TEXT NOT NULL DEFAULT '',
             tool TEXT NOT NULL DEFAULT '',
             raw_functions TEXT NOT NULL DEFAULT '[]',
             notes TEXT NOT NULL DEFAULT '',
             source TEXT NOT NULL DEFAULT '',
             source_id TEXT NOT NULL DEFAULT '',
             status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
             created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
             updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
           )`
        )
        .run();
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS support_device_codes (
             device_id TEXT NOT NULL,
             code TEXT NOT NULL,
             PRIMARY KEY (device_id, code)
           )`
        )
        .run();
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS support_device_operations (
             device_id TEXT NOT NULL,
             operation TEXT NOT NULL,
             PRIMARY KEY (device_id, operation)
           )`
        )
        .run();
      await db
        .prepare('CREATE INDEX IF NOT EXISTS idx_support_brand ON support_devices(brand, model_name)')
        .run();
      await db.prepare('CREATE INDEX IF NOT EXISTS idx_support_status ON support_devices(status)').run();
      await db
        .prepare('CREATE INDEX IF NOT EXISTS idx_support_search ON support_devices(search_text)')
        .run();
      await db
        .prepare('CREATE INDEX IF NOT EXISTS idx_support_code ON support_device_codes(code)')
        .run();
      await db
        .prepare(
          'CREATE INDEX IF NOT EXISTS idx_support_operation ON support_device_operations(operation)'
        )
        .run();
      await db
        .prepare(
          'CREATE INDEX IF NOT EXISTS idx_support_source ON support_devices(source, source_id)'
        )
        .run();
      SCHEMA_READY.add(db);
    } catch (err) {
      console.error('[support] schema error:', err);
    } finally {
      SCHEMA_INFLIGHT.delete(db);
    }
  })();
  SCHEMA_INFLIGHT.set(db, task);
  await task;
}

function normalizeBrand(value: unknown): string {
  const raw = String(value || '').trim();
  return raw.slice(0, 40) || 'Generic';
}

function normalizeOperation(value: unknown): string {
  const raw = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (OPERATION_KEYS.has(raw)) return raw;
  const aliases: Record<string, string> = {
    google: 'frp',
    google_account: 'frp',
    unlock: 'imei',
    network: 'imei',
    network_unlock: 'imei',
    carrier: 'imei',
    find_my: 'icloud',
    fmi: 'icloud',
    reset: 'format',
    factory_reset: 'format',
    firmware: 'flash',
    mi: 'mi_account',
    micloud: 'mi_account',
    mdm: 'company_account',
    company: 'company_account',
  };
  return aliases[raw] || '';
}

function normalizeCodes(input: unknown): string[] {
  const parts: unknown[] = Array.isArray(input) ? input : [input];
  const pieces: string[] = [];
  for (const part of parts) {
    String(part ?? '')
      .split(/[,|;]/)
      .forEach((piece) => pieces.push(piece));
  }
  return Array.from(
    new Set(
      pieces
        .map((code) => String(code || '').trim().toUpperCase().slice(0, 48))
        .filter((code) => code.length > 0)
    )
  ).slice(0, 12);
}

function normalizeOperations(input: unknown): string[] {
  const raw = Array.isArray(input)
    ? input
    : String(input || '')
        .split(/[,|;]/)
        .map((value) => value);
  return Array.from(
    new Set(raw.map(normalizeOperation).filter((key) => key.length > 0))
  ).slice(0, 12);
}

function buildSearchText(modelName: string, codes: string[]): string {
  return `${modelName} ${codes.join(' ')}`.toLowerCase().replace(/\s+/g, ' ').trim();
}

function slugifyDevice(brand: string, modelName: string, id: string): string {
  const base = `${brand} ${modelName}`
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return `${base || 'device'}-${id.slice(0, 6)}`;
}

const BATCH_STMT_LIMIT = 200;

async function runBatched(
  db: D1Database,
  statements: D1PreparedStatement[]
): Promise<void> {
  for (let i = 0; i < statements.length; i += BATCH_STMT_LIMIT) {
    const chunk = statements.slice(i, i + BATCH_STMT_LIMIT);
    if (chunk.length > 0) {
      await db.batch(chunk);
    }
  }
}

async function writeChildren(
  db: D1Database,
  deviceId: string,
  codes: string[],
  operations: string[]
): Promise<void> {
  const stmts: D1PreparedStatement[] = [
    db.prepare('DELETE FROM support_device_codes WHERE device_id = ?').bind(deviceId),
    db.prepare('DELETE FROM support_device_operations WHERE device_id = ?').bind(deviceId),
  ];
  for (const code of codes) {
    stmts.push(
      db
        .prepare('INSERT OR IGNORE INTO support_device_codes (device_id, code) VALUES (?, ?)')
        .bind(deviceId, code)
    );
  }
  for (const operation of operations) {
    stmts.push(
      db
        .prepare(
          'INSERT OR IGNORE INTO support_device_operations (device_id, operation) VALUES (?, ?)'
        )
        .bind(deviceId, operation)
    );
  }
  await runBatched(db, stmts);
}

function buildInsertDeviceStatements(
  db: D1Database,
  input: Record<string, unknown>
): { id: string; statements: D1PreparedStatement[] } | null {
  const brand = normalizeBrand(input?.brand);
  const modelName = String(input?.modelName ?? input?.model ?? input?.name ?? '')
    .trim()
    .slice(0, 140);
  if (!modelName) return null;
  const codes = normalizeCodes(input?.codes ?? input?.code ?? input?.model_codes);
  const operations = normalizeOperations(
    input?.operations ?? input?.operation ?? input?.functions
  );
  const rawList = input?.rawFunctions ?? input?.functions;
  const rawFunctions = Array.isArray(rawList)
    ? rawList.map((value: unknown) => String(value || '').slice(0, 160)).slice(0, 40)
    : [];
  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const statements: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO support_devices
           (id, brand, model_name, slug, search_text, codes_text, chipset, chipset_family, tool, raw_functions, notes, source, source_id, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        brand,
        modelName,
        slugifyDevice(brand, modelName, id),
        buildSearchText(modelName, codes),
        codes.join(' | '),
        String(input?.chipset || '').trim().slice(0, 60),
        String(input?.chipsetFamily || input?.chipset_family || '').trim().slice(0, 40),
        String(input?.tool || input?.tool_key || '').trim().slice(0, 40),
        JSON.stringify(rawFunctions),
        String(input?.notes || '').trim().slice(0, 500),
        String(input?.source || '').trim().slice(0, 40),
        String(input?.sourceId ?? input?.source_id ?? '').trim().slice(0, 40),
        String(input?.status || '').toLowerCase() === 'draft' ? 'draft' : 'published',
        nowIso,
        nowIso
      ),
  ];
  for (const code of codes) {
    statements.push(
      db
        .prepare('INSERT OR IGNORE INTO support_device_codes (device_id, code) VALUES (?, ?)')
        .bind(id, code)
    );
  }
  for (const operation of operations) {
    statements.push(
      db
        .prepare(
          'INSERT OR IGNORE INTO support_device_operations (device_id, operation) VALUES (?, ?)'
        )
        .bind(id, operation)
    );
  }
  return { id, statements };
}

async function insertDevice(
  db: D1Database,
  input: Record<string, unknown>
): Promise<string | null> {
  const built = buildInsertDeviceStatements(db, input);
  if (!built) return null;
  await runBatched(db, built.statements);
  return built.id;
}

const DEVICE_SELECT = `d.id, d.brand, d.model_name, d.slug, d.chipset, d.chipset_family, d.tool,
  d.raw_functions, d.notes, d.source, d.status, d.updated_at,
  (SELECT GROUP_CONCAT(c.code, '|') FROM support_device_codes c WHERE c.device_id = d.id) AS codes,
  (SELECT GROUP_CONCAT(o.operation, '|') FROM support_device_operations o WHERE o.device_id = d.id) AS ops`;

function mapDeviceRow(row: Record<string, unknown> | null) {
  if (!row) return null;
  let rawFunctions: string[] = [];
  try {
    const parsed = JSON.parse(String(row.raw_functions || '[]'));
    if (Array.isArray(parsed)) rawFunctions = parsed.map((value) => String(value));
  } catch {
    rawFunctions = [];
  }
  return {
    id: String(row.id || ''),
    brand: String(row.brand || 'Generic').trim(),
    modelName: String(row.model_name || '').trim(),
    slug: String(row.slug || '').trim(),
    chipset: String(row.chipset || '').trim(),
    chipsetFamily: String(row.chipset_family || '').trim(),
    tool: String(row.tool || '').trim(),
    notes: String(row.notes || '').trim(),
    source: String(row.source || '').trim(),
    status: String(row.status || 'published').trim(),
    updatedAt: String(row.updated_at || '').trim(),
    codes: Array.from(
      new Set(
        String(row.codes || '')
          .split('|')
          .map((code) => code.trim())
          .filter(Boolean)
      )
    ),
    operations: Array.from(
      new Set(
        String(row.ops || '')
          .split('|')
          .map((operation) => operation.trim())
          .filter(Boolean)
      )
    ),
    rawFunctions,
  };
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export async function handleSupportApi(
  request: Request,
  env?: AuthD1Env
): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  const isPublicList = path === '/api/support/devices' || path === '/api/support/devices/';
  const isAdminImport = path === '/api/admin/support/devices/import';
  const isAdminList =
    path === '/api/admin/support/devices' || path === '/api/admin/support/devices/';
  const isAdminHistory = path === '/api/admin/support/history';
  const adminItemMatch = path.match(/^\/api\/admin\/support\/devices\/([^/]+)\/?$/);

  if (
    !isPublicList &&
    !isAdminImport &&
    !isAdminList &&
    !isAdminHistory &&
    !adminItemMatch
  ) {
    return null;
  }

  try {
    if (env?.DB) {
      await ensureSupportSchema(env.DB);
    }

    if (isPublicList && method === 'GET') {
      if (!env?.DB) {
        return jsonResp({
          items: [],
          total: 0,
          page: 1,
          limit: 24,
          totalPages: 0,
          filters: { brands: [], operations: [] },
        });
      }
      const db = env.DB;
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();
      const brand = (url.searchParams.get('brand') || '').trim().toLowerCase();
      const operation = normalizeOperation(url.searchParams.get('operation') || '');
      const pageRaw = Number(url.searchParams.get('page') || 1);
      const limitRaw = Number(url.searchParams.get('limit') || 24);
      const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
      const limit =
        Number.isFinite(limitRaw) && limitRaw >= 1 ? Math.min(60, Math.floor(limitRaw)) : 24;
      const offset = (page - 1) * limit;

      const whereParts = ["d.status = 'published'"];
      const bindings: unknown[] = [];
      if (q) {
        whereParts.push('d.search_text LIKE ?');
        bindings.push(`%${q}%`);
      }
      if (brand && brand !== 'all') {
        whereParts.push('LOWER(d.brand) = ?');
        bindings.push(brand);
      }
      if (operation) {
        whereParts.push(
          'EXISTS (SELECT 1 FROM support_device_operations o WHERE o.device_id = d.id AND o.operation = ?)'
        );
        bindings.push(operation);
      }
      const whereSql = whereParts.join(' AND ');

      const [countRow, listRes, brandRows, operationRows] = await Promise.all([
        db
          .prepare(`SELECT COUNT(*) AS cnt FROM support_devices d WHERE ${whereSql}`)
          .bind(...bindings)
          .first<{ cnt: number }>(),
        db
          .prepare(
            `SELECT ${DEVICE_SELECT} FROM support_devices d
              WHERE ${whereSql}
              ORDER BY d.brand ASC, d.model_name ASC
              LIMIT ? OFFSET ?`
          )
          .bind(...bindings, limit, offset)
          .all<Record<string, unknown>>(),
        db
          .prepare(
            `SELECT d.brand AS brand, COUNT(*) AS cnt FROM support_devices d
              WHERE d.status = 'published' GROUP BY d.brand ORDER BY cnt DESC`
          )
          .all<{ brand: string; cnt: number }>(),
        db
          .prepare(
            `SELECT o.operation AS operation, COUNT(*) AS cnt
               FROM support_device_operations o
               JOIN support_devices d ON d.id = o.device_id
              WHERE d.status = 'published'
              GROUP BY o.operation`
          )
          .all<{ operation: string; cnt: number }>(),
      ]);

      const total = Number(countRow?.cnt || 0);
      const operationCounts = new Map<string, number>(
        (operationRows.results || []).map((row) => [
          String(row.operation || ''),
          Number(row.cnt || 0),
        ])
      );

      return jsonResp({
        items: (listRes.results || []).map(mapDeviceRow),
        total,
        page,
        limit,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
        filters: {
          brands: (brandRows.results || [])
            .map((row) => ({ key: String(row.brand || ''), count: Number(row.cnt || 0) }))
            .filter((entry) => entry.key.length > 0),
          operations: SUPPORT_OPERATIONS.map((entry) => ({
            key: entry.key,
            labelAr: entry.labelAr,
            categorySlug: entry.categorySlug,
            count: operationCounts.get(entry.key) || 0,
          })),
        },
      });
    }

    if (isPublicList) return jsonResp({ error: 'Method not allowed' }, 405);

    // ---------- admin ----------
    const bearer = (request.headers.get('authorization') || '')
      .replace(/^Bearer\s+/i, '')
      .trim();
    const setupToken = String(env?.ADMIN_SETUP_TOKEN || '').trim();
    const usingSetupToken =
      setupToken.length > 0 &&
      bearer.length > 0 &&
      (await constantTimeEqualStrings(bearer, setupToken));

    let sessionUser: AuthUserRecord | null = null;
    if (!usingSetupToken) {
      if (method !== 'GET' && method !== 'HEAD') {
        if (!verifySameOrigin(request, env)) {
          return jsonResp({ error: 'طلب غير مصرح به: مصدر الطلب غير مطابق للموقع' }, 403);
        }
      }
      const session = await authenticateD1Session(request, env);
      if (!session) {
        if (!env?.DB) {
          return jsonResp({ error: 'قاعدة البيانات مش مربوطة', dbConfigured: false }, 503);
        }
        return jsonResp({ error: 'يجب تسجيل الدخول للمتابعة' }, 401);
      }
      const permCheck = await requirePermission(env, session.user, 'support.manage');
      if (permCheck.ok === false) return permCheck.response;
      sessionUser = session.user;
    }

    if (!env?.DB) {
      return jsonResp({ error: 'قاعدة البيانات مش مربوطة', dbConfigured: false }, 503);
    }

    const auditActorUserId: string | number | null = usingSetupToken
      ? null
      : sessionUser?.id ?? null;
    const auditActorEmail = usingSetupToken
      ? 'setup-token@local'
      : sessionUser?.email ?? 'unknown';
    const auditSourceDetails: Record<string, unknown> = usingSetupToken
      ? { actorSource: 'setup-token' }
      : {};
    const db = env.DB;

    if (isAdminImport && method === 'POST') {
      const body = await readJson(request);
      const rows = Array.isArray(body.rows) ? body.rows : [];
      if (rows.length === 0) return jsonResp({ error: 'مفيش صفوف في الطلب.' }, 400);
      if (rows.length > 400) {
        return jsonResp({ error: 'الحد الأقصى 400 صف في الطلب الواحد — قسّم الملف.' }, 400);
      }
      const mode =
        String(body.mode || 'merge').toLowerCase() === 'replace' ? 'replace' : 'merge';
      if (mode === 'replace') {
        await db.batch([
          db.prepare('DELETE FROM support_device_operations'),
          db.prepare('DELETE FROM support_device_codes'),
          db.prepare('DELETE FROM support_devices'),
        ]);
      }

      // في merge بس: نعرف الصفوف اللي أصلها موجودة، باستعلام واحد لكل source
      const existingKeys = new Set<string>();
      if (mode === 'merge') {
        const sources = Array.from(
          new Set(
            rows
              .map((row: unknown) => {
                const record =
                  row && typeof row === 'object' ? (row as Record<string, unknown>) : {};
                return String(record.source || '').trim();
              })
              .filter((value: string) => value.length > 0)
          )
        );
        for (const source of sources) {
          const existing = await db
            .prepare('SELECT source_id FROM support_devices WHERE source = ?')
            .bind(source)
            .all<{ source_id?: string | number | null }>();
          for (const found of existing.results || []) {
            existingKeys.add(`${source}:${String(found.source_id || '')}`);
          }
        }
      }

      let created = 0;
      let skipped = 0;
      const statements: D1PreparedStatement[] = [];
      for (const row of rows) {
        const record =
          row && typeof row === 'object' ? (row as Record<string, unknown>) : {};
        const sourceKey = `${String(record.source || '').trim()}:${String(
          record.sourceId ?? record.source_id ?? ''
        ).trim()}`;
        if (mode === 'merge' && sourceKey !== ':' && existingKeys.has(sourceKey)) {
          skipped += 1;
          continue;
        }
        const built = buildInsertDeviceStatements(db, record);
        if (built) {
          created += 1;
          statements.push(...built.statements);
          if (sourceKey !== ':') existingKeys.add(sourceKey);
        } else {
          skipped += 1;
        }
      }
      statements.push(
        buildAuditStatement(db, {
          actorUserId: auditActorUserId,
          actorEmail: auditActorEmail,
          action: 'support.import',
          targetType: 'support_device',
          targetId: 'bulk',
          details: {
            mode,
            created,
            skipped,
            received: rows.length,
            ...auditSourceDetails,
          },
          ip: getClientIp(request),
          userAgent: getUserAgent(request),
        })
      );
      await runBatched(db, statements);
      return jsonResp({ ok: true, created, skipped });
    }

    if (isAdminList && method === 'GET') {
      const statusFilter = (url.searchParams.get('status') || '').trim();
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();
      const pageRaw = Number(url.searchParams.get('page') || 1);
      const limitRaw = Number(url.searchParams.get('limit') || 25);
      const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
      const limit =
        Number.isFinite(limitRaw) && limitRaw >= 1 ? Math.min(100, Math.floor(limitRaw)) : 25;
      const offset = (page - 1) * limit;
      const whereParts: string[] = [];
      const bindings: unknown[] = [];
      if (statusFilter === 'draft' || statusFilter === 'published') {
        whereParts.push('d.status = ?');
        bindings.push(statusFilter);
      }
      if (q) {
        whereParts.push('d.search_text LIKE ?');
        bindings.push(`%${q}%`);
      }
      const whereClause = whereParts.length ? `WHERE ${whereParts.join(' AND ')}` : '';
      const [countRow, rows] = await Promise.all([
        db
          .prepare(`SELECT COUNT(*) AS cnt FROM support_devices d ${whereClause}`)
          .bind(...bindings)
          .first<{ cnt: number }>(),
        db
          .prepare(
            `SELECT ${DEVICE_SELECT} FROM support_devices d ${whereClause}
              ORDER BY d.updated_at DESC LIMIT ? OFFSET ?`
          )
          .bind(...bindings, limit, offset)
          .all<Record<string, unknown>>(),
      ]);
      const total = Number(countRow?.cnt || 0);
      return jsonResp({
        items: (rows.results || []).map(mapDeviceRow),
        total,
        page,
        limit,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      });
    }

    if (isAdminList && method === 'POST') {
      const body = await readJson(request);
      const id = await insertDevice(db, { ...body, source: body.source || 'manual' });
      if (!id) return jsonResp({ error: 'اسم الموديل مطلوب.' }, 400);
      await buildAuditStatement(db, {
        actorUserId: auditActorUserId,
        actorEmail: auditActorEmail,
        action: 'support.create',
        targetType: 'support_device',
        targetId: id,
        details: {
          brand: body.brand,
          modelName: body.modelName ?? body.model,
          ...auditSourceDetails,
        },
        ip: getClientIp(request),
        userAgent: getUserAgent(request),
      }).run();
      const row = await db
        .prepare(`SELECT ${DEVICE_SELECT} FROM support_devices d WHERE d.id = ?`)
        .bind(id)
        .first<Record<string, unknown>>();
      return jsonResp({ ok: true, item: mapDeviceRow(row) }, 201);
    }

    if (isAdminHistory && method === 'GET') {
      const deviceId = (url.searchParams.get('deviceId') || '').trim();
      const rows = await db
        .prepare(
          `SELECT action, actor_email, details, created_at
             FROM audit_log
            WHERE target_type = 'support_device'
              AND (? = '' OR target_id = ?)
            ORDER BY created_at DESC
            LIMIT 50`
        )
        .bind(deviceId, deviceId)
        .all()
        .catch(() => ({ results: [] }));
      return jsonResp({ items: rows.results || [] });
    }

    if (adminItemMatch) {
      const id = decodeURIComponent(adminItemMatch[1]).trim();
      const existing = await db
        .prepare('SELECT * FROM support_devices WHERE id = ? LIMIT 1')
        .bind(id)
        .first<Record<string, unknown>>();
      if (!existing) return jsonResp({ error: 'الجهاز غير موجود.' }, 404);

      if (method === 'GET') {
        const row = await db
          .prepare(`SELECT ${DEVICE_SELECT} FROM support_devices d WHERE d.id = ?`)
          .bind(id)
          .first<Record<string, unknown>>();
        return jsonResp({ item: mapDeviceRow(row) });
      }

      if (method === 'PATCH' || method === 'PUT') {
        const body = await readJson(request);
        const brand =
          body.brand !== undefined ? normalizeBrand(body.brand) : String(existing.brand || '');
        const modelName =
          body.modelName !== undefined || body.model !== undefined
            ? String(body.modelName ?? body.model ?? '')
                .trim()
                .slice(0, 140)
            : String(existing.model_name || '');
        if (!modelName) return jsonResp({ error: 'اسم الموديل مطلوب.' }, 400);
        const codes =
          body.codes !== undefined || body.code !== undefined
            ? normalizeCodes(body.codes ?? body.code)
            : String(existing.codes_text || '')
                .split('|')
                .map((code: string) => code.trim())
                .filter(Boolean);
        const operations =
          body.operations !== undefined || body.operation !== undefined
            ? normalizeOperations(body.operations ?? body.operation)
            : String(
                (
                  await db
                    .prepare(
                      "SELECT GROUP_CONCAT(operation, '|') AS ops FROM support_device_operations WHERE device_id = ?"
                    )
                    .bind(id)
                    .first<{ ops: string | null }>()
                )?.ops || ''
              )
                .split('|')
                .filter(Boolean);
        const nowIso = new Date().toISOString();
        await db
          .prepare(
            `UPDATE support_devices
                SET brand = ?, model_name = ?, search_text = ?, codes_text = ?, chipset = ?, chipset_family = ?,
                    tool = ?, notes = ?, status = ?, updated_at = ?
              WHERE id = ?`
          )
          .bind(
            brand,
            modelName,
            buildSearchText(modelName, codes),
            codes.join(' | '),
            body.chipset !== undefined
              ? String(body.chipset || '').trim().slice(0, 60)
              : existing.chipset,
            body.chipsetFamily !== undefined
              ? String(body.chipsetFamily || '').trim().slice(0, 40)
              : existing.chipset_family,
            body.tool !== undefined
              ? String(body.tool || '').trim().slice(0, 40)
              : existing.tool,
            body.notes !== undefined
              ? String(body.notes || '').trim().slice(0, 500)
              : existing.notes,
            body.status !== undefined
              ? String(body.status).toLowerCase() === 'draft'
                ? 'draft'
                : 'published'
              : existing.status,
            nowIso,
            id
          )
          .run();
        if (
          body.codes !== undefined ||
          body.code !== undefined ||
          body.operations !== undefined ||
          body.operation !== undefined
        ) {
          await writeChildren(db, id, codes, operations);
        }
        await buildAuditStatement(db, {
          actorUserId: auditActorUserId,
          actorEmail: auditActorEmail,
          action: 'support.update',
          targetType: 'support_device',
          targetId: id,
          details: { brand, modelName, codes, operations, ...auditSourceDetails },
          ip: getClientIp(request),
          userAgent: getUserAgent(request),
        }).run();
        const row = await db
          .prepare(`SELECT ${DEVICE_SELECT} FROM support_devices d WHERE d.id = ?`)
          .bind(id)
          .first<Record<string, unknown>>();
        return jsonResp({ ok: true, item: mapDeviceRow(row) });
      }

      if (method === 'DELETE') {
        if (!usingSetupToken && sessionUser) {
          const deletePerm = await requirePermission(env, sessionUser, 'support.delete');
          if (deletePerm.ok === false) return deletePerm.response;
        }
        await db.batch([
          db.prepare('DELETE FROM support_device_operations WHERE device_id = ?').bind(id),
          db.prepare('DELETE FROM support_device_codes WHERE device_id = ?').bind(id),
          db.prepare('DELETE FROM support_devices WHERE id = ?').bind(id),
          buildAuditStatement(db, {
            actorUserId: auditActorUserId,
            actorEmail: auditActorEmail,
            action: 'support.delete',
            targetType: 'support_device',
            targetId: id,
            details: {
              modelName: existing.model_name,
              brand: existing.brand,
              ...auditSourceDetails,
            },
            ip: getClientIp(request),
            userAgent: getUserAgent(request),
          }),
        ]);
        return jsonResp({ ok: true, id });
      }
    }

    return jsonResp({ error: 'Method not allowed' }, 405);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    console.error('[support] handler error:', err);
    return jsonResp(
      { error: 'حدث خطأ أثناء معالجة طلب الأجهزة المدعومة', detail },
      500
    );
  }
}
