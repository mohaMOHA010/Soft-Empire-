# صفحة «الأجهزة المدعومة» + إدارتها — الباتش الكامل

## الخلاصة

- **صفحة عامة** على `/supported-devices` («الأجهزة المدعومة» في القائمة بعد «الخدمات») + **شاشة إدارة** على `/admin/supported-devices`.
- **٣ جداول D1** مبنية لآلاف الصفوف: `support_devices` + `support_device_codes` + `support_device_operations`.
- **بيانات صاحبك كاملة**: 3,590 جهاز، 86 ماركة، 170 عملية مختلفة اتحوّلوا لـ 8 فلاتر. الملف مرفق مع الباتش (`support-devices-seed.json`, 1.0 MB) وسكربت استيراد بأمر واحد.
- **الإدارة بنفس نظام الصلاحيات الموجود** (`support.manage` / `support.delete`) — مش نظام تاني — وبسجل تدقيق لكل تعديل (مين عدّل إيه وامتى).
- كل تعديل بيظهر في الصفحة العامة **فورًا** (مفيش كاش على الـ API، ومفيش نشر).

## القرارات اللي خدتها

| القرار | الاختيار | ليه |
| --- | --- | --- |
| المسار | `/supported-devices` | إنجليزي زي باقي المسارات، ومش متعارض مع أي قسم |
| اسم القائمة | «الأجهزة المدعومة» | صياغة سؤال العميل نفسه |
| مكان القائمة | بعد «الخدمات» | الصفحة بتودّي على طلب خدمة |
| مسار الإدارة | `/admin/supported-devices` | نفس نمط `/admin/orders` و`/admin/users` |
| الصلاحيات | `support.manage` + `support.delete` في `ALL_PERMISSIONS_SEED` | نفس كتالوج الصلاحيات الموجود، وبيظهروا في شاشة صلاحيات الموظف تلقائيًا |

## البيانات اللي اتسحبت من موقع صاحبك

| البند | الرقم |
| --- | --- |
| صفوف `finder_devices` النشطة | **3,590** (مش 3,563 — الفرق 27 صف جديد) |
| ماركات | **86** (مش 75) |
| أكواد موديلات | موجودة لبعض الماركات بس (Samsung/Xiaomi/Tecno…)، وفاضية لآبل |
| عمليات مختلفة في بياناته | **170** اسم |
| أدوات | `unlocktool` 3,511 صف، `umt` 79 صف |
| صفوف ليها عملية واحدة على الأقل بعد التحويل | **3,590** (كلهم) |

**التحويل للفلاتر الثمانية:**

| فلترنا | بيغطي من بياناته | عدد الأجهزة |
| --- | --- | --- |
| FRP | Erase FRP / Erase FRP 2..10 / File Remove FRP / Huawei-FormatData-Frp | 3,246 |
| فورمات | Factory Reset / Factory Reset 2..10 / Safe Format / Remove Demo | 3,254 |
| فلاشة | Auth Flash / Testpoint Flash / Firmware / Samsung Odin / MTK Preloader / CustomDA / MTK Bypass / Skip PBL / TWRP / EngRoot / Fix DL | 2,267 |
| iCloud | iCloud Bypass Hello (كل نسخ iOS) / Ramdisk Bypass Hello | 97 |
| حساب شاومي | Reset MiCloud / Skip MiCloud / File Remove Mi Cloud | 184 |
| IMEI/شبكة | Repair Baseband / Repair Network / Restore Simlock / Sim Unlock / Repair NV Data / Wipe EFS | 292 |
| حساب شركة/ماركة | Erase Oppo ID / File Huawei ID / Erase HNID / Erase Flyme / Erase HWID / Erase VinID / Erase Knox / Erase OEMINFO | 217 |
| بوت لودر | Unlock Bootloader / Unlock Bootloader 2..4 | 184 |

**اللي مالوش فلتر** (Backup EFS, Read HW Info, Enable ADB, Disable OTA, Privacy Password, Read Account…) **مش ضايع**: محفوظ في عمود `raw_functions` وبيظهر في شاشة الإدارة، ومش بيظهر للعميل.

**مشاكل في بياناته لازم تتصلّح من شاشة الإدارة** (32 صف):
- 23 صف الماركة بتاعتهم `HiSilicon` (شركة شيبس) — المفروض تكون الماركة الحقيقية.
- 5 صفوف ماركتهم أسماء شيبس Spreadtrum: `SC7731E`, `SC9832E`, `SC9863A_32`, `SC9863A_64_V1`, `SC9863A_64_V2`.
- `Zenfone` (المفروض ASUS)، `Vllaon` (غلطة إملائية لـ Villaon)، `Mi` (المفروض Xiaomi)، وصف واحد ماركته `Please`.
- كمان: بياناته بتسمي الموديلات «Samsung A20s» و«Xiaomi Redmi Note 13» — يعني البحث بـ«Galaxy A55» مش هيلاقي حاجة (لأنها مكتوبة «Samsung A55»). ده سلوك بياناته مش خطأ في البحث.

---

## ١) ملف جديد: `src/worker/supportD1.ts`

```ts
import {
  authenticateD1Session,
  buildAuditStatement,
  getClientIp,
  getUserAgent,
  jsonResp,
  requirePermission,
  verifySameOrigin,
} from "./authD1";

type SupportOperation = { key: string; labelAr: string; categorySlug: string };

export const SUPPORT_OPERATIONS: SupportOperation[] = [
  { key: "frp", labelAr: "إزالة حساب جوجل (FRP)", categorySlug: "frp" },
  { key: "format", labelAr: "فورمات / إعادة ضبط", categorySlug: "software-tools" },
  { key: "flash", labelAr: "فلاشة / سوفت وير", categorySlug: "software-tools" },
  { key: "icloud", labelAr: "iCloud / Find My iPhone", categorySlug: "icloud" },
  { key: "mi_account", labelAr: "حساب شاومي (Mi Cloud)", categorySlug: "software-tools" },
  { key: "imei", labelAr: "IMEI / فك شفرة الشبكة", categorySlug: "unlock" },
  { key: "company_account", labelAr: "حساب الشركة المصنعة (Oppo / Huawei / Honor)", categorySlug: "software-tools" },
  { key: "bootloader", labelAr: "فتح البوت لودر", categorySlug: "software-tools" },
];

const OPERATION_KEYS = new Set(SUPPORT_OPERATIONS.map((operation) => operation.key));
const SCHEMA_READY = new WeakSet<object>();
const SCHEMA_INFLIGHT = new WeakMap<object, Promise<void>>();

export async function ensureSupportSchema(db: any) {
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
      await db.prepare("CREATE INDEX IF NOT EXISTS idx_support_brand ON support_devices(brand, model_name)").run();
      await db.prepare("CREATE INDEX IF NOT EXISTS idx_support_status ON support_devices(status)").run();
      await db.prepare("CREATE INDEX IF NOT EXISTS idx_support_search ON support_devices(search_text)").run();
      await db.prepare("CREATE INDEX IF NOT EXISTS idx_support_code ON support_device_codes(code)").run();
      await db.prepare("CREATE INDEX IF NOT EXISTS idx_support_operation ON support_device_operations(operation)").run();
      SCHEMA_READY.add(db);
    } catch (err) {
      console.error("[support] schema error:", err);
    } finally {
      SCHEMA_INFLIGHT.delete(db);
    }
  })();
  SCHEMA_INFLIGHT.set(db, task);
  await task;
}

function normalizeBrand(value: unknown): string {
  const raw = String(value || "").trim();
  return raw.slice(0, 40) || "Generic";
}

function normalizeOperation(value: unknown): string {
  const raw = String(value || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (OPERATION_KEYS.has(raw)) return raw;
  const aliases: Record<string, string> = {
    google: "frp",
    google_account: "frp",
    unlock: "imei",
    network: "imei",
    network_unlock: "imei",
    carrier: "imei",
    find_my: "icloud",
    fmi: "icloud",
    reset: "format",
    factory_reset: "format",
    firmware: "flash",
    mi: "mi_account",
    micloud: "mi_account",
    mdm: "company_account",
    company: "company_account",
  };
  return aliases[raw] || "";
}

function normalizeCodes(input: unknown): string[] {
  const raw = Array.isArray(input)
    ? input
    : String(input || "")
        .split(/[,|;]/)
        .map((value) => value);
  return Array.from(
    new Set(
      raw
        .map((code) => String(code || "").trim().toUpperCase().slice(0, 48))
        .filter((code) => code.length > 0)
    )
  ).slice(0, 12);
}

function normalizeOperations(input: unknown): string[] {
  const raw = Array.isArray(input)
    ? input
    : String(input || "")
        .split(/[,|;]/)
        .map((value) => value);
  return Array.from(new Set(raw.map(normalizeOperation).filter((key) => key.length > 0))).slice(0, 12);
}

function buildSearchText(modelName: string, codes: string[]): string {
  return `${modelName} ${codes.join(" ")}`.toLowerCase().replace(/\s+/g, " ").trim();
}

function slugifyDevice(brand: string, modelName: string, id: string): string {
  const base = `${brand} ${modelName}`
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${base || "device"}-${id.slice(0, 6)}`;
}

