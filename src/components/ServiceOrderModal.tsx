import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import {
  type CatalogInputField,
  type CatalogSection,
  type CatalogService,
  cleanServiceDescription,
  formatCardPriceEgp,
  getDisplayDeliveryTime,
} from '../lib/servicesCatalog';
import {
  PAYMENT_METHOD_LABELS,
  ServiceMetadata,
  StoreOrder,
  StoreService,
  Wallet,
} from '../types';

interface ServiceOrderModalProps {
  service?: StoreService | null;
  catalogService?: CatalogService | null;
  catalogSection?: CatalogSection | null;
  currency?: 'EGP' | 'USD';
  initialInputs?: Record<string, string>;
  onClose: () => void;
  onNavigate: (path: string) => void;
}

function isValidImei(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  if (digits.length !== 15) return false;
  let sum = 0;
  for (let i = 0; i < 15; i += 1) {
    let digit = Number(digits[i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

function parseNumericBound(val: number | string | null | undefined): number | undefined {
  if (val === null || val === undefined || val === '') return undefined;
  const num = Number(val);
  return Number.isFinite(num) ? num : undefined;
}

export function ServiceOrderModal({
  service = null,
  catalogService = null,
  catalogSection = null,
  currency = 'EGP',
  initialInputs,
  onClose,
  onNavigate,
}: ServiceOrderModalProps) {
  const { firebaseUser, getToken } = useAuth();
  const { showToast } = useToast();

  // Legacy StoreService state
  const [selectedPkg, setSelectedPkg] = useState<string>('');
  const [imei, setImei] = useState(initialInputs?.imei || '');
  const [serial, setSerial] = useState(initialInputs?.serial || '');
  const [model, setModel] = useState(initialInputs?.model || '');
  const [playerId, setPlayerId] = useState(initialInputs?.playerId || '');
  const [email, setEmail] = useState(initialInputs?.email || '');
  const [notes, setNotes] = useState(initialInputs?.notes || '');

  // CatalogService dynamic fields state
  const [dynamicValues, setDynamicValues] = useState<Record<string, string>>({});

  // Shared checkout state
  const [paymentMethod, setPaymentMethod] = useState<string>('vodafone_cash');
  const [ownershipConfirmed, setOwnershipConfirmed] = useState(false);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<StoreOrder | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const isCatalogMode = Boolean(catalogService);

  const meta = useMemo<ServiceMetadata>(() => {
    if (!service?.metadataJson) return {};
    try {
      return JSON.parse(service.metadataJson) as ServiceMetadata;
    } catch {
      return {};
    }
  }, [service]);

  const requirements = useMemo<string[]>(() => {
    if (!service?.requirementsJson) return [];
    try {
      return JSON.parse(service.requirementsJson) as string[];
    } catch {
      return [];
    }
  }, [service]);

  const faqs = useMemo<Array<{ q: string; a: string }>>(() => {
    if (!service?.faqJson) return [];
    try {
      return JSON.parse(service.faqJson) as Array<{ q: string; a: string }>;
    } catch {
      return [];
    }
  }, [service]);

  const cleanedCatalogDescription = useMemo(
    () => (catalogService ? cleanServiceDescription(catalogService.description) : null),
    [catalogService]
  );

  useEffect(() => {
    if (!service && !catalogService) return;
    setConfirmedOrder(null);
    setError(null);
    setOwnershipConfirmed(false);

    if (catalogService) {
      const defaults: Record<string, string> = {};
      for (const field of catalogService.input_fields || []) {
        if (
          (field.type === 'select' || field.type === 'dropdown' || field.type === 'radio') &&
          Array.isArray(field.options) &&
          field.options.length > 0
        ) {
          defaults[field.name] = field.options[0];
        } else {
          defaults[field.name] = '';
        }
      }
      setDynamicValues(defaults);
    }

    if (meta.packages && meta.packages.length > 0) {
      setSelectedPkg(meta.packages[0].label);
    } else {
      setSelectedPkg('');
    }

    if (firebaseUser) {
      getToken()
        .then((token) =>
          apiRequest<{ wallet: Wallet }>('/api/store/wallet', { token })
        )
        .then((res) => setWallet(res.wallet))
        .catch(() => {});
    }
  }, [service, catalogService, meta.packages, firebaseUser, getToken]);

  if (!service && !catalogService) return null;

  const activePackage = meta.packages?.find((p) => p.label === selectedPkg);
  const displayPriceEgp = catalogService
    ? catalogService.price_egp_form_total
    : activePackage
      ? activePackage.priceEgp
      : service!.priceEgp;
  const displayPriceUsd = catalogService
    ? String(catalogService.price_usd)
    : activePackage
      ? activePackage.priceUsd
      : service!.priceUsd;

  const modalTitle = catalogService ? catalogService.name : service!.name;

  const handleCatalogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catalogService) return;
    setError(null);

    if (!firebaseUser) {
      onClose();
      onNavigate(`/auth?redirect=${encodeURIComponent(`/services?section=${catalogService.section_id}`)}`);
      return;
    }

    for (const field of catalogService.input_fields || []) {
      const rawVal = (dynamicValues[field.name] ?? '').trim();
      if (field.required && !rawVal) {
        setError(`يرجى تعبئة الحقل المطلوب: ${field.name}`);
        return;
      }
      if (field.type === 'number' && rawVal !== '') {
        const numVal = Number(rawVal);
        if (!Number.isFinite(numVal)) {
          setError(`القيمة المدخلة في ${field.name} يجب أن تكون رقماً صحيحاً.`);
          return;
        }
        const minBound = parseNumericBound(field.min);
        const maxBound = parseNumericBound(field.max);
        if (minBound !== undefined && numVal < minBound) {
          setError(`الحد الأدنى لحقل ${field.name} هو ${minBound}.`);
          return;
        }
        if (maxBound !== undefined && numVal > maxBound) {
          setError(`الحد الأقصى لحقل ${field.name} هو ${maxBound}.`);
          return;
        }
      }
    }

    if (!ownershipConfirmed) {
      setError('يجب الإقرار بأن الخدمة تُنفَّذ على جهاز تملكه قبل إتمام الطلب.');
      return;
    }

    const cleanedInputs: Record<string, string> = {};
    for (const [k, v] of Object.entries(dynamicValues)) {
      const trimmed = v.trim();
      if (trimmed) cleanedInputs[k] = trimmed;
    }

    setSubmitting(true);
    try {
      const token = await getToken();
      const order = await apiRequest<StoreOrder>('/api/store/orders', {
        method: 'POST',
        token,
        body: {
          catalogServiceId: catalogService.id,
          paymentMethod,
          currency: 'EGP',
          ownershipConfirmed: true,
          inputValues: cleanedInputs,
        },
      });
      setConfirmedOrder(order);
      showToast(`تم تسجيل الطلب رقم ${order.orderCode} بنجاح.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر إرسال الطلب';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLegacySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!service) return;
    setError(null);

    if (!firebaseUser) {
      onClose();
      onNavigate(`/auth?redirect=/services/${service.categorySlug || ''}`);
      return;
    }

    if (requirements.includes('imei')) {
      const cleaned = imei.replace(/\D/g, '');
      if (cleaned.length !== 15) {
        setError('يرجى إدخال رقم IMEI صحيح مكون من 15 رقماً.');
        return;
      }
      if (!isValidImei(cleaned)) {
        setError('رقم الـ IMEI المدخل غير مطابق لصيغة التحقق القياسية (Luhn). يرجى مراجعته.');
        return;
      }
    }

    if (requirements.includes('serial') && !serial.trim()) {
      setError('يرجى إدخال الرقم التسلسلي (Serial Number).');
      return;
    }

    if (requirements.includes('playerId') && !playerId.trim()) {
      setError('يرجى إدخال معرف اللاعب (Player ID).');
      return;
    }

    if (requirements.includes('email') && !email.trim()) {
      setError('يرجى إدخال البريد الإلكتروني لاستلام التفعيل أو الكود.');
      return;
    }

    if (!ownershipConfirmed) {
      setError('يرجى تأكيد ملكية الجهاز أو وجود تفويض قانوني قبل إتمام الطلب.');
      return;
    }

    setSubmitting(true);
    try {
      const token = await getToken();
      const order = await apiRequest<StoreOrder>('/api/store/orders', {
        method: 'POST',
        token,
        body: {
          serviceId: service.id,
          selectedPackageLabel: selectedPkg || undefined,
          paymentMethod,
          currency,
          ownershipConfirmed,
          inputValues: {
            ...(imei ? { imei: imei.replace(/\D/g, '') } : {}),
            ...(serial ? { serial: serial.trim() } : {}),
            ...(model ? { model: model.trim() } : {}),
            ...(playerId ? { playerId: playerId.trim() } : {}),
            ...(email ? { email: email.trim() } : {}),
            ...(notes ? { notes: notes.trim() } : {}),
          },
        },
      });
      setConfirmedOrder(order);
      showToast(`تم تسجيل الطلب رقم ${order.orderCode} بنجاح.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر إرسال الطلب';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const buildWhatsAppLink = (order: StoreOrder) => {
    const dynamicLines = isCatalogMode
      ? Object.entries(dynamicValues)
          .filter(([, v]) => v.trim())
          .map(([k, v]) => `${k}: ${v.trim()}`)
      : [
          imei ? `IMEI: ${imei}` : '',
          playerId ? `Player ID: ${playerId}` : '',
          serial ? `Serial: ${serial}` : '',
          model ? `Model: ${model}` : '',
        ];

    const text = [
      `مرحباً Soft Empire (إمبراطورية السوفت)، أؤكد طلبي التالي:`,
      `رقم الطلب: ${order.orderCode}`,
      `الخدمة: ${order.serviceName}`,
      `وسيلة الدفع: ${PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod}`,
      `الإجمالي: ${
        order.currency === 'USD'
          ? `$${order.amountUsd}`
          : `${order.amountEgp.toLocaleString('en-US')} ج.م`
      }`,
      ...dynamicLines,
    ]
      .filter(Boolean)
      .join('\n');

    return `https://wa.me/201001676476?text=${encodeURIComponent(text)}`;
  };

  const renderDynamicCatalogField = (field: CatalogInputField) => {
    const value = dynamicValues[field.name] ?? '';
    const minBound = parseNumericBound(field.min);
    const maxBound = parseNumericBound(field.max);
    const hasOptions = Array.isArray(field.options) && field.options.length > 0;
    const fieldId = `catalog-field-${field.name.replace(/\s+/g, '-')}`;

    return (
      <div
        key={field.name}
        className={`space-y-1.5 ${
          field.type === 'textarea' ? 'sm:col-span-2' : ''
        }`}
      >
        <label
          htmlFor={fieldId}
          className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--ink)]"
        >
          <span dir="auto">
            {field.name}{' '}
            {field.required && <span className="text-[var(--danger)] font-bold">*</span>}
          </span>
          {field.type === 'number' &&
            (minBound !== undefined || maxBound !== undefined) && (
              <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                {minBound !== undefined ? `من ${minBound}` : ''}
                {minBound !== undefined && maxBound !== undefined ? ' · ' : ''}
                {maxBound !== undefined ? `حتى ${maxBound}` : ''}
              </span>
            )}
        </label>

        {field.type === 'textarea' ? (
          <textarea
            id={fieldId}
            rows={3}
            required={Boolean(field.required)}
            value={value}
            onChange={(e) =>
              setDynamicValues((prev) => ({ ...prev, [field.name]: e.target.value }))
            }
            placeholder={field.name}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
          />
        ) : (field.type === 'select' ||
            field.type === 'dropdown' ||
            field.type === 'radio') &&
          hasOptions ? (
          <select
            id={fieldId}
            required={Boolean(field.required)}
            value={value}
            onChange={(e) =>
              setDynamicValues((prev) => ({ ...prev, [field.name]: e.target.value }))
            }
            className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          >
            {field.options!.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        ) : field.type === 'number' ? (
          <input
            id={fieldId}
            type="number"
            dir="ltr"
            required={Boolean(field.required)}
            min={minBound}
            max={maxBound}
            value={value}
            onChange={(e) =>
              setDynamicValues((prev) => ({ ...prev, [field.name]: e.target.value }))
            }
            placeholder={
              minBound !== undefined ? `${minBound}` : field.name
            }
            className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm font-mono text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
          />
        ) : (
          <input
            id={fieldId}
            type="text"
            dir="auto"
            required={Boolean(field.required)}
            value={value}
            onChange={(e) =>
              setDynamicValues((prev) => ({ ...prev, [field.name]: e.target.value }))
            }
            placeholder={field.name}
            className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
          />
        )}
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={modalTitle}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6"
    >
      <div className="glass-card relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl p-5 sm:p-8 shadow-[var(--shadow)]">
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق النافذة"
          className="cursor-pointer sticky float-left top-0 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)] transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        {confirmedOrder ? (
          <div className="space-y-6 pt-2">
            <div className="text-center space-y-3">
              <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <p className="text-xs font-semibold text-[var(--success)]">
                تم تسجيل طلبك بنجاح
              </p>
              <h2 className="text-2xl font-extrabold text-[var(--ink)]">
                رقم الطلب:{' '}
                <span className="font-mono text-[var(--link-and-active)]" dir="ltr">
                  {confirmedOrder.orderCode}
                </span>
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                الطلب حالياً{' '}
                <span className="font-bold text-[var(--ink)]">قيد المراجعة</span> ويمكنك متابعة حالته مباشرة من قسم طلباتي.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-[var(--text-muted)] shrink-0">الخدمة:</span>
                <span className="font-bold text-[var(--ink)] text-left" dir="auto">
                  {confirmedOrder.serviceName}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--text-muted)] shrink-0">وسيلة الدفع:</span>
                <span className="font-semibold text-[var(--link-and-active)]">
                  {PAYMENT_METHOD_LABELS[confirmedOrder.paymentMethod] ||
                    confirmedOrder.paymentMethod}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--text-muted)] shrink-0">المبلغ المطلوب:</span>
                <span className="font-extrabold text-[var(--ink)] font-mono tabular-nums">
                  {confirmedOrder.currency === 'USD'
                    ? `$${confirmedOrder.amountUsd}`
                    : `${confirmedOrder.amountEgp.toLocaleString('en-US')} ج.م`}
                </span>
              </div>
              {confirmedOrder.paymentMethod !== 'wallet' && (
                <div className="border-t border-[var(--divider)] pt-3 text-xs leading-6 text-[var(--text-muted)]">
                  للدفع عبر فودافون كاش أو إنستا باي: أرسل ملخص الطلب على واتساب رقم{' '}
                  <span className="font-mono text-[var(--ink)]" dir="ltr">
                    010 01676476
                  </span>{' '}
                  لتأكيد الدفع والتنفيذ الفوري.
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <a
                href={buildWhatsAppLink(confirmedOrder)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-5 py-3 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
              >
                <MessageCircle className="h-5 w-5" />
                <span>إرسال ملخص الطلب عبر واتساب</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('/dashboard?tab=orders');
                }}
                className="cursor-pointer min-h-[44px] flex-1 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-5 py-3 text-sm font-bold text-[var(--ink)] hover:border-[var(--brand)] transition-colors"
              >
                متابعة حالة الطلب في طلباتي
              </button>
            </div>
          </div>
        ) : catalogService ? (
          <div className="space-y-6">
            {/* Catalog Service Header */}
            <div className="space-y-3 pl-12">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                {catalogSection && (
                  <span className="text-[var(--link-and-active)]">
                    {catalogSection.display_name_ar}
                  </span>
                )}
                {catalogSection && (
                  <span aria-hidden="true" className="text-[var(--text-faint)]">
                    ·
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                  <Clock className="h-3.5 w-3.5 text-[var(--link-and-active)]" />
                  <span>{getDisplayDeliveryTime(catalogService.delivery_time)}</span>
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--ink)]" dir="auto">
                {catalogService.name}
              </h2>

              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-xl font-extrabold font-mono tabular-nums text-[var(--link-and-active)]">
                  {formatCardPriceEgp(catalogService.price_egp)}
                </span>
                {catalogService.price_egp_form_total !== catalogService.price_egp && (
                  <span className="text-xs text-[var(--text-muted)] tabular-nums">
                    (إجمالي الدفع بالمحفظة: {catalogService.price_egp_form_total.toLocaleString('en-US')} ج.م)
                  </span>
                )}
              </div>

              {cleanedCatalogDescription && (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 text-sm leading-7 text-[var(--text-muted)] whitespace-pre-line" dir="auto">
                  {cleanedCatalogDescription}
                </div>
              )}
            </div>

            {/* Catalog Dynamic Order Form */}
            <form onSubmit={handleCatalogSubmit} className="space-y-5">
              {catalogService.input_fields && catalogService.input_fields.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {catalogService.input_fields.map((field) =>
                    renderDynamicCatalogField(field)
                  )}
                </div>
              )}

              {/* Payment Method (Existing Wallet & Checkout Flow) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[var(--ink)] flex items-center gap-1.5">
                    <CreditCard className="h-4 w-4 text-[var(--link-and-active)]" />
                    <span>وسيلة الدفع</span>
                  </label>
                  {wallet && (
                    <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
                      رصيد محفظتك: {wallet.balanceEgp.toLocaleString('en-US')} ج.م
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {[
                    { id: 'vodafone_cash', label: 'فودافون كاش' },
                    { id: 'instapay', label: 'إنستا باي (InstaPay)' },
                    { id: 'fawry', label: 'فوري (Fawry)' },
                    { id: 'card', label: 'بطاقة بنكية' },
                    { id: 'wallet', label: 'رصيد المحفظة' },
                  ].map((pm) => {
                    const active = paymentMethod === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id)}
                        className={`cursor-pointer flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                          active
                            ? 'border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--ink)]'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {pm.id === 'wallet' && <WalletIcon className="h-3.5 w-3.5 text-[var(--link-and-active)]" />}
                        <span>{pm.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mandatory Ownership Acknowledgment */}
              <label className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 text-xs sm:text-sm leading-6 text-[var(--ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={ownershipConfirmed}
                  onChange={(e) => setOwnershipConfirmed(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-[var(--brand)]"
                />
                <span>
                  الخدمة تُنفَّذ على جهاز تملكه، وبإتمام الطلب أنت تقر بذلك.
                </span>
              </label>

              {error && (
                <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs sm:text-sm text-[var(--danger)]">
                  {error}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[var(--divider)] pt-4">
                <div>
                  <span className="text-xs text-[var(--text-muted)] block">إجمالي الدفع</span>
                  <span className="text-2xl font-extrabold text-[var(--ink)] font-mono tabular-nums">
                    {catalogService.price_egp_form_total.toLocaleString('en-US')} ج.م
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="cursor-pointer inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-7 py-3 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:opacity-50 transition-colors"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {submitting
                      ? 'جاري تأكيد الطلب...'
                      : firebaseUser
                        ? 'تأكيد وإرسال الطلب'
                        : 'تسجيل الدخول لإتمام الطلب'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        ) : service ? (
          <div className="space-y-6">
            {/* Legacy Store Service Header (preserved for DashboardPage quick-reorder) */}
            <div className="space-y-2 pl-12">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--link-and-active)] font-semibold">
                <span>{service.brandName}</span>
                <span aria-hidden="true" className="text-[var(--text-faint)]">·</span>
                <span>{service.serviceType}</span>
                <span aria-hidden="true" className="text-[var(--text-faint)]">·</span>
                <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                  <Clock className="h-3.5 w-3.5 text-[var(--link-and-active)]" />
                  {service.deliveryTime}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--ink)]" dir="auto">
                {service.name}
              </h2>
              <p className="text-sm leading-7 text-[var(--text-muted)]">{service.fullDesc}</p>
            </div>

            {(service.notes || requirements.length > 0) && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-2 text-xs leading-6 text-[var(--text-muted)]">
                <div className="font-bold text-[var(--ink)] flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-[var(--link-and-active)]" />
                  <span>المتطلبات والملاحظات الهامة</span>
                </div>
                {service.notes && <p>{service.notes}</p>}
              </div>
            )}

            <form onSubmit={handleLegacySubmit} className="space-y-5">
              {meta.packages && meta.packages.length > 0 && (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[var(--ink)]">
                    اختر الباقة / الفئة المطلوبة
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {meta.packages.map((pkg) => {
                      const active = selectedPkg === pkg.label;
                      return (
                        <button
                          key={pkg.label}
                          type="button"
                          onClick={() => setSelectedPkg(pkg.label)}
                          className={`cursor-pointer flex min-h-[44px] items-center justify-between rounded-xl border px-4 py-3 text-xs sm:text-sm font-semibold transition-colors ${
                            active
                              ? 'border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--ink)]'
                              : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <span dir="auto">{pkg.label}</span>
                          <span className="font-mono tabular-nums text-[var(--link-and-active)] font-bold">
                            {currency === 'USD'
                              ? `$${pkg.priceUsd}`
                              : `${pkg.priceEgp.toLocaleString('en-US')} ج.م`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {requirements.includes('imei') && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="block text-xs font-semibold text-[var(--ink)]">
                      رقم الـ IMEI (15 رقماً) *
                    </label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      maxLength={17}
                      value={imei}
                      onChange={(e) => setImei(e.target.value)}
                      placeholder="356789101234561"
                      className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm font-mono text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                    />
                  </div>
                )}

                {requirements.includes('serial') && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--ink)]">
                      الرقم التسلسلي (Serial / SN) *
                    </label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={serial}
                      onChange={(e) => setSerial(e.target.value)}
                      placeholder="SN / Dongle Serial"
                      className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm font-mono text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                    />
                  </div>
                )}

                {requirements.includes('model') && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--ink)]">
                      موديل الجهاز
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      placeholder="e.g. SM-S918B / iPhone 14 Pro"
                      className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                    />
                  </div>
                )}

                {requirements.includes('playerId') && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="block text-xs font-semibold text-[var(--ink)]">
                      معرف اللاعب (Player ID / UID) *
                    </label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={playerId}
                      onChange={(e) => setPlayerId(e.target.value)}
                      placeholder="5123456789"
                      className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm font-mono text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                    />
                  </div>
                )}

                {requirements.includes('email') && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="block text-xs font-semibold text-[var(--ink)]">
                      البريد الإلكتروني للأداة أو استلام الكود *
                    </label>
                    <input
                      type="email"
                      required
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="account@example.com"
                      className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                    />
                  </div>
                )}

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    ملاحظات إضافية (اختياري)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="إصدار النظام أو الشبكة المقيدة أو رقم للتواصل..."
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[var(--ink)] flex items-center gap-1.5">
                    <CreditCard className="h-4 w-4 text-[var(--link-and-active)]" />
                    <span>وسيلة الدفع</span>
                  </label>
                  {wallet && (
                    <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
                      رصيد محفظتك: {wallet.balanceEgp.toLocaleString('en-US')} ج.م
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {[
                    { id: 'vodafone_cash', label: 'فودافون كاش' },
                    { id: 'instapay', label: 'إنستا باي (InstaPay)' },
                    { id: 'fawry', label: 'فوري (Fawry)' },
                    { id: 'card', label: 'بطاقة بنكية' },
                    { id: 'wallet', label: 'رصيد المحفظة' },
                  ].map((pm) => {
                    const active = paymentMethod === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id)}
                        className={`cursor-pointer flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                          active
                            ? 'border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--ink)]'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {pm.id === 'wallet' && <WalletIcon className="h-3.5 w-3.5 text-[var(--link-and-active)]" />}
                        <span>{pm.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 text-xs leading-6 text-[var(--ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={ownershipConfirmed}
                  onChange={(e) => setOwnershipConfirmed(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[var(--brand)]"
                />
                <span>
                  الخدمة تُنفَّذ على جهاز تملكه، وبإتمام الطلب أنت تقر بذلك.
                </span>
              </label>

              {error && (
                <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs sm:text-sm text-[var(--danger)]">
                  {error}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[var(--divider)] pt-4">
                <div>
                  <span className="text-xs text-[var(--text-muted)] block">الإجمالي</span>
                  <span className="text-2xl font-extrabold text-[var(--ink)] font-mono tabular-nums">
                    {currency === 'USD'
                      ? `$${displayPriceUsd}`
                      : `${displayPriceEgp.toLocaleString('en-US')} ج.م`}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting || service.status !== 'available'}
                  className="cursor-pointer inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-7 py-3 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:opacity-50 transition-colors"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {submitting
                      ? 'جاري تأكيد الطلب...'
                      : service.status !== 'available'
                        ? 'الخدمة غير متاحة حالياً'
                        : firebaseUser
                          ? 'تأكيد وإرسال الطلب'
                          : 'تسجيل الدخول لإتمام الطلب'}
                  </span>
                </button>
              </div>
            </form>

            {faqs.length > 0 && (
              <div className="border-t border-[var(--divider)] pt-5 space-y-2">
                <h3 className="text-sm font-bold text-[var(--ink)]">أسئلة متكررة حول الخدمة</h3>
                {faqs.map((faq, idx) => (
                  <div
                    key={faq.q}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg)] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                      className="cursor-pointer flex min-h-[44px] w-full items-center justify-between px-4 py-3 text-right text-xs font-bold text-[var(--ink)]"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 text-[var(--link-and-active)] transition-transform ${
                          openFaq === idx ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {openFaq === idx && (
                      <div className="border-t border-[var(--divider)] px-4 py-3 text-xs leading-6 text-[var(--text-muted)]">
                        {faq.a}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
