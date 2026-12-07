import fs from 'fs';
import path from 'path';
import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { db, createPool } from './index.ts';
import { guestOrders } from './schema.ts';
import {
  GUEST_ORDER_STATUS_LABELS,
  type GuestOrderStatus,
  type GuestPaymentMethodId,
  OPEN_GUEST_ORDER_STATUSES,
  maskEgyptianWhatsapp,
  normalizeEgyptianWhatsappE164,
} from '../config/paymentConfig.ts';
import {
  ALLOWED_GUEST_STATUSES,
  type CatalogServiceSpec,
  type GuestOrderFieldEntry,
  type GuestOrderRecord,
  type GuestOrderServiceMeta,
  type GuestOrderStatusHistoryItem,
  generateLookupToken,
  generateRandomOrderRef,
  sendTelegramOrderNotification,
  serializeGuestOrderForPolling,
  serializeGuestOrderForPublicLookup,
  timingSafeEqualStr,
  validateAndNormalizeGuestOrderInput,
} from '../lib/guestOrderValidation.ts';

let catalogServiceCache: Map<number, CatalogServiceSpec> | null = null;
let tableInitialized = false;

function getCatalogServiceByIdServer(serviceId: number): CatalogServiceSpec | null {
  if (!catalogServiceCache) {
    const filePath = path.resolve(process.cwd(), 'public/data/services-catalog.json');
    if (!fs.existsSync(filePath)) return null;
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
      services?: CatalogServiceSpec[];
    };
    const map = new Map<number, CatalogServiceSpec>();
    for (const s of raw.services ?? []) {
      if (Number(s.price_egp) > 0) {
        map.set(Number(s.id), s);
      }
    }
    catalogServiceCache = map;
  }
  return catalogServiceCache.get(serviceId) ?? null;
}