async function writeChildren(db: any, deviceId: string, codes: string[], operations: string[]) {
  await db.prepare("DELETE FROM support_device_codes WHERE device_id = ?").bind(deviceId).run();
  await db.prepare("DELETE FROM support_device_operations WHERE device_id = ?").bind(deviceId).run();
  for (const code of codes) {
    await db
      .prepare("INSERT OR IGNORE INTO support_device_codes (device_id, code) VALUES (?, ?)")
      .bind(deviceId, code)
      .run();
  }
  for (const operation of operations) {
    await db
      .prepare("INSERT OR IGNORE INTO support_device_operations (device_id, operation) VALUES (?, ?)")
      .bind(deviceId, operation)
      .run();
  }
}

async function insertDevice(db: any, input: any) {
  const brand = normalizeBrand(input?.brand);
  const modelName = String(input?.modelName ?? input?.model ?? input?.name ?? "").trim().slice(0, 140);
  if (!modelName) return null;
  const codes = normalizeCodes(input?.codes ?? input?.code ?? input?.model_codes);
  const operations = normalizeOperations(input?.operations ?? input?.operation ?? input?.functions);
  const rawFunctions = Array.isArray(input?.rawFunctions ?? input?.functions)
    ? (input.rawFunctions ?? input.functions).map((value: unknown) => String(value || "").slice(0, 160)).slice(0, 40)
    : [];
  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  await db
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
      codes.join(" | "),
      String(input?.chipset || "").trim().slice(0, 60),
      String(input?.chipsetFamily || input?.chipset_family || "").trim().slice(0, 40),
      String(input?.tool || input?.tool_key || "").trim().slice(0, 40),
      JSON.stringify(rawFunctions),
      String(input?.notes || "").trim().slice(0, 500),
      String(input?.source || "").trim().slice(0, 40),
      String(input?.sourceId ?? input?.source_id ?? "").trim().slice(0, 40),
      String(input?.status || "").toLowerCase() === "draft" ? "draft" : "published",
      nowIso,
      nowIso
    )
    .run();
  await writeChildren(db, id, codes, operations);
  return id;
}

const DEVICE_SELECT = `d.id, d.brand, d.model_name, d.slug, d.chipset, d.chipset_family, d.tool,
  d.raw_functions, d.notes, d.source, d.status, d.updated_at,
  (SELECT GROUP_CONCAT(c.code, '|') FROM support_device_codes c WHERE c.device_id = d.id) AS codes,
  (SELECT GROUP_CONCAT(o.operation, '|') FROM support_device_operations o WHERE o.device_id = d.id) AS ops`;

function mapDeviceRow(row: any) {
  let rawFunctions: string[] = [];
  try {
    const parsed = JSON.parse(String(row.raw_functions || "[]"));
    if (Array.isArray(parsed)) rawFunctions = parsed.map((value) => String(value));
  } catch {
    rawFunctions = [];
  }
  return {
    id: row.id,
    brand: (row.brand || "Generic").trim(),
    modelName: (row.model_name || "").trim(),
    slug: (row.slug || "").trim(),
    chipset: (row.chipset || "").trim(),
    chipsetFamily: (row.chipset_family || "").trim(),
    tool: (row.tool || "").trim(),
    notes: (row.notes || "").trim(),
    source: (row.source || "").trim(),
    status: (row.status || "published").trim(),
    updatedAt: (row.updated_at || "").trim(),
    codes: String(row.codes || "").split("|").map((code) => code.trim()).filter(Boolean),
    operations: String(row.ops || "").split("|").map((operation) => operation.trim()).filter(Boolean),
    rawFunctions,
  };
}

async function readJson(request: Request) {
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === "object" ? (parsed as any) : {};
  } catch {
    return {} as any;
  }
}

