import {
  GUEST_ORDER_STATUS_LABELS,
  type GuestOrderStatus,
  type GuestPaymentMethodId,
  ORDER_REF_ALPHABET,
  PAYMENT_CONFIG,
  cleanPhoneInput,
  computeGuestOrderTotal,
  isAllowedMethodAccount,
  maskEgyptianWhatsapp,
  normalizeEgyptianWhatsappE164,
} from '../config/paymentConfig.ts';

export interface GuestOrderFieldEntry {
  label: string;
  value: string;
}

export interface GuestOrderStatusHistoryItem {
  status: GuestOrderStatus;
  note: string;
  at: string;
  by?: string;
}

export interface GuestOrderServiceMeta {
  id: number;
  title: string;
  deliveryBadge: string;
  unitPrice: number;
}

export interface GuestOrderRecord {
  ref: string;
  lookupToken: string;
  createdAt: string;
  updatedAt: string;
  status: GuestOrderStatus;
  statusHistory: GuestOrderStatusHistoryItem[];
  service: GuestOrderServiceMeta;
  qty: number;
  total: number;
  method: GuestPaymentMethodId;
  methodAccount: string;
  fields: GuestOrderFieldEntry[];
  whatsapp: string;
  transferReference: string;
  transferSubmittedAt: string;
  notes: string;
  clientIp: string;
}

export interface CatalogInputFieldSpec {
  name: string;
  type: string;
  required?: boolean;
  min?: number | string | null;
  max?: number | string | null;
  options?: string[];
}

export interface CatalogServiceSpec {
  id: number;
  section_id: number;
  name: string;
  price_egp: number;
  delivery_time?: string | null;
  input_fields: CatalogInputFieldSpec[];
}

export const ALLOWED_GUEST_STATUSES = new Set<GuestOrderStatus>([
  'awaiting_transfer',
  'awaiting_review',
  'paid_confirmed',
  'contacted',
  'delivered',
  'rejected',
  'expired',
]);

export function generateRandomOrderRef(): string {
  const bytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < 8; i += 1) {
    suffix += ORDER_REF_ALPHABET[bytes[i] % ORDER_REF_ALPHABET.length];
  }
  return `ORD-${suffix}`;
}

export function generateLookupToken(): string {
  const bytes = new Uint8Array(24);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  if (!a || !b) return false;
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i += 1) {
    const codeA = i < a.length ? a.charCodeAt(i) : 0;
    const codeB = i < b.length ? b.charCodeAt(i) : 0;
    diff |= codeA ^ codeB;
  }
  return diff === 0;
}

function parseNumericBound(val: number | string | null | undefined): number | undefined {
  if (val === null || val === undefined || val === '') return undefined;
  const num = Number(val);
  return Number.isFinite(num) ? num : undefined;
}

export interface ValidatedGuestOrderPayload {
  qty: number;
  total: number;
  method: GuestPaymentMethodId;
  methodAccount: string;
  fields: GuestOrderFieldEntry[];
  whatsapp: string;
  transferReference: string;
  serviceMeta: GuestOrderServiceMeta;
}