export async function ensureGuestOrdersTable(): Promise<void> {
  if (tableInitialized) return;
  const pool = createPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS guest_orders (
      id SERIAL PRIMARY KEY,
      ref TEXT NOT NULL UNIQUE,
      lookup_token TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      status TEXT NOT NULL DEFAULT 'awaiting_review',
      status_history_json TEXT NOT NULL DEFAULT '[]',
      service_id INTEGER NOT NULL,
      service_json TEXT NOT NULL,
      qty INTEGER NOT NULL DEFAULT 1,
      total INTEGER NOT NULL,
      method TEXT NOT NULL,
      method_account TEXT NOT NULL,
      fields_json TEXT NOT NULL DEFAULT '[]',
      whatsapp TEXT NOT NULL,
      transfer_reference TEXT NOT NULL,
      transfer_submitted_at TIMESTAMP NOT NULL DEFAULT NOW(),
      notes TEXT NOT NULL DEFAULT '',
      client_ip TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS guest_orders_whatsapp_status_idx ON guest_orders (whatsapp, status);
    CREATE INDEX IF NOT EXISTS guest_orders_ip_created_idx ON guest_orders (client_ip, created_at);
  `);
  tableInitialized = true;
}

function rowToGuestOrderRecord(row: typeof guestOrders.$inferSelect): GuestOrderRecord {
  let service: GuestOrderServiceMeta = {
    id: row.serviceId,
    title: 'خدمة رقمية',
    deliveryBadge: '',
    unitPrice: row.total,
  };
  try {
    service = JSON.parse(row.serviceJson) as GuestOrderServiceMeta;
  } catch {
    // keep default
  }

  let statusHistory: GuestOrderStatusHistoryItem[] = [];
  try {
    statusHistory = JSON.parse(row.statusHistoryJson) as GuestOrderStatusHistoryItem[];
  } catch {
    statusHistory = [];
  }

  let fields: GuestOrderFieldEntry[] = [];
  try {
    fields = JSON.parse(row.fieldsJson) as GuestOrderFieldEntry[];
  } catch {
    fields = [];
  }

  return {
    ref: row.ref,
    lookupToken: row.lookupToken,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    status: row.status as GuestOrderStatus,
    statusHistory,
    service,
    qty: row.qty,
    total: row.total,
    method: row.method as GuestPaymentMethodId,
    methodAccount: row.methodAccount,
    fields,
    whatsapp: row.whatsapp,
    transferReference: row.transferReference,
    transferSubmittedAt: row.transferSubmittedAt.toISOString(),
    notes: row.notes,
    clientIp: row.clientIp,
  };
}

export class GuestOrderError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function createGuestOrderInDb(
  body: Record<string, unknown>,
  clientIp: string
) {
  await ensureGuestOrdersTable();

  const serviceId = Number(body.serviceId);
  if (!Number.isInteger(serviceId) || serviceId <= 0) {
    throw new GuestOrderError('معرف الخدمة غير صالح.', 400);
  }

  const serviceSpec = getCatalogServiceByIdServer(serviceId);
  if (!serviceSpec) {
    throw new GuestOrderError('الخدمة غير موجودة أو غير متاحة حالياً.', 404);
  }

  const validation = validateAndNormalizeGuestOrderInput(body, serviceSpec);
  if (validation.ok === false) {
    throw new GuestOrderError(validation.error, validation.status);
  }
  const { data } = validation;

  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const ipSafe = (clientIp || 'unknown').slice(0, 64);

  if (ipSafe !== 'unknown') {
    const [{ count: ipCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(guestOrders)
      .where(
        and(
          eq(guestOrders.clientIp, ipSafe),
          gte(guestOrders.createdAt, oneHourAgo)
        )
      );
    if (ipCount >= 5) {
      throw new GuestOrderError(
        'تم الوصول للحد الأقصى للطلبات من هذا الاتصال (5 طلبات في الساعة). حاول لاحقاً.',
        429
      );
    }
  }

  // Max 3 open orders (awaiting_transfer | awaiting_review) per WhatsApp number
  const [{ count: openCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(guestOrders)
    .where(
      and(
        eq(guestOrders.whatsapp, data.whatsapp),
        inArray(guestOrders.status, ['awaiting_transfer', 'awaiting_review'])
      )
    );
  if (openCount >= 3) {
    throw new GuestOrderError(
      'لديك 3 طلبات مفتوحة بالفعل قيد المراجعة على هذا الرقم. يرجى انتظار مراجعتها أولاً.',
      429
    );
  }

  // Duplicate check within 10 minutes: same serviceId + whatsapp + transferReference
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
  const duplicateRows = await db
    .select({ ref: guestOrders.ref })
    .from(guestOrders)
    .where(
      and(
        eq(guestOrders.serviceId, serviceId),
        eq(guestOrders.whatsapp, data.whatsapp),
        eq(guestOrders.transferReference, data.transferReference),
        gte(guestOrders.createdAt, tenMinutesAgo)
      )
    )
    .limit(1);

  if (duplicateRows.length > 0) {
    throw new GuestOrderError(
      `تم إرسال نفس الطلب بالفعل برقم ${duplicateRows[0].ref} خلال الدقائق الماضية.`,
      409
    );
  }

  const now = new Date();
  const initialStatus: GuestOrderStatus = 'awaiting_review';
  const statusHistory: GuestOrderStatusHistoryItem[] = [
    {
      status: initialStatus,
      note: 'تم تسجيل الطلب واستلام بيانات التحويل',
      at: now.toISOString(),
    },
  ];
  const lookupToken = generateLookupToken();

  let insertedRow: typeof guestOrders.$inferSelect | null = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidateRef = generateRandomOrderRef();
    try {
      const [row] = await db
        .insert(guestOrders)
        .values({
          ref: candidateRef,
          lookupToken,
          createdAt: now,
          updatedAt: now,
          status: initialStatus,
          statusHistoryJson: JSON.stringify(statusHistory),
          serviceId,
          serviceJson: JSON.stringify(data.serviceMeta),
          qty: data.qty,
          total: data.total,
          method: data.method,
          methodAccount: data.methodAccount,
          fieldsJson: JSON.stringify(data.fields),
          whatsapp: data.whatsapp,
          transferReference: data.transferReference,
          transferSubmittedAt: now,
          notes: '',
          clientIp: ipSafe,
        })
        .returning();
      insertedRow = row;
      break;
    } catch {
      // Retry on rare ref collision
    }
  }

  if (!insertedRow) {
    throw new GuestOrderError('تعذر توليد رقم مرجعي للطلب، حاول مرة أخرى.', 500);
  }

  const record = rowToGuestOrderRecord(insertedRow);
  void sendTelegramOrderNotification(record, {
    botToken: process.env.TELEGRAM_BOT_TOKEN,
    chatId: process.env.TELEGRAM_CHAT_ID,
  });

  return {
    ref: record.ref,
    lookupToken: record.lookupToken,
    status: record.status,
    statusLabel: GUEST_ORDER_STATUS_LABELS[record.status],
    serviceTitle: record.service.title,
    qty: record.qty,
    total: record.total,
    method: record.method,
    methodAccount: record.methodAccount,
    whatsappMasked: maskEgyptianWhatsapp(record.whatsapp),
    createdAt: record.createdAt,
  };
}

export async function getGuestOrderByTokenInDb(refRaw: string, tokenRaw: string) {
  await ensureGuestOrdersTable();
  const ref = refRaw.trim().toUpperCase();
  const token = tokenRaw.trim();
  if (!ref || !token) return null;

  const [row] = await db
    .select()
    .from(guestOrders)
    .where(eq(guestOrders.ref, ref))
    .limit(1);

  if (!row || !timingSafeEqualStr(row.lookupToken, token)) {
    return null;
  }

  const record = rowToGuestOrderRecord(row);
  return serializeGuestOrderForPolling(record);
}

export async function lookupGuestOrderPublicInDb(refRaw: string, whatsappRaw: string) {
  await ensureGuestOrdersTable();
  const ref = refRaw.trim().toUpperCase();
  const normalizedWhatsapp = normalizeEgyptianWhatsappE164(whatsappRaw);
  if (!ref || !normalizedWhatsapp) return null;

  const [row] = await db
    .select()
    .from(guestOrders)
    .where(eq(guestOrders.ref, ref))
    .limit(1);

  if (!row || row.whatsapp !== normalizedWhatsapp) {
    return null;
  }

  const record = rowToGuestOrderRecord(row);
  return serializeGuestOrderForPublicLookup(record);
}

export async function adminListGuestOrdersInDb(statusFilter = 'open') {
  await ensureGuestOrdersTable();
  const rows = await db
    .select()
    .from(guestOrders)
    .orderBy(desc(guestOrders.createdAt))
    .limit(300);

  const records = rows.map(rowToGuestOrderRecord).map((r) => ({
    ref: r.ref,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    status: r.status,
    statusLabel: GUEST_ORDER_STATUS_LABELS[r.status] || r.status,
    statusHistory: r.statusHistory,
    service: r.service,
    qty: r.qty,
    total: r.total,
    method: r.method,
    methodAccount: r.methodAccount,
    fields: r.fields,
    whatsapp: r.whatsapp,
    transferReference: r.transferReference,
    transferSubmittedAt: r.transferSubmittedAt,
    notes: r.notes,
  }));

  if (statusFilter === 'open') {
    return records.filter((r) => OPEN_GUEST_ORDER_STATUSES.has(r.status));
  }
  return records;
}

export async function adminUpdateGuestOrderStatusInDb(
  refRaw: string,
  statusRaw: string,
  noteRaw: string,
  adminEmail: string
) {
  await ensureGuestOrdersTable();
  const ref = refRaw.trim().toUpperCase();
  const nextStatus = statusRaw.trim() as GuestOrderStatus;
  const note = noteRaw.trim();

  if (!ALLOWED_GUEST_STATUSES.has(nextStatus)) {
    throw new GuestOrderError('حالة الطلب غير صالحة.', 400);
  }
  if (nextStatus === 'rejected' && !note) {
    throw new GuestOrderError('يرجى كتابة سبب الرفض.', 400);
  }

  const [existing] = await db
    .select()
    .from(guestOrders)
    .where(eq(guestOrders.ref, ref))
    .limit(1);

  if (!existing) {
    throw new GuestOrderError('الطلب غير موجود.', 404);
  }

  const record = rowToGuestOrderRecord(existing);
  const nowIso = new Date().toISOString();
  const nextHistory: GuestOrderStatusHistoryItem[] = [
    ...record.statusHistory,
    {
      status: nextStatus,
      note: note || GUEST_ORDER_STATUS_LABELS[nextStatus],
      at: nowIso,
      by: adminEmail,
    },
  ];

  const [updated] = await db
    .update(guestOrders)
    .set({
      status: nextStatus,
      notes: note || existing.notes,
      statusHistoryJson: JSON.stringify(nextHistory),
      updatedAt: new Date(nowIso),
    })
    .where(eq(guestOrders.ref, ref))
    .returning();

  const updatedRecord = rowToGuestOrderRecord(updated);
  return {
    ref: updatedRecord.ref,
    createdAt: updatedRecord.createdAt,
    updatedAt: updatedRecord.updatedAt,
    status: updatedRecord.status,
    statusLabel: GUEST_ORDER_STATUS_LABELS[updatedRecord.status] || updatedRecord.status,
    statusHistory: updatedRecord.statusHistory,
    service: updatedRecord.service,
    qty: updatedRecord.qty,
    total: updatedRecord.total,
    method: updatedRecord.method,
    methodAccount: updatedRecord.methodAccount,
    fields: updatedRecord.fields,
    whatsapp: updatedRecord.whatsapp,
    transferReference: updatedRecord.transferReference,
    transferSubmittedAt: updatedRecord.transferSubmittedAt,
    notes: updatedRecord.notes,
  };
}