export async function handleSupportApi(request: Request, env: any) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  const isPublicList = path === "/api/support/devices" || path === "/api/support/devices/";
  const isAdminImport = path === "/api/admin/support/devices/import";
  const isAdminList = path === "/api/admin/support/devices" || path === "/api/admin/support/devices/";
  const isAdminHistory = path === "/api/admin/support/history";
  const adminItemMatch = path.match(/^\/api\/admin\/support\/devices\/([^/]+)\/?$/);

  if (!isPublicList && !isAdminImport && !isAdminList && !isAdminHistory && !adminItemMatch) {
    return null;
  }

  try {
    if (env?.DB) {
      await ensureSupportSchema(env.DB);
    }

    if (isPublicList && method === "GET") {
      if (!env?.DB) {
        return jsonResp({ items: [], total: 0, page: 1, limit: 24, totalPages: 0, filters: { brands: [], operations: [] } });
      }
      const db = env.DB;
      const q = (url.searchParams.get("q") || "").trim().toLowerCase();
      const brand = (url.searchParams.get("brand") || "").trim().toLowerCase();
      const operation = normalizeOperation(url.searchParams.get("operation") || "");
      const pageRaw = Number(url.searchParams.get("page") || 1);
      const limitRaw = Number(url.searchParams.get("limit") || 24);
      const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
      const limit = Number.isFinite(limitRaw) && limitRaw >= 1 ? Math.min(60, Math.floor(limitRaw)) : 24;
      const offset = (page - 1) * limit;

      const whereParts = ["d.status = 'published'"];
      const bindings: unknown[] = [];
      if (q) {
        whereParts.push("d.search_text LIKE ?");
        bindings.push(`%${q}%`);
      }
      if (brand && brand !== "all") {
        whereParts.push("LOWER(d.brand) = ?");
        bindings.push(brand);
      }
      if (operation) {
        whereParts.push("EXISTS (SELECT 1 FROM support_device_operations o WHERE o.device_id = d.id AND o.operation = ?)");
        bindings.push(operation);
      }
      const whereSql = whereParts.join(" AND ");

      const [countRow, listRes, brandRows, operationRows] = await Promise.all([
        db.prepare(`SELECT COUNT(*) AS cnt FROM support_devices d WHERE ${whereSql}`).bind(...bindings).first(),
        db
          .prepare(
            `SELECT ${DEVICE_SELECT} FROM support_devices d
              WHERE ${whereSql}
              ORDER BY d.brand ASC, d.model_name ASC
              LIMIT ? OFFSET ?`
          )
          .bind(...bindings, limit, offset)
          .all(),
        db
          .prepare(
            `SELECT d.brand AS brand, COUNT(*) AS cnt FROM support_devices d
              WHERE d.status = 'published' GROUP BY d.brand ORDER BY cnt DESC`
          )
          .all(),
        db
          .prepare(
            `SELECT o.operation AS operation, COUNT(*) AS cnt
               FROM support_device_operations o
               JOIN support_devices d ON d.id = o.device_id
              WHERE d.status = 'published'
              GROUP BY o.operation`
          )
          .all(),
      ]);

      const total = Number(countRow?.cnt || 0);
      const operationCounts = new Map<string, number>(
        (operationRows.results || []).map((row: any) => [String(row.operation || ""), Number(row.cnt || 0)])
      );

      return jsonResp({
        items: (listRes.results || []).map(mapDeviceRow),
        total,
        page,
        limit,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
        filters: {
          brands: (brandRows.results || [])
            .map((row: any) => ({ key: String(row.brand || ""), count: Number(row.cnt || 0) }))
            .filter((entry: { key: string }) => entry.key.length > 0),
          operations: SUPPORT_OPERATIONS.map((entry) => ({
            key: entry.key,
            labelAr: entry.labelAr,
            categorySlug: entry.categorySlug,
            count: operationCounts.get(entry.key) || 0,
          })),
        },
      });
    }

    if (isPublicList) return jsonResp({ error: "Method not allowed" }, 405);

    // ---------- admin ----------
    const bearer = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
    const setupToken = String(env?.ADMIN_SETUP_TOKEN || "");
    const usingSetupToken = Boolean(setupToken) && bearer.length > 0 && bearer === setupToken;

    if (!usingSetupToken) {
      if (method !== "GET" && method !== "HEAD") {
        if (!verifySameOrigin(request, env)) {
          return jsonResp({ error: "طلب غير مصرح به: مصدر الطلب غير مطابق للموقع" }, 403);
        }
      }
      const session = await authenticateD1Session(request, env);
      if (!session) {
        if (!env?.DB) return jsonResp({ error: "قاعدة البيانات مش مربوطة", dbConfigured: false }, 503);
        return jsonResp({ error: "يجب تسجيل الدخول للمتابعة" }, 401);
      }
      const permCheck = await requirePermission(env, session.user, "support.manage");
      if (permCheck.ok === false) return permCheck.response;
      (request as any).__supportActor = session.user;
    }
    const actor = (request as any).__supportActor || { id: "setup-token", email: "setup-token@local" };
    const db = env.DB;

    if (isAdminImport && method === "POST") {
      const body = await readJson(request);
      const rows = Array.isArray(body.rows) ? body.rows : [];
      if (rows.length === 0) return jsonResp({ error: "مفيش صفوف في الطلب." }, 400);
      if (rows.length > 400) return jsonResp({ error: "الحد الأقصى 400 صف في الطلب الواحد — قسّم الملف." }, 400);
      if (String(body.mode || "merge").toLowerCase() === "replace") {
        await db.batch([
          db.prepare("DELETE FROM support_device_operations"),
          db.prepare("DELETE FROM support_device_codes"),
          db.prepare("DELETE FROM support_devices"),
        ]);
      }
      let created = 0;
      let skipped = 0;
      for (const row of rows) {
        const id = await insertDevice(db, row);
        if (id) created += 1;
        else skipped += 1;
      }
      await buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: "support.import",
        targetType: "support_device",
        targetId: "bulk",
        details: { mode: body.mode || "merge", created, skipped, received: rows.length },
        ip: getClientIp(request),
        userAgent: getUserAgent(request),
      }).run();
      return jsonResp({ ok: true, created, skipped });
    }

    if (isAdminList && method === "GET") {
      const statusFilter = (url.searchParams.get("status") || "").trim();
      const q = (url.searchParams.get("q") || "").trim().toLowerCase();
      const pageRaw = Number(url.searchParams.get("page") || 1);
      const limitRaw = Number(url.searchParams.get("limit") || 25);
      const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
      const limit = Number.isFinite(limitRaw) && limitRaw >= 1 ? Math.min(100, Math.floor(limitRaw)) : 25;
      const offset = (page - 1) * limit;
      const whereParts: string[] = [];
      const bindings: unknown[] = [];
      if (statusFilter === "draft" || statusFilter === "published") {
        whereParts.push("d.status = ?");
        bindings.push(statusFilter);
      }
      if (q) {
        whereParts.push("d.search_text LIKE ?");
        bindings.push(`%${q}%`);
      }
      const whereClause = whereParts.length ? `WHERE ${whereParts.join(" AND ")}` : "";
      const [countRow, rows] = await Promise.all([
        db.prepare(`SELECT COUNT(*) AS cnt FROM support_devices d ${whereClause}`).bind(...bindings).first(),
        db
          .prepare(
            `SELECT ${DEVICE_SELECT} FROM support_devices d ${whereClause}
              ORDER BY d.updated_at DESC LIMIT ? OFFSET ?`
          )
          .bind(...bindings, limit, offset)
          .all(),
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

    if (isAdminList && method === "POST") {
      const body = await readJson(request);
      const id = await insertDevice(db, { ...body, source: body.source || "manual" });
      if (!id) return jsonResp({ error: "اسم الموديل مطلوب." }, 400);
      await buildAuditStatement(db, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: "support.create",
        targetType: "support_device",
        targetId: id,
        details: { brand: body.brand, modelName: body.modelName ?? body.model },
        ip: getClientIp(request),
        userAgent: getUserAgent(request),
      }).run();
      const row = await db.prepare(`SELECT ${DEVICE_SELECT} FROM support_devices d WHERE d.id = ?`).bind(id).first();
      return jsonResp({ ok: true, item: mapDeviceRow(row) }, 201);
    }

    if (isAdminHistory && method === "GET") {
      const deviceId = (url.searchParams.get("deviceId") || "").trim();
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
      const existing = await db.prepare("SELECT * FROM support_devices WHERE id = ? LIMIT 1").bind(id).first();
      if (!existing) return jsonResp({ error: "الجهاز غير موجود." }, 404);

      if (method === "GET") {
        const row = await db.prepare(`SELECT ${DEVICE_SELECT} FROM support_devices d WHERE d.id = ?`).bind(id).first();
        return jsonResp({ item: mapDeviceRow(row) });
      }

      if (method === "PATCH" || method === "PUT") {
        const body = await readJson(request);
        const brand = body.brand !== undefined ? normalizeBrand(body.brand) : existing.brand;
        const modelName =
          body.modelName !== undefined || body.model !== undefined
            ? String(body.modelName ?? body.model ?? "").trim().slice(0, 140)
            : existing.model_name;
        if (!modelName) return jsonResp({ error: "اسم الموديل مطلوب." }, 400);
        const codes = body.codes !== undefined || body.code !== undefined
          ? normalizeCodes(body.codes ?? body.code)
          : String(existing.codes_text || "").split("|").map((code: string) => code.trim()).filter(Boolean);
        const operations = body.operations !== undefined || body.operation !== undefined
          ? normalizeOperations(body.operations ?? body.operation)
          : String(
              (
                await db
                  .prepare("SELECT GROUP_CONCAT(operation, '|') AS ops FROM support_device_operations WHERE device_id = ?")
                  .bind(id)
                  .first()
              )?.ops || ""
            ).split("|").filter(Boolean);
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
            codes.join(" | "),
            body.chipset !== undefined ? String(body.chipset || "").trim().slice(0, 60) : existing.chipset,
            body.chipsetFamily !== undefined
              ? String(body.chipsetFamily || "").trim().slice(0, 40)
              : existing.chipset_family,
            body.tool !== undefined ? String(body.tool || "").trim().slice(0, 40) : existing.tool,
            body.notes !== undefined ? String(body.notes || "").trim().slice(0, 500) : existing.notes,
            body.status !== undefined
              ? String(body.status).toLowerCase() === "draft"
                ? "draft"
                : "published"
              : existing.status,
            nowIso,
            id
          )
          .run();
        if (body.codes !== undefined || body.code !== undefined || body.operations !== undefined || body.operation !== undefined) {
          await writeChildren(db, id, codes, operations);
        }
        await buildAuditStatement(db, {
          actorUserId: actor.id,
          actorEmail: actor.email,
          action: "support.update",
          targetType: "support_device",
          targetId: id,
          details: { brand, modelName, codes, operations },
          ip: getClientIp(request),
          userAgent: getUserAgent(request),
        }).run();
        const row = await db.prepare(`SELECT ${DEVICE_SELECT} FROM support_devices d WHERE d.id = ?`).bind(id).first();
        return jsonResp({ ok: true, item: mapDeviceRow(row) });
      }

      if (method === "DELETE") {
        if (!usingSetupToken) {
          const deletePerm = await requirePermission(env, actor, "support.delete");
          if (deletePerm.ok === false) return deletePerm.response;
        }
        await db.batch([
          db.prepare("DELETE FROM support_device_operations WHERE device_id = ?").bind(id),
          db.prepare("DELETE FROM support_device_codes WHERE device_id = ?").bind(id),
          db.prepare("DELETE FROM support_devices WHERE id = ?").bind(id),
          buildAuditStatement(db, {
            actorUserId: actor.id,
            actorEmail: actor.email,
            action: "support.delete",
            targetType: "support_device",
            targetId: id,
            details: { modelName: existing.model_name, brand: existing.brand },
            ip: getClientIp(request),
            userAgent: getUserAgent(request),
          }),
        ]);
        return jsonResp({ ok: true, id });
      }
    }

    return jsonResp({ error: "Method not allowed" }, 405);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    console.error("[support] handler error:", err);
    return jsonResp({ error: "حدث خطأ أثناء معالجة طلب الأجهزة المدعومة", detail }, 500);
  }
}
```

## ٢) تعديل `src/worker/authD1.ts` — سطرين

**أ) بعد باقي الـ imports:**

```ts
import { handleSupportApi } from "./supportD1";
```

**ب) في سلسلة الـ handlers، بعد بلوك `handleSchematicsApi` (أو بعد `handleMaintenanceApi` لو لسه مركّبتش المخططات):**

```ts
    const supportResponse = await handleSupportApi(request, env);
    if (supportResponse) {
      return supportResponse;
    }
