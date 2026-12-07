export type GuestPaymentMethodId = 'vodafone_cash' | 'instapay';

export type GuestOrderStatus =
  | 'awaiting_transfer'
  | 'awaiting_review'
  | 'paid_confirmed'
  | 'contacted'
  | 'delivered'
  | 'rejected'
  | 'expired';

export interface PaymentMethodConfig {
  id: GuestPaymentMethodId;
  label: string;
  account: string;
  alternativeAccounts: string[];
  referenceLabel: string;
  referencePlaceholder: string;
}

export const PAYMENT_CONFIG: Record<GuestPaymentMethodId, PaymentMethodConfig> = {
  vodafone_cash: {
    id: 'vodafone_cash',
    label: 'فودافون كاش',
    account: '01556888344',
    alternativeAccounts: ['01121405240', '01121405990'],
    referenceLabel: 'رقم الهاتف اللي حوّلت منه',
    referencePlaceholder: 'اكتب رقم الهاتف الذي حوّلت منه',
  },
  instapay: {
    id: 'instapay',
    label: 'إنستا باي',
    account: '01001676476',
    alternativeAccounts: [],
    referenceLabel: 'رقم عملية إنستا باي',
    referencePlaceholder: 'اكتب رقم العملية من تطبيق البنك',
  },
};

export const SUPPORT_WHATSAPP_E164 = '201001676476';
export const SUPPORT_WHATSAPP_DISPLAY = '01001676476';
export const WORKING_HOURS_AR =
  'من 10:00 صباحًا حتى 12:00 منتصف الليل، طول أيام الأسبوع (القاهرة)';
export const REVIEW_ETA_AR = 'من 5 إلى 15 دقيقة خلال ساعات العمل';

export const GUEST_ORDER_STATUS_LABELS: Record<GuestOrderStatus, string> = {
  awaiting_transfer: 'بانتظار التحويل',
  awaiting_review: 'بانتظار مراجعة التحويل',
  paid_confirmed: 'تم تأكيد الدفع',
  contacted: 'تم التواصل على واتساب',
  delivered: 'تم التسليم',
  rejected: 'مرفوض',
  expired: 'منتهي الصلاحية',
};

export const OPEN_GUEST_ORDER_STATUSES = new Set<GuestOrderStatus>([
  'awaiting_transfer',
  'awaiting_review',
  'paid_confirmed',
  'contacted',
]);

export const ORDER_REF_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

const EGYPT_WHATSAPP_REGEX = /^(?:\+?20|0020|0)?1[0125][0-9]{8}$/;

function toAsciiDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

export function cleanPhoneInput(raw: string): string {
  return toAsciiDigits(raw).replace(/[\s\-().]/g, '').trim();
}

export function isValidEgyptianWhatsapp(raw: string): boolean {
  const cleaned = cleanPhoneInput(raw);
  return EGYPT_WHATSAPP_REGEX.test(cleaned);
}

export function normalizeEgyptianWhatsappE164(raw: string): string | null {
  const cleaned = cleanPhoneInput(raw);
  if (!EGYPT_WHATSAPP_REGEX.test(cleaned)) return null;
  const digits = cleaned.replace(/^\+/, '').replace(/^00/, '');
  if (digits.startsWith('20') && digits.length === 12) {
    return `+${digits}`;
  }
  if (digits.startsWith('0') && digits.length === 11) {
    return `+20${digits.slice(1)}`;
  }
  if (digits.length === 10 && digits.startsWith('1')) {
    return `+20${digits}`;
  }
  return null;
}

export function maskEgyptianWhatsapp(rawOrE164: string): string {
  const e164 = normalizeEgyptianWhatsappE164(rawOrE164);
  if (!e164) return '010****0000';
  const local = `0${e164.slice(3)}`; // 01XXXXXXXXX (11 digits)
  return `${local.slice(0, 3)}****${local.slice(-4)}`;
}

export function computeGuestOrderTotal(unitPriceEgp: number, qty: number): number {
  const safePrice = Number(unitPriceEgp);
  const safeQty = Math.trunc(Number(qty));
  if (!Number.isFinite(safePrice) || safePrice <= 0 || !Number.isFinite(safeQty) || safeQty < 1) {
    return 0;
  }
  return Math.ceil(safePrice * safeQty);
}

export function isAllowedMethodAccount(
  method: GuestPaymentMethodId,
  account: string
): boolean {
  const cfg = PAYMENT_CONFIG[method];
  const normalized = cleanPhoneInput(account);
  const allowed = [cfg.account, ...cfg.alternativeAccounts].map(cleanPhoneInput);
  return allowed.includes(normalized);
}

export function getPaymentMethodAccounts(method: GuestPaymentMethodId): string[] {
  const cfg = PAYMENT_CONFIG[method];
  return [cfg.account, ...cfg.alternativeAccounts];
}

export function buildGuestOrderWhatsAppMessage(params: {
  ref: string;
  serviceTitle: string;
  total: number;
  fields: Array<{ label: string; value: string }>;
  whatsapp: string;
  transferReference: string;
}): string {
  const fieldLines = params.fields
    .filter((f) => f.value.trim() !== '')
    .map((f) => `${f.label}: ${f.value.trim()}`);

  return [
    'مرحبًا، حوّلت قيمة طلبي في Soft Empire:',
    `الخدمة: ${params.serviceTitle}`,
    `المبلغ: ${params.total.toLocaleString('en-US')} ج.م`,
    ...fieldLines,
    `واتساب: ${params.whatsapp}`,
    `رقم مرجع التحويل: ${params.transferReference}`,
    `مرجع الطلب: ${params.ref}`,
  ].join('\n');
}

export function buildGuestOrderWhatsAppUrl(params: {
  ref: string;
  serviceTitle: string;
  total: number;
  fields: Array<{ label: string; value: string }>;
  whatsapp: string;
  transferReference: string;
}): string {
  const msg = buildGuestOrderWhatsAppMessage(params);
  return `https://wa.me/${SUPPORT_WHATSAPP_E164}?text=${encodeURIComponent(msg)}`;
}