export function validateAndNormalizeGuestOrderInput(
  body: Record<string, unknown>,
  serviceSpec: CatalogServiceSpec
): { ok: true; data: ValidatedGuestOrderPayload } | { ok: false; error: string; status: number } {
  if (body.agreed !== true) {
    return {
      ok: false,
      error: 'يجب الإقرار بأن الخدمة تُنفَّذ على جهاز تملكه وأن الرقم به واتساب.',
      status: 400,
    };
  }

  const rawQty = body.qty === undefined || body.qty === null ? 1 : Number(body.qty);
  if (!Number.isInteger(rawQty) || rawQty < 1 || rawQty > 10000) {
    return {
      ok: false,
      error: 'الكمية يجب أن تكون رقماً صحيحاً بين 1 و 10000.',
      status: 400,
    };
  }

  const rawMethod = String(body.method || '').trim();
  if (rawMethod !== 'vodafone_cash' && rawMethod !== 'instapay') {
    return {
      ok: false,
      error: 'وسيلة الدفع غير مدعومة. اختر فودافون كاش أو إنستا باي.',
      status: 400,
    };
  }
  const method: GuestPaymentMethodId = rawMethod;
  const cfg = PAYMENT_CONFIG[method];

  const rawAccount =
    body.methodAccount !== undefined && body.methodAccount !== null
      ? String(body.methodAccount).trim()
      : '';
  let methodAccount = cfg.account;
  if (rawAccount) {
    if (!isAllowedMethodAccount(method, rawAccount)) {
      return {
        ok: false,
        error: 'حساب التحويل المختار غير صحيح.',
        status: 400,
      };
    }
    const cleanedAcct = cleanPhoneInput(rawAccount);
    const matched = [cfg.account, ...cfg.alternativeAccounts].find(
      (a) => cleanPhoneInput(a) === cleanedAcct
    );
    methodAccount = matched || cfg.account;
  }

  const normalizedWhatsapp = normalizeEgyptianWhatsappE164(
    String(body.whatsapp || '')
  );
  if (!normalizedWhatsapp) {
    return {
      ok: false,
      error: 'رقم الواتساب غير صحيح. يرجى إدخال رقم مصري يبدأ بـ 010 أو 011 أو 012 أو 015.',
      status: 400,
    };
  }

  const transferReference = String(body.transferReference || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (transferReference.length < 4 || transferReference.length > 80) {
    return {
      ok: false,
      error:
        method === 'vodafone_cash'
          ? 'يرجى إدخال رقم الهاتف الذي حوّلت منه بشكل صحيح.'
          : 'يرجى إدخال رقم عملية إنستا باي بشكل صحيح (4 أحرف/أرقام على الأقل).',
      status: 400,
    };
  }

  // Parse submitted fields array
  const submittedEntries: GuestOrderFieldEntry[] = [];
  if (Array.isArray(body.fields)) {
    for (const item of body.fields) {
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        const label = String(rec.label || '').trim();
        const value = String(rec.value || '').trim();
        if (label) {
          submittedEntries.push({ label, value });
        }
      }
    }
  } else if (body.fields && typeof body.fields === 'object') {
    for (const [k, v] of Object.entries(body.fields as Record<string, unknown>)) {
      const label = k.trim();
      const value = String(v ?? '').trim();
      if (label) submittedEntries.push({ label, value });
    }
  }

  const valueByLabel = new Map<string, string>();
  for (const entry of submittedEntries) {
    valueByLabel.set(entry.label.toLowerCase(), entry.value);
  }

  const normalizedFields: GuestOrderFieldEntry[] = [];
  for (const fieldSpec of serviceSpec.input_fields || []) {
    const labelTrimmed = fieldSpec.name.trim();
    const isQuantityField = labelTrimmed.toLowerCase() === 'quantity';
    const submittedVal = valueByLabel.get(labelTrimmed.toLowerCase()) ?? '';

    if (isQuantityField) {
      const minBound = parseNumericBound(fieldSpec.min) ?? 1;
      const maxBound = Math.min(10000, parseNumericBound(fieldSpec.max) ?? 10000);
      if (rawQty < minBound || rawQty > maxBound) {
        return {
          ok: false,
          error: `الكمية لهذه الخدمة يجب أن تكون بين ${minBound} و ${maxBound}.`,
          status: 400,
        };
      }
      continue;
    }

    if (fieldSpec.required && !submittedVal) {
      return {
        ok: false,
        error: `يرجى تعبئة الحقل المطلوب: ${labelTrimmed}`,
        status: 400,
      };
    }

    if (submittedVal.length > 500) {
      return {
        ok: false,
        error: `القيمة المدخلة في ${labelTrimmed} طويلة جداً.`,
        status: 400,
      };
    }

    if (fieldSpec.type === 'number' && submittedVal !== '') {
      const numVal = Number(submittedVal);
      if (!Number.isFinite(numVal)) {
        return {
          ok: false,
          error: `القيمة المدخلة في ${labelTrimmed} يجب أن تكون رقماً صحيحاً.`,
          status: 400,
        };
      }
      const minBound = parseNumericBound(fieldSpec.min);
      const maxBound = parseNumericBound(fieldSpec.max);
      if (minBound !== undefined && numVal < minBound) {
        return {
          ok: false,
          error: `الحد الأدنى لحقل ${labelTrimmed} هو ${minBound}.`,
          status: 400,
        };
      }
      if (maxBound !== undefined && numVal > maxBound) {
        return {
          ok: false,
          error: `الحد الأقصى لحقل ${labelTrimmed} هو ${maxBound}.`,
          status: 400,
        };
      }
    }

    if (
      (fieldSpec.type === 'select' ||
        fieldSpec.type === 'dropdown' ||
        fieldSpec.type === 'radio') &&
      submittedVal !== '' &&
      Array.isArray(fieldSpec.options) &&
      fieldSpec.options.length > 0 &&
      !fieldSpec.options.includes(submittedVal)
    ) {
      return {
        ok: false,
        error: `الاختيار المحدد في ${labelTrimmed} غير متاح.`,
        status: 400,
      };
    }

    if (submittedVal !== '') {
      normalizedFields.push({ label: labelTrimmed, value: submittedVal });
    }
  }

  const total = computeGuestOrderTotal(serviceSpec.price_egp, rawQty);
  if (total <= 0) {
    return {
      ok: false,
      error: 'هذه الخدمة غير متاحة للطلب حالياً.',
      status: 400,
    };
  }

  return {
    ok: true,
    data: {
      qty: rawQty,
      total,
      method,
      methodAccount,
      fields: normalizedFields,
      whatsapp: normalizedWhatsapp,
      transferReference,
      serviceMeta: {
        id: serviceSpec.id,
        title: serviceSpec.name.replace(/wegsm/gi, '').replace(/\s{2,}/g, ' ').trim(),
        deliveryBadge: serviceSpec.delivery_time
          ? String(serviceSpec.delivery_time).replace(/wegsm/gi, '').trim()
          : 'المدة تحدد عند الطلب',
        unitPrice: Number(serviceSpec.price_egp),
      },
    },
  };
}