```

## ٣) تعديل `src/worker/videoSchemaD1.ts` — صلاحيتين في `ALL_PERMISSIONS_SEED`

```ts
  {
    key: "support.manage",
    group_ar: "الأجهزة المدعومة",
    label_ar: "إدارة الأجهزة المدعومة",
    description_ar: "إضافة وتعديل أجهزة مكتشف التوافق والعمليات المدعومة لكل جهاز",
    sort_order: 66,
  },
  {
    key: "support.delete",
    group_ar: "الأجهزة المدعومة",
    label_ar: "حذف الأجهزة المدعومة",
    description_ar: "حذف جهاز من مكتشف التوافق نهائيًا",
    sort_order: 67,
  },
```

---

## ٤) ملف جديد: `src/pages/SupportedDevicesPage.tsx`

```tsx
import { useEffect, useMemo, useState } from "react";
import { apiUrl } from "@/lib/api";
import { setPageMeta } from "@/lib/seo";
import { Check, Cpu, MessageCircle, Search, Smartphone, X } from "lucide-react";

type DeviceItem = {
  id: string;
  brand: string;
  modelName: string;
  codes: string[];
  chipset: string;
  chipsetFamily: string;
  tool: string;
  operations: string[];
  notes: string;
};

type OperationFilter = { key: string; labelAr: string; categorySlug: string; count: number };

type Props = { onNavigate: (path: string, options?: { replace?: boolean }) => void };

const WHATSAPP_NUMBER = "201001676476";

export default function SupportedDevicesPage({ onNavigate }: Props) {
  const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const [queryInput, setQueryInput] = useState(params.get("q") || "");
  const [query, setQuery] = useState(params.get("q") || "");
  const [brand, setBrand] = useState(params.get("brand") || "all");
  const [operation, setOperation] = useState(params.get("operation") || "");
  const [page, setPage] = useState(() => {
    const value = Number(params.get("page") || 1);
    return Number.isFinite(value) && value >= 1 ? Math.floor(value) : 1;
  });
  const [items, setItems] = useState<DeviceItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [brands, setBrands] = useState<Array<{ key: string; count: number }>>([]);
  const [operations, setOperations] = useState<OperationFilter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setQuery(queryInput);
      setPage(1);
    }, 180);
    return () => window.clearTimeout(handle);
  }, [queryInput]);

  useEffect(() => {
    if (typeof window === "undefined" || window.location.pathname !== "/supported-devices") return;
    const search = new URLSearchParams();
    if (query.trim()) search.set("q", query.trim());
    if (brand !== "all") search.set("brand", brand);
    if (operation) search.set("operation", operation);
    if (page > 1) search.set("page", String(page));
    const next = search.toString() ? `/supported-devices?${search.toString()}` : "/supported-devices";
    if (next !== window.location.pathname + window.location.search) {
      window.history.replaceState(window.history.state, "", next);
    }
  }, [query, brand, operation, page]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const search = new URLSearchParams({ page: String(page), limit: "24" });
    if (query.trim()) search.set("q", query.trim());
    if (brand !== "all") search.set("brand", brand);
    if (operation) search.set("operation", operation);
    fetch(apiUrl(`/api/support/devices?${search.toString()}`), {
      method: "GET",
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("تعذر تحميل قائمة الأجهزة");
        return response.json();
      })
      .then((data) => {
        setItems(Array.isArray(data?.items) ? data.items : []);
        setTotal(Number(data?.total || 0));
        setTotalPages(Number(data?.totalPages || 0));
        setBrands(Array.isArray(data?.filters?.brands) ? data.filters.brands : []);
        setOperations(Array.isArray(data?.filters?.operations) ? data.filters.operations : []);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "تعذر تحميل قائمة الأجهزة");
        setItems([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query, brand, operation, page]);

  useEffect(() => {
    setPageMeta({
      title: "الأجهزة المدعومة — هل جهازك مدعوم؟ | Soft Empire",
      description:
        "اعرف فورًا إذا كان جهازك مدعومًا: FRP، فورمات، فلاشة، iCloud، حساب شاومي، IMEI، حساب الشركة، وبوت لودر — بالبحث بالموديل أو الكود.",
      path: "/supported-devices",
      structuredData: [
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "الأجهزة المدعومة | Soft Empire",
          url: "https://soft-empire.com/supported-devices",
        },
      ],
    });
  }, []);

  const activeOperation = useMemo(
    () => operations.find((entry) => entry.key === operation) || null,
    [operations, operation]
  );
  const hasFilters = query.trim().length > 0 || brand !== "all" || Boolean(operation);

  const whatsappHref = useMemo(() => {
    const parts = ["مرحبًا، عايز أعرف إذا كان جهازي مدعوم:"];
    if (query.trim()) parts.push(`الموديل/الكود: ${query.trim()}`);
    if (brand !== "all") parts.push(`الماركة: ${brand}`);
    if (activeOperation) parts.push(`المشكلة: ${activeOperation.labelAr}`);
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(parts.join(" — "))}`;
  }, [query, brand, activeOperation]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pb-28 pt-6 sm:px-6 sm:pb-24 sm:pt-8 lg:px-8">
      <nav aria-label="مسار التنقل" className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
        <button
          type="button"
          onClick={() => onNavigate("/")}
          className="cursor-pointer rounded hover:text-[var(--ink)] transition-colors"
        >
          الرئيسية
        </button>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-[var(--link-and-active)]">الأجهزة المدعومة</span>
      </nav>

      <header className="relative overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--brand-dark)] p-6 text-[var(--on-dark)] sm:p-8">
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-2">
            <h1 className="text-3xl font-extrabold tracking-tight text-[var(--on-dark)] sm:text-4xl [text-wrap:balance]">
              الأجهزة المدعومة
            </h1>
            <p className="text-sm leading-7 text-[var(--on-dark-muted)] sm:text-base">
              اكتب موديل جهازك أو كود الموديل، اختار الماركة والمشكلة، واعرف العمليات المدعومة والخدمة المناسبة في نفس الصفحة.
            </p>
          </div>
          <div className="shrink-0 text-right sm:text-left">
            <span className="block text-xs text-[var(--on-dark-muted)]">أجهزة في القائمة</span>
            <span className="font-mono text-2xl font-extrabold tabular-nums text-[var(--accent)]">
              {total.toLocaleString("en-US")}
            </span>
            <span className="mr-1.5 text-xs font-semibold text-[var(--on-dark-muted)]">جهاز</span>
          </div>
        </div>
      </header>

      <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
            <input
              type="search"
              value={queryInput}
              onChange={(event) => setQueryInput(event.target.value)}
              placeholder="اكتب اسم الموديل أو الكود (مثال: A207F أو Camon 30)..."
              aria-label="ابحث باسم الموديل أو الكود"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pr-10 pl-4 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
            />
          </div>
          <select
            value={brand}
            onChange={(event) => {
              setBrand(event.target.value);
              setPage(1);
            }}
            aria-label="فلتر الماركة"
            className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          >
            <option value="all">كل الماركات ({brands.reduce((sum, entry) => sum + entry.count, 0)})</option>
            {brands.map((entry) => (
              <option key={entry.key} value={entry.key.toLowerCase()}>
                {entry.key} ({entry.count})
              </option>
            ))}
          </select>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setQueryInput("");
                setQuery("");
                setBrand("all");
                setOperation("");
                setPage(1);
              }}
              className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-xs font-semibold text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]"
            >
              <X className="h-3.5 w-3.5" />
              <span>مسح</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setOperation("");
              setPage(1);
            }}
            className={`min-h-[40px] shrink-0 cursor-pointer whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              operation === ""
                ? "border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--link-and-active)]"
                : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]"
            }`}
          >
            كل المشاكل
          </button>
          {operations.map((entry) => (
            <button
              key={entry.key}
              type="button"
              onClick={() => {
                setOperation(entry.key);
                setPage(1);
              }}
              className={`min-h-[40px] shrink-0 cursor-pointer whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                operation === entry.key
                  ? "border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--link-and-active)]"
                  : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]"
              }`}
            >
              {entry.labelAr}
              <span className="mr-1 font-mono text-[10px] text-[var(--text-faint)]">{entry.count.toLocaleString("en-US")}</span>
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-sm text-[var(--danger)]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-44 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-[var(--shadow)]">
          <Smartphone className="mx-auto h-10 w-10 text-[var(--link-and-active)]" aria-hidden="true" />
          <p className="text-lg font-extrabold text-[var(--ink)]">الجهاز ده مش في القائمة</p>
          <p className="mx-auto max-w-xl text-sm leading-7 text-[var(--text-muted)]">
            {hasFilters
              ? "مفيش جهاز مطابق للبحث ده. جرّب كود الموديل أو اسم الماركة، أو ابعتلنا صورة إعدادات الجهاز على واتساب ونجاوبك بنفس اليوم."
              : "لسه مفيش أجهزة مضافة. كلّمنا على واتساب وقولنا موديل جهازك."}
          </p>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-bold text-[var(--on-dark)] hover:bg-[var(--brand-hover)]"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>اسأل على واتساب</span>
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <article
              key={item.id}
              className="flex h-full flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-right shadow-[var(--shadow)]"
            >
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--link-and-active)]">{item.brand}</span>
                <h2 dir="auto" className="text-base font-extrabold leading-6 text-[var(--ink)]">
                  {item.modelName}
                </h2>
              </div>

              {item.codes.length > 0 && (
                <div className="flex flex-wrap gap-1.5" dir="ltr">
                  {item.codes.map((code) => (
                    <span
                      key={code}
                      className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--text-muted)]"
                    >
                      {code}
                    </span>
                  ))}
                </div>
              )}

              {(item.chipset || item.chipsetFamily) && (
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-faint)]" dir="ltr">
                  <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                  {[item.chipsetFamily, item.chipset].filter(Boolean).join(" · ")}
                </p>
              )}

              <div className="flex flex-wrap gap-1.5">
                {item.operations.map((key) => {
                  const meta = operations.find((entry) => entry.key === key);
                  const label = meta?.labelAr || key;
                  const categorySlug = meta?.categorySlug || "";
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => categorySlug && onNavigate(`/services/${categorySlug}`)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-1 text-[11px] font-bold text-[var(--success)] hover:border-[var(--brand)]"
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  const first = item.operations
                    .map((key) => operations.find((entry) => entry.key === key)?.categorySlug)
                    .find((slug) => Boolean(slug));
                  onNavigate(first ? `/services/${first}` : "/services");
                }}
                className="mt-auto inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-bold text-[var(--on-dark)] hover:bg-[var(--brand-hover)]"
              >
                اطلب الخدمة
              </button>
            </article>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => setPage((value) => Math.max(1, value - 1))}
            disabled={page <= 1}
            className="min-h-[44px] cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            السابق
          </button>
          <span className="font-mono text-sm tabular-nums text-[var(--text-muted)]">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
            disabled={page >= totalPages}
            className="min-h-[44px] cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            التالي
          </button>
        </div>
      )}
    </div>
  );
}
```