export function serializeGuestOrderForPolling(order: GuestOrderRecord) {
  return {
    ref: order.ref,
    status: order.status,
    statusLabel: GUEST_ORDER_STATUS_LABELS[order.status] || order.status,
    serviceTitle: order.service.title,
    qty: order.qty,
    total: order.total,
    method: order.method,
    methodLabel: PAYMENT_CONFIG[order.method]?.label || order.method,
    whatsappMasked: maskEgyptianWhatsapp(order.whatsapp),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export function serializeGuestOrderForPublicLookup(order: GuestOrderRecord) {
  return {
    status: order.status,
    statusLabel: GUEST_ORDER_STATUS_LABELS[order.status] || order.status,
    serviceTitle: order.service.title,
    total: order.total,
    createdAt: order.createdAt,
  };
}

export async function sendTelegramOrderNotification(
  order: GuestOrderRecord,
  config: { botToken?: string; chatId?: string }
): Promise<void> {
  const botToken = (config.botToken || '').trim();
  const chatId = (config.chatId || '').trim();
  if (!botToken || !chatId) return;

  const fieldLines = order.fields.map((f) => `• ${f.label}: ${f.value}`);
  const methodLabel = PAYMENT_CONFIG[order.method]?.label || order.method;
  const text = [
    `طلب جديد في Soft Empire`,
    `المرجع: ${order.ref}`,
    `الحالة: ${GUEST_ORDER_STATUS_LABELS[order.status] || order.status}`,
    `الخدمة: ${order.service.title}`,
    `الكمية: ${order.qty}`,
    `الإجمالي: ${order.total.toLocaleString('en-US')} ج.م`,
    `الدفع: ${methodLabel} (${order.methodAccount})`,
    `مرجع التحويل: ${order.transferReference}`,
    `واتساب العميل: ${order.whatsapp}`,
    ...(fieldLines.length > 0 ? ['البيانات:', ...fieldLines] : []),
  ].join('\n');

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
  } catch (err) {
    console.warn(
      '[Telegram] Failed to send order alert:',
      err instanceof Error ? err.message : 'unknown error'
    );
  }
}