## ٥) ملف جديد: `src/pages/AdminSupportedDevicesPage.tsx`

```tsx
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch } from "@/lib/api";
import { setPageMeta } from "@/lib/seo";
import { useToast } from "@/components/ui/Toast";
import { History, Pencil, Plus, RefreshCw, Search, Smartphone, Trash2, X } from "lucide-react";

type AdminDevice = {
  id: string;
  brand: string;
  modelName: string;
  codes: string[];
  operations: string[];
  chipset: string;
  chipsetFamily: string;
  tool: string;
  notes: string;
  status: string;
  updatedAt: string;
};

type OperationFilter = { key: string; labelAr: string; categorySlug: string; count: number };

type FormState = {
  brand: string;
  modelName: string;
  codesText: string;
  operations: string[];
  chipset: string;
  chipsetFamily: string;
  tool: string;
  notes: string;
  status: "draft" | "published";
};

const EMPTY_FORM: FormState = {
  brand: "",
  modelName: "",
  codesText: "",
  operations: [],
  chipset: "",
  chipsetFamily: "",
  tool: "",
  notes: "",
  status: "published",
};

const INPUT_CLASS =
  "min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]";

type Props = { onNavigate: (path: string, options?: { replace?: boolean }) => void };

export default function AdminSupportedDevicesPage({ onNavigate }: Props) {
  const { user, loading, getToken, hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission("support.manage");
  const canDelete = hasPermission("support.delete");

  const [items, setItems] = useState<AdminDevice[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [operations, setOperations] = useState<OperationFilter[]>([]);

  const [panelOpen, setPanelOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [history, setHistory] = useState<Array<{ action: string; actor_email: string; details: string; created_at: string }>>([]);

  const [deleteTarget, setDeleteTarget] = useState<AdminDevice | null>(null);
  const [deleteWord, setDeleteWord] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setPageMeta({
      title: "إدارة الأجهزة المدعومة – Soft Empire",
      description: "إدارة جدول الأجهزة المدعومة في مكتشف التوافق.",
      path: "/admin/supported-devices",
    });
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      onNavigate("/login?next=%2Fadmin%2Fsupported-devices", { replace: true });
      return;
    }
    if (!canManage) onNavigate("/no-access", { replace: true });
  }, [loading, user, canManage, onNavigate]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setQuery(queryInput);
      setPage(1);
    }, 200);
    return () => window.clearTimeout(handle);
  }, [queryInput]);

  const loadList = useCallback(async () => {
    if (!canManage) return;
    setListLoading(true);
    setListError(null);
    try {
      const token = await getToken();
      const search = new URLSearchParams({ page: String(page), limit: "25" });
      if (query.trim()) search.set("q", query.trim());
      if (statusFilter) search.set("status", statusFilter);
      const data = await apiFetch(`/api/admin/support/devices?${search.toString()}`, { token });
      setItems(Array.isArray(data?.items) ? data.items : []);
      setTotal(Number(data?.total ?? 0));
      setTotalPages(Number(data?.totalPages ?? 0));
    } catch (err) {
      setListError(err instanceof Error ? err.message : "تعذر تحميل الأجهزة");
    } finally {
      setListLoading(false);
    }
  }, [canManage, getToken, page, query, statusFilter]);

  useEffect(() => {
    if (!loading && canManage) loadList();
  }, [loading, canManage, loadList]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/support/devices?limit=1", { credentials: "include", signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => setOperations(Array.isArray(data?.filters?.operations) ? data.filters.operations : []))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setHistory([]);
    setPanelOpen(true);
  };

  const openEdit = async (device: AdminDevice) => {
    setEditingId(device.id);
    setFormError(null);
    setForm({
      brand: device.brand,
      modelName: device.modelName,
      codesText: device.codes.join(", "),
      operations: device.operations,
      chipset: device.chipset,
      chipsetFamily: device.chipsetFamily,
      tool: device.tool,
      notes: device.notes,
      status: device.status === "draft" ? "draft" : "published",
    });
    setPanelOpen(true);
    try {
      const token = await getToken();
      const data = await apiFetch(`/api/admin/support/history?deviceId=${encodeURIComponent(device.id)}`, { token });
      setHistory(Array.isArray(data?.items) ? data.items : []);
    } catch {
      setHistory([]);
    }
  };

  const closePanel = () => {
    setPanelOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setHistory([]);
  };

  const save = async () => {
    if (saving) return;
    if (!form.modelName.trim()) {
      setFormError("اسم الموديل مطلوب.");
      return;
    }
    if (!form.brand.trim()) {
      setFormError("الماركة مطلوبة.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const token = await getToken();
      const payload = {
        brand: form.brand.trim(),
        modelName: form.modelName.trim(),
        codes: form.codesText
          .split(/[,|;]/)
          .map((code) => code.trim())
          .filter(Boolean),
        operations: form.operations,
        chipset: form.chipset.trim(),
        chipsetFamily: form.chipsetFamily.trim(),
        tool: form.tool.trim(),
        notes: form.notes.trim(),
        status: form.status,
      };
      if (editingId) {
        await apiFetch(`/api/admin/support/devices/${encodeURIComponent(editingId)}`, {
          method: "PATCH",
          token,
          body: payload,
        });
        showToast("تم تحديث الجهاز", "success");
      } else {
        await apiFetch("/api/admin/support/devices", { method: "POST", token, body: payload });
        showToast("تم إضافة الجهاز", "success");
      }
      closePanel();
      loadList();
    } catch (err) {
      const message = err instanceof Error ? err.message : "تعذر الحفظ";
      setFormError(message);
      showToast(message, "error");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    if (deleteWord.trim() !== "حذف") {
      showToast("اكتب كلمة «حذف» للتأكيد", "error");
      return;
    }
    setDeleting(true);
    try {
      const token = await getToken();
      await apiFetch(`/api/admin/support/devices/${encodeURIComponent(deleteTarget.id)}`, { method: "DELETE", token });
      showToast("تم حذف الجهاز", "success");
      setDeleteTarget(null);
      setDeleteWord("");
      loadList();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "تعذر الحذف", "error");
    } finally {
      setDeleting(false);
    }
  };

  if (loading || !user || !canManage) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-[var(--text-muted)]">جاري التحقق من صلاحيات الإدارة...</div>;
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">إدارة الأجهزة المدعومة</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            كل تعديل هنا بيظهر في الصفحة العامة فورًا. الأجهزة: {total.toLocaleString("en-US")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadList}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] hover:border-[var(--brand)]"
          >
            <RefreshCw className="h-4 w-4" />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-bold text-[var(--on-dark)]"
          >
            <Plus className="h-4 w-4" />
            <span>جهاز جديد</span>
          </button>
        </div>
      </div>

      <section className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)] sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
          <input
            type="search"
            value={queryInput}
            onChange={(event) => setQueryInput(event.target.value)}
            placeholder="ابحث بالموديل أو الكود أو الماركة..."
            aria-label="ابحث في الأجهزة"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pr-10 pl-4 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--ink)]"
        >
          <option value="">كل الحالات</option>
          <option value="published">منشور</option>
          <option value="draft">مسودة</option>
        </select>
      </section>

      {listError && (
        <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-sm text-[var(--danger)]">{listError}</div>
      )}

      {panelOpen && (
        <section className="space-y-4 rounded-2xl border border-[var(--brand)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-[var(--ink)]">{editingId ? "تعديل جهاز" : "جهاز جديد"}</h2>
            <button type="button" onClick={closePanel} aria-label="إغلاق" className="cursor-pointer rounded-xl border border-[var(--border)] p-2 text-[var(--text-muted)]">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <span>الماركة *</span>
              <input value={form.brand} onChange={(event) => setForm((prev) => ({ ...prev, brand: event.target.value }))} placeholder="Samsung" className={INPUT_CLASS} />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <span>اسم الموديل *</span>
              <input value={form.modelName} onChange={(event) => setForm((prev) => ({ ...prev, modelName: event.target.value }))} placeholder="Samsung A20s" dir="auto" className={INPUT_CLASS} />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text-muted)] sm:col-span-2">
              <span>أكواد الموديل (بفاصلة)</span>
              <input
                value={form.codesText}
                onChange={(event) => setForm((prev) => ({ ...prev, codesText: event.target.value }))}
                placeholder="SM-A207F, SM-A207M"
                dir="ltr"
                className={`${INPUT_CLASS} font-mono`}
              />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <span>الشيبسِت</span>
              <input value={form.chipset} onChange={(event) => setForm((prev) => ({ ...prev, chipset: event.target.value }))} placeholder="MT6765" dir="ltr" className={INPUT_CLASS} />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <span>عائلة الشيبسِت</span>
              <input value={form.chipsetFamily} onChange={(event) => setForm((prev) => ({ ...prev, chipsetFamily: event.target.value }))} placeholder="MediaTek" dir="ltr" className={INPUT_CLASS} />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <span>الأداة</span>
              <input value={form.tool} onChange={(event) => setForm((prev) => ({ ...prev, tool: event.target.value }))} placeholder="unlocktool" dir="ltr" className={INPUT_CLASS} />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <span>الحالة</span>
              <select
                value={form.status}
                onChange={(event) => setForm((prev) => ({ ...prev, status: event.target.value === "draft" ? "draft" : "published" }))}
                className={INPUT_CLASS}
              >
                <option value="published">منشور</option>
                <option value="draft">مسودة</option>
              </select>
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">العمليات المدعومة ({form.operations.length})</span>
            <div className="flex flex-wrap gap-2">
              {operations.map((entry) => {
                const active = form.operations.includes(entry.key);
                return (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        operations: active ? prev.operations.filter((key) => key !== entry.key) : [...prev.operations, entry.key],
                      }))
                    }
                    className={`min-h-[40px] cursor-pointer rounded-xl border px-3.5 py-1.5 text-xs font-semibold ${
                      active
                        ? "border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--link-and-active)]"
                        : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]"
                    }`}
                  >
                    {entry.labelAr}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1.5 text-xs font-semibold text-[var(--text-muted)]">
            <span>ملاحظات داخلية</span>
            <textarea
              value={form.notes}
              onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))}
              rows={3}
              dir="auto"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm leading-6 text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
          </label>

          {history.length > 0 && (
            <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-muted)]">
                <History className="h-3.5 w-3.5" />
                <span>سجل التعديلات</span>
              </p>
              <ul className="space-y-1 text-[11px] text-[var(--text-muted)]">
                {history.map((entry, index) => (
                  <li key={index} className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono" dir="ltr">{entry.created_at.slice(0, 16).replace("T", " ")}</span>
                    <span>·</span>
                    <span className="font-semibold text-[var(--ink)]" dir="ltr">{entry.actor_email}</span>
                    <span>·</span>
                    <span>{entry.action.replace("support.", "")}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {formError && (
            <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-xs font-semibold text-[var(--danger)]">{formError}</div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl bg-[var(--brand)] px-6 text-sm font-bold text-[var(--on-dark)] disabled:opacity-60"
            >
              {saving ? "جاري الحفظ..." : editingId ? "حفظ التعديلات" : "إضافة الجهاز"}
            </button>
            <button type="button" onClick={closePanel} className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-[var(--border)] px-5 text-sm font-semibold text-[var(--ink)]">
              إلغاء
            </button>
          </div>
        </section>
      )}

      {deleteTarget && (
        <section className="space-y-3 rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-5">
          <p className="text-sm font-bold text-[var(--danger)]">
            حذف «{deleteTarget.modelName}» نهائيًا؟ اكتب كلمة <span className="font-mono">حذف</span> تحت للتأكيد.
          </p>
          <input
            value={deleteWord}
            onChange={(event) => setDeleteWord(event.target.value)}
            placeholder="حذف"
            className="min-h-[44px] w-40 rounded-xl border border-[var(--danger-border)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={confirmDelete}
              disabled={deleting || deleteWord.trim() !== "حذف"}
              className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl bg-[var(--danger)] px-5 text-sm font-bold text-white disabled:opacity-50"
            >
              {deleting ? "جاري الحذف..." : "تأكيد الحذف"}
            </button>
            <button
              type="button"
              onClick={() => {
                setDeleteTarget(null);
                setDeleteWord("");
              }}
              className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl border border-[var(--border)] px-5 text-sm font-semibold text-[var(--ink)]"
            >
              إلغاء
            </button>
          </div>
        </section>
      )}

      {listLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-16 animate-pulse rounded-xl border border-[var(--border)] bg-[var(--surface)]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <Smartphone className="mx-auto h-10 w-10 text-[var(--link-and-active)]" />
          <p className="mt-3 text-lg font-extrabold text-[var(--ink)]">مفيش أجهزة مطابقة</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
          <table className="w-full min-w-[760px] text-right text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs font-bold text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">الموديل</th>
                <th className="px-4 py-3">الماركة</th>
                <th className="px-4 py-3">الأكواد</th>
                <th className="px-4 py-3">العمليات</th>
                <th className="px-4 py-3">الحالة</th>
                <th className="px-4 py-3">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {items.map((device) => (
                <tr key={device.id} className="border-t border-[var(--divider)]">
                  <td className="px-4 py-3 font-semibold text-[var(--ink)]" dir="auto">{device.modelName}</td>
                  <td className="px-4 py-3 text-[var(--text-muted)]">{device.brand}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[var(--text-muted)]" dir="ltr">{device.codes.join(", ") || "—"}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[var(--text-muted)]">{device.operations.length}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                        device.status === "published"
                          ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]"
                          : "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]"
                      }`}
                    >
                      {device.status === "published" ? "منشور" : "مسودة"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => openEdit(device)} aria-label="تعديل" className="cursor-pointer rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-muted)] hover:text-[var(--ink)]">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!canDelete) {
                            showToast("مالكش صلاحية حذف الأجهزة", "error");
                            return;
                          }
                          setDeleteTarget(device);
                          setDeleteWord("");
                        }}
                        aria-label="حذف"
                        className="cursor-pointer rounded-lg border border-[var(--danger-border)] p-1.5 text-[var(--danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1} className="min-h-[44px] cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50">
            السابق
          </button>
          <span className="font-mono text-sm tabular-nums text-[var(--text-muted)]">{page} / {totalPages}</span>
          <button type="button" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={page >= totalPages} className="min-h-[44px] cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50">
            التالي
          </button>
        </div>
      )}
    </div>
  );
}
```

---

## ٦) تعديل الراوتر (نفس الملف اللي فيه `if (i === "/maintenance")`)

**أ) مع الـ lazy imports:**

```tsx
const SupportedDevicesPage = lazy(() => import("./pages/SupportedDevicesPage"));
const AdminSupportedDevicesPage = lazy(() => import("./pages/AdminSupportedDevicesPage"));
```

**ب) بعد بلوكات `/schematics` (أو بعد `/maintenance` لو المخططات لسه):**

```tsx
if (i === "/supported-devices" || i === "/supported-devices/") {
  return (
    <Suspense fallback={<PageLoader />}>
      <SupportedDevicesPage onNavigate={n} />
    </Suspense>
  );
}
```

**ج) قبل بلوك `/admin` العام:**

```tsx
if (i === "/admin/supported-devices" || i === "/admin/supported-devices/") {
  return (
    <Suspense fallback={<PageLoader />}>
      <AdminSupportedDevicesPage onNavigate={n} />
    </Suspense>
  );
}
```

## ٧) تعديل القائمة الرئيسية

في مصفوفة اللينكات، **بعد «الخدمات» مباشرة**:

```tsx
{ label: "الخدمات", path: "/services" },
{ label: "الأجهزة المدعومة", path: "/supported-devices" },
```

وفي قائمة الموظف (اللي فيها `o('orders.view', ...)` قبل «لوحة الإدارة») ضيف `'support.manage'` على القائمة عشان الموظف يشوف لوحة الإدارة.

---

## ٨) ملف البيانات + سكربت الاستيراد

**أ) حط الملف المرفق** `support-devices-seed.json` (1.0 MB، 3,590 جهاز، كل صف فيه `source: "friend"`) في المشروع باسم:

```
src/data/support-devices-seed.json
```

**ب) ملف جديد `scripts/import-support-devices.mjs`:**

```js
// تشغيل مرة واحدة بعد الرفع:  node scripts/import-support-devices.mjs
import { readFileSync } from "node:fs";

const SITE = process.env.SITE || "https://soft-empire.samehelsayed974.workers.dev";
const TOKEN = process.env.ADMIN_SETUP_TOKEN || "";
const BATCH = 300;

if (!TOKEN) {
  console.error("لازم ADMIN_SETUP_TOKEN في البيئة");
  process.exit(1);
}

const rows = JSON.parse(readFileSync(new URL("../src/data/support-devices-seed.json", import.meta.url), "utf8"));
console.log(`صفوف في الملف: ${rows.length}`);

let created = 0;
let skipped = 0;
for (let index = 0; index < rows.length; index += BATCH) {
  const batch = rows.slice(index, index + BATCH);
  const mode = index === 0 ? "replace" : "merge";
  const response = await fetch(`${SITE}/api/admin/support/devices/import`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify({ mode, rows: batch }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error(`فشل عند الصف ${index}:`, response.status, data);
    process.exit(1);
  }
  created += Number(data.created || 0);
  skipped += Number(data.skipped || 0);
  console.log(`  ${Math.min(index + BATCH, rows.length)}/${rows.length} — created ${created}, skipped ${skipped}`);
}

const check = await fetch(`${SITE}/api/support/devices?limit=1`).then((r) => r.json());
console.log(`تم. الإجمالي في الموقع الآن: ${check.total} جهاز، ${check.filters.brands.length} ماركة`);
```

**ج) التشغيل:**

```bash
ADMIN_SETUP_TOKEN="<نفس السر اللي في wrangler>" node scripts/import-support-devices.mjs
```

الأول بياخد `mode=replace` (بيمسح أي بذرة قديمة) والباقي `merge`. 12 طلب إجمالًا.

---

## ٩) التحقق بعد الرفع

**أ) الاستيراد:**
1. بعد السكربت، السطر الأخير لازم يقول **3,590 جهاز و86 ماركة**.
2. `curl -s "https://.../api/support/devices?limit=1"` → `total: 3590`.
3. `curl -s "https://.../api/support/devices?q=a207f"` → لازم يرجّع **Samsung A20s** بكود `SM-A207F`.
4. `curl -s "https://.../api/support/devices?operation=icloud"` → `total: 97`.
5. `curl -s "https://.../api/support/devices?operation=frp"` → `total: 3246`.

**ب) المطابقة مع موقع صاحبك** (النتايج اللي طلعت من الـ API بتاعه):
| البحث | عنده | عندنا |
| --- | --- | --- |
| `A20s` | 2 (SM-A207F BIT1-5، SM-A207M BIT4) | 2 — نفس الأسماء ونفس الأكواد |
| `iPhone 11` | 6 | 6 — نفس الأسماء |
| `Camon 30` | 4 | 4 — نفس الأسماء ونفس الأكواد (CL7، CLA6، CLA5) |
| `Redmi Note 13` | 3 | 3 — نفس الأسماء ونفس الأكواد (sapphire، gold) |
| `Galaxy A55` | 0 | 0 — بياناته بتسميه «Samsung A55» |

**ج) الرحلة الكاملة من الإدارة:**
1. افتح `/admin/supported-devices` كأدمن، اضغط «جهاز جديد»، املأ: الماركة `TEST`، الموديل `TEST DEVICE 1`، أكواد `TEST-001, TEST-002`، العمليات: FRP + فورمات، الحالة **منشور** → احفظ.
2. افتح `/supported-devices?q=TEST-001` → لازم يظهر فورًا (مفيش كاش على الـ API).
3. ارجع للإدارة، عدّل الموديل لـ `TEST DEVICE 2` واحفظ → ابحث في العامة بـ`TEST DEVICE 2` → ظهر بالتعديل.
4. من الإدارة اضغط حذف → لازم يطلب منك تكتب كلمة **حذف** → اكتبها وأكّد → ارجع للعامة → الجهاز اختفى.
5. افتح نفس الجهاز في الإدارة قبل الحذف → «سجل التعديلات» لازم يبيّن مين عدّل وامتى.
6. `/supported-devices` على 390 بكسل: البحث والفلاتر والكروت كلها عمود واحد، وزرار «اطلب الخدمة» مش متقطع.
7. على الديسكتوب: 3 كروت في الصف، والموديل والكود والعمليات مقروءين.

---

## ١٠) ملاحظات مهمة

- **مصدر البيانات:** الجدول مسحوب من `finder_devices` بتاع موقع صاحبك (3,590 صف نشط، 86 ماركة). العمود `source` = `friend` والعمود `source_id` = رقم الصف عنده، فأي صف ممكن يتتبع لأصله.
- **التعديل بيغلب المسح:** أي صف تعدّله من الإدارة بيفضل بتعديلك؛ الاستيراد مش بيتشغّل تاني تلقائيًا (تشغيله تاني بـ`mode=merge` هيضيف نسخة جديدة من نفس الصف — لو عايز مزامنة دورية بعدين، قولي وأعملها).
- **الأدوات:** العمود `tool` محفوظ (`unlocktool` / `umt`) وبيظهر في الإدارة؛ مش معروض للعميل.
- **الوظائف الخام:** كل الـ170 اسم محفوظين في `raw_functions` وبيظهروا في الإدارة بس.
- **32 صف فيهم ماركة غلط** (HiSilicon و5 أسماء شيبس Spreadtrum وZenfone وVllaon وMi وPlease) — محتاجين تصليح من شاشة الإدارة، وده سبب وجودها.
