import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  GUEST_ORDER_STATUS_LABELS,
  type GuestOrderStatus,
  type GuestPaymentMethodId,
  PAYMENT_CONFIG,
  REVIEW_ETA_AR,
  SUPPORT_WHATSAPP_E164,
  WORKING_HOURS_AR,
  buildGuestOrderWhatsAppUrl,
  computeGuestOrderTotal,
  getPaymentMethodAccounts,
  isValidEgyptianWhatsapp,
  maskEgyptianWhatsapp,
  normalizeEgyptianWhatsappE164,
} from '../config/paymentConfig';
import { apiRequest } from '../lib/api';
import {
  type CatalogInputField,
  type CatalogSection,
  type CatalogService,
  cleanServiceDescription,
  formatCardPriceEgp,
  getDisplayDeliveryTime,
} from '../lib/servicesCatalog';

interface GuestOrderCheckoutProps {
  service: CatalogService;
  section: CatalogSection | null;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

interface CreatedOrderResponse {
  ref: string;
  lookupToken: string;
  status: GuestOrderStatus;
  statusLabel: string;
  serviceTitle: string;
  qty: number;
  total: number;
  method: GuestPaymentMethodId;
  methodAccount: string;
  whatsappMasked: string;
  createdAt: string;
}

interface PolledOrderStatus {
  ref: string;
  status: GuestOrderStatus;
  statusLabel: string;
  serviceTitle: string;
  qty: number;
  total: number;
  method: GuestPaymentMethodId;
  methodLabel: string;
  whatsappMasked: string;
  createdAt: string;
  updatedAt: string;
}

const STEPS: Array<{ id: 1 | 2 | 3 | 4; label: string }> = [
  { id: 1, label: 'البيانات' },
  { id: 2, label: 'الدفع' },
  { id: 3, label: 'التأكيد' },
  { id: 4, label: 'الاستلام' },
];

const POLL_INTERVAL_MS = 8000;
const POLL_MAX_DURATION_MS = 120000;

function parseNumericBound(val: number | string | null | undefined): number | undefined {
  if (val === null || val === undefined || val === '') return undefined;
  const num = Number(val);
  return Number.isFinite(num) ? num : undefined;
}

function CopyButton({
  value,
  label = 'نسخ',
}: {
  value: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="cursor-pointer inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-bold text-[var(--link-and-active)] hover:border-[var(--brand)] hover:text-[var(--ink)] transition-colors"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-[var(--success)]" />
          <span className="text-[var(--success)]">تم النسخ</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

export function GuestOrderCheckout({
  service,
  section,
  onBack,
  onNavigate,
}: GuestOrderCheckoutProps) {
  const quantityFieldSpec = useMemo(
    () =>
      (service.input_fields || []).find(
        (f) => f.name.trim().toLowerCase() === 'quantity'
      ) ?? null,
    [service]
  );

  const nonQuantityFields = useMemo(
    () =>
      (service.input_fields || []).filter(
        (f) => f.name.trim().toLowerCase() !== 'quantity'
      ),
    [service]
  );

  const qtyMin = Math.max(1, parseNumericBound(quantityFieldSpec?.min) ?? 1);
  const qtyMax = Math.min(10000, parseNumericBound(quantityFieldSpec?.max) ?? 10000);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [qty, setQty] = useState<number>(qtyMin);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>(() => {
    const defaults: Record<string, string> = {};
    for (const field of service.input_fields || []) {
      if (field.name.trim().toLowerCase() === 'quantity') continue;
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
    return defaults;
  });

  const [whatsappInput, setWhatsappInput] = useState('');
  const [whatsappConfirmed, setWhatsappConfirmed] = useState(false);
  const [method, setMethod] = useState<GuestPaymentMethodId>('vodafone_cash');
  const [selectedAccount, setSelectedAccount] = useState<string>(
    PAYMENT_CONFIG.vodafone_cash.account
  );
  const [agreed, setAgreed] = useState(false);

  // Step 2 state
  const [transferReference, setTransferReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  // Step 3 & 4 state
  const [createdOrder, setCreatedOrder] = useState<CreatedOrderResponse | null>(null);
  const [polledOrder, setPolledOrder] = useState<PolledOrderStatus | null>(null);
  const [pollTimedOut, setPollTimedOut] = useState(false);
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [waOpenedUrl, setWaOpenedUrl] = useState<string>('');
  const [popupBlocked, setPopupBlocked] = useState(false);

  const whatsappInputRef = useRef<HTMLInputElement | null>(null);
  const stepTopRef = useRef<HTMLDivElement | null>(null);

  // Reset when service changes
  useEffect(() => {
    setStep(1);
    setQty(qtyMin);
    const defaults: Record<string, string> = {};
    for (const field of service.input_fields || []) {
      if (field.name.trim().toLowerCase() === 'quantity') continue;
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
    setFieldValues(defaults);
    setStepError(null);
    setTransferReference('');
    setCreatedOrder(null);
    setPolledOrder(null);
    setPollTimedOut(false);
    setPopupBlocked(false);
  }, [service, qtyMin]);

  // Keep selectedAccount synced to chosen payment method
  useEffect(() => {
    setSelectedAccount(PAYMENT_CONFIG[method].account);
  }, [method]);

  const scrollToCheckoutTop = () => {
    stepTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const cleanedDescription = useMemo(
    () => cleanServiceDescription(service.description),
    [service.description]
  );

  const totalEgp = useMemo(
    () => computeGuestOrderTotal(service.price_egp, qty),
    [service.price_egp, qty]
  );

  const normalizedWhatsapp = useMemo(
    () => normalizeEgyptianWhatsappE164(whatsappInput),
    [whatsappInput]
  );

  const maskedWhatsapp = useMemo(
    () => (normalizedWhatsapp ? maskEgyptianWhatsapp(normalizedWhatsapp) : null),
    [normalizedWhatsapp]
  );

  const submittedFieldsList = useMemo(() => {
    const list: Array<{ label: string; value: string }> = [];
    for (const f of nonQuantityFields) {
      const val = (fieldValues[f.name] ?? '').trim();
      if (val) {
        list.push({ label: f.name, value: val });
      }
    }
    return list;
  }, [nonQuantityFields, fieldValues]);

  // Step 1 validation & continue to Step 2
  const handleContinueToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setStepError(null);

    if (!Number.isInteger(qty) || qty < qtyMin || qty > qtyMax) {
      setStepError(`الكمية يجب أن تكون رقماً صحيحاً بين ${qtyMin} و ${qtyMax}.`);
      return;
    }

    for (const field of nonQuantityFields) {
      const rawVal = (fieldValues[field.name] ?? '').trim();
      if (field.required && !rawVal) {
        setStepError(`يرجى تعبئة الحقل المطلوب: ${field.name}`);
        return;
      }
      if (field.type === 'number' && rawVal !== '') {
        const numVal = Number(rawVal);
        if (!Number.isFinite(numVal)) {
          setStepError(`القيمة المدخلة في ${field.name} يجب أن تكون رقماً صحيحاً.`);
          return;
        }
        const minBound = parseNumericBound(field.min);
        const maxBound = parseNumericBound(field.max);
        if (minBound !== undefined && numVal < minBound) {
          setStepError(`الحد الأدنى لحقل ${field.name} هو ${minBound}.`);
          return;
        }
        if (maxBound !== undefined && numVal > maxBound) {
          setStepError(`الحد الأقصى لحقل ${field.name} هو ${maxBound}.`);
          return;
        }
      }
    }

    if (!isValidEgyptianWhatsapp(whatsappInput)) {
      setStepError(
        'رقم الواتساب غير صحيح. يرجى إدخال رقم موبايل مصري صحيح (مثال: 01012345678).'
      );
      whatsappInputRef.current?.focus();
      return;
    }

    if (!whatsappConfirmed) {
      setStepError('يرجى التأكيد على أن الرقم ده فيه واتساب وتقدر تستقبل عليه.');
      return;
    }

    if (!agreed) {
      setStepError('يجب الإقرار بأن الخدمة تُنفَّذ على جهاز تملكه قبل المتابعة.');
      return;
    }

    setStep(2);
    scrollToCheckoutTop();
  };

  // Step 2 confirm transfer -> POST /api/orders + synchronous WhatsApp window open
  const handleConfirmTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setStepError(null);

    const cleanedRef = transferReference.replace(/\s+/g, ' ').trim();
    if (cleanedRef.length < 4) {
      setStepError(
        method === 'vodafone_cash'
          ? 'يرجى كتابة رقم الهاتف اللي حوّلت منه بشكل صحيح.'
          : 'يرجى كتابة رقم عملية إنستا باي بشكل صحيح.'
      );
      return;
    }

    if (!normalizedWhatsapp) {
      setStepError('رقم الواتساب غير صحيح. ارجع للخطوة السابقة لتعديله.');
      return;
    }

    // Open blank tab synchronously inside user click gesture so popup blockers don't block WhatsApp
    let waTab: Window | null = null;
    try {
      waTab = window.open('', '_blank');
    } catch {
      waTab = null;
    }

    setSubmitting(true);
    setPopupBlocked(false);

    try {
      const created = await apiRequest<CreatedOrderResponse>('/api/orders', {
        method: 'POST',
        body: {
          serviceId: service.id,
          qty,
          fields: submittedFieldsList,
          method,
          methodAccount: selectedAccount,
          whatsapp: normalizedWhatsapp,
          transferReference: cleanedRef,
          agreed: true,
        },
      });

      const waUrl = buildGuestOrderWhatsAppUrl({
        ref: created.ref,
        serviceTitle: created.serviceTitle || service.name,
        total: created.total,
        fields: submittedFieldsList,
        whatsapp: normalizedWhatsapp,
        transferReference: cleanedRef,
      });

      setWaOpenedUrl(waUrl);

      if (waTab && !waTab.closed) {
        waTab.opener = null;
        waTab.location.href = waUrl;
      } else {
        setPopupBlocked(true);
      }

      try {
        sessionStorage.setItem(
          `soft_empire_order_token_${created.ref}`,
          created.lookupToken
        );
        sessionStorage.setItem('soft_empire_last_order_ref', created.ref);
      } catch {
        // Ignore sessionStorage failures
      }

      setCreatedOrder(created);
      setPolledOrder({
        ref: created.ref,
        status: created.status,
        statusLabel: created.statusLabel,
        serviceTitle: created.serviceTitle,
        qty: created.qty,
        total: created.total,
        method: created.method,
        methodLabel: PAYMENT_CONFIG[created.method]?.label || created.method,
        whatsappMasked: created.whatsappMasked,
        createdAt: created.createdAt,
        updatedAt: created.createdAt,
      });
      setPollTimedOut(false);
      setStep(3);
      scrollToCheckoutTop();
    } catch (err) {
      if (waTab && !waTab.closed) {
        waTab.close();
      }
      setStepError(
        err instanceof Error ? err.message : 'تعذر تأكيد الطلب حالياً. حاول مرة أخرى.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const fetchOrderStatusNow = useCallback(
    async (orderRef: string, lookupToken: string) => {
      try {
        const res = await apiRequest<PolledOrderStatus>(
          `/api/orders/${encodeURIComponent(orderRef)}?k=${encodeURIComponent(lookupToken)}`
        );
        setPolledOrder(res);
        if (
          res.status === 'paid_confirmed' ||
          res.status === 'contacted' ||
          res.status === 'delivered'
        ) {
          setStep(4);
          scrollToCheckoutTop();
        }
        return res;
      } catch {
        return null;
      }
    },
    []
  );

  // Step 3 polling every 8 seconds for 2 minutes
  useEffect(() => {
    if (step !== 3 || !createdOrder) return;
    let active = true;
    const startedAt = Date.now();

    const intervalId = window.setInterval(async () => {
      if (!active) return;
      if (Date.now() - startedAt >= POLL_MAX_DURATION_MS) {
        setPollTimedOut(true);
        window.clearInterval(intervalId);
        return;
      }
      const res = await fetchOrderStatusNow(createdOrder.ref, createdOrder.lookupToken);
      if (
        res &&
        (res.status === 'paid_confirmed' ||
          res.status === 'contacted' ||
          res.status === 'delivered')
      ) {
        window.clearInterval(intervalId);
      }
    }, POLL_INTERVAL_MS);

    const timeoutId = window.setTimeout(() => {
      if (active) {
        setPollTimedOut(true);
        window.clearInterval(intervalId);
      }
    }, POLL_MAX_DURATION_MS);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.clearTimeout(timeoutId);
    };
  }, [step, createdOrder, fetchOrderStatusNow]);

  const handleManualStatusRefresh = async () => {
    if (!createdOrder || refreshingStatus) return;
    setRefreshingStatus(true);
    await fetchOrderStatusNow(createdOrder.ref, createdOrder.lookupToken);
    setRefreshingStatus(false);
  };

  const renderDynamicField = (field: CatalogInputField) => {
    const value = fieldValues[field.name] ?? '';
    const minBound = parseNumericBound(field.min);
    const maxBound = parseNumericBound(field.max);
    const hasOptions = Array.isArray(field.options) && field.options.length > 0;
    const fieldId = `guest-field-${field.name.replace(/\s+/g, '-')}`;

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
              setFieldValues((prev) => ({ ...prev, [field.name]: e.target.value }))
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
              setFieldValues((prev) => ({ ...prev, [field.name]: e.target.value }))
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
              setFieldValues((prev) => ({ ...prev, [field.name]: e.target.value }))
            }
            placeholder={minBound !== undefined ? `${minBound}` : field.name}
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
              setFieldValues((prev) => ({ ...prev, [field.name]: e.target.value }))
            }
            placeholder={field.name}
            className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
          />
        )}
      </div>
    );
  };

  const currentPaymentCfg = PAYMENT_CONFIG[method];
  const accountsList = getPaymentMethodAccounts(method);
  const currentStatus: GuestOrderStatus =
    polledOrder?.status || createdOrder?.status || 'awaiting_review';
  const currentStatusLabel =
    GUEST_ORDER_STATUS_LABELS[currentStatus] || 'بانتظار مراجعة التحويل';

  return (
    <div ref={stepTopRef} className="space-y-6">
      {/* Fixed/Sticky Progress Bar (RTL right-to-left) */}
      <div className="sticky top-[74px] z-30 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-[var(--shadow)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="خطوات الطلب" className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {STEPS.map((item, idx) => {
              const isCurrent = step === item.id;
              const isCompleted = step > item.id;
              return (
                <React.Fragment key={item.id}>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs sm:text-sm font-bold transition-colors ${
                      isCurrent
                        ? 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
                        : isCompleted
                          ? 'bg-[var(--success-bg)] text-[var(--success)] border border-[var(--success-border)]'
                          : 'text-[var(--text-muted)]'
                    }`}
                  >
                    <span className="font-mono tabular-nums">{item.id}</span>
                    <span>{item.label}</span>
                  </span>
                  {idx < STEPS.length - 1 && (
                    <span aria-hidden="true" className="text-[var(--text-faint)] font-bold">
                      ·
                    </span>
                  )}
                </React.Fragment>
              );
            })}
          </nav>

          {step < 3 && (
            <button
              type="button"
              onClick={onBack}
              className="cursor-pointer inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-bold text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)] transition-colors"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>العودة للخدمات</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Checkout Card */}
      <div className="glass-card rounded-3xl p-5 sm:p-8 space-y-6">
        {/* Service Summary Banner */}
        <div className="border-b border-[var(--divider)] pb-5 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            {section && (
              <span className="text-[var(--link-and-active)]">{section.display_name_ar}</span>
            )}
            {section && <span className="text-[var(--text-faint)]">·</span>}
            <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
              <Clock className="h-3.5 w-3.5 text-[var(--link-and-active)]" />
              <span>{getDisplayDeliveryTime(service.delivery_time)}</span>
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--ink)]" dir="auto">
              {service.name}
            </h2>
            <div className="shrink-0 text-right sm:text-left">
              <span className="text-xs text-[var(--text-muted)] block">سعر الوحدة</span>
              <span className="text-lg font-extrabold font-mono tabular-nums text-[var(--link-and-active)]">
                {formatCardPriceEgp(service.price_egp)}
              </span>
            </div>
          </div>

          {step === 1 && cleanedDescription && (
            <div
              className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 text-sm leading-7 text-[var(--text-muted)] whitespace-pre-line"
              dir="auto"
            >
              {cleanedDescription}
            </div>
          )}
        </div>

        {/* STEP 1: البيانات */}
        {step === 1 && (
          <form onSubmit={handleContinueToPayment} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {nonQuantityFields.map((field) => renderDynamicField(field))}

              {/* Quantity field (1 to 10000) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="guest-qty-input"
                  className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--ink)]"
                >
                  <span>
                    الكمية <span className="text-[var(--danger)] font-bold">*</span>
                  </span>
                  <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                    من {qtyMin} حتى {qtyMax.toLocaleString('en-US')}
                  </span>
                </label>
                <input
                  id="guest-qty-input"
                  type="number"
                  dir="ltr"
                  min={qtyMin}
                  max={qtyMax}
                  step={1}
                  required
                  value={qty}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    setQty(Number.isNaN(parsed) ? qtyMin : parsed);
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm font-mono text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                />
              </div>

              {/* Required WhatsApp Number */}
              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="guest-whatsapp-input"
                  className="block text-xs font-semibold text-[var(--ink)]"
                >
                  رقم الواتساب <span className="text-[var(--danger)] font-bold">*</span>
                </label>
                <div className="relative">
                  <Smartphone className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--link-and-active)]" />
                  <input
                    ref={whatsappInputRef}
                    id="guest-whatsapp-input"
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    required
                    value={whatsappInput}
                    onChange={(e) => setWhatsappInput(e.target.value)}
                    placeholder="01012345678"
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pr-10 pl-4 text-sm font-mono text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                  />
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  هنبعتلك بيانات التسليم على الواتساب على الرقم ده، فاتأكد إنه صح
                </p>

                {maskedWhatsapp && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--info-border)] bg-[var(--info-bg)] px-3.5 py-2 text-xs text-[var(--ink)]">
                    <span>
                      هنتواصل معاك على واتساب:{' '}
                      <strong className="font-mono text-[var(--link-and-active)]" dir="ltr">
                        {maskedWhatsapp}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        whatsappInputRef.current?.focus();
                        whatsappInputRef.current?.select();
                      }}
                      className="cursor-pointer font-bold text-[var(--link-and-active)] underline hover:text-[var(--brand-hover)]"
                    >
                      تعديل
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Required WhatsApp confirmation checkbox */}
            <label className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 text-xs sm:text-sm leading-6 text-[var(--ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={whatsappConfirmed}
                onChange={(e) => setWhatsappConfirmed(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-[var(--brand)]"
              />
              <span>الرقم ده فيه واتساب وأقدر أستقبل عليه</span>
            </label>

            {/* Payment Method Selector (Vodafone Cash + InstaPay ONLY) */}
            <div className="space-y-2.5">
              <label className="text-xs font-bold text-[var(--ink)] flex items-center gap-1.5">
                <CreditCard className="h-4 w-4 text-[var(--link-and-active)]" />
                <span>اختر وسيلة الدفع</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(['vodafone_cash', 'instapay'] as GuestPaymentMethodId[]).map((pmId) => {
                  const cfg = PAYMENT_CONFIG[pmId];
                  const active = method === pmId;
                  return (
                    <button
                      key={pmId}
                      type="button"
                      onClick={() => setMethod(pmId)}
                      className={`cursor-pointer flex min-h-[48px] items-center justify-between rounded-xl border px-4 py-3 text-sm font-bold transition-colors ${
                        active
                          ? 'border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--ink)]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <span>{cfg.label}</span>
                      <span
                        className={`h-4 w-4 rounded-full border-2 ${
                          active
                            ? 'border-[var(--brand)] bg-[var(--brand)]'
                            : 'border-[var(--border)] bg-transparent'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Existing Ownership & Terms Checkbox */}
            <label className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 text-xs sm:text-sm leading-6 text-[var(--ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-[var(--brand)]"
              />
              <span>
                الخدمة تُنفَّذ على جهاز تملكه، وبإتمام الطلب أنت تقر بذلك.
              </span>
            </label>

            {stepError && (
              <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs sm:text-sm text-[var(--danger)]">
                {stepError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[var(--divider)] pt-4">
              <div>
                <span className="text-xs text-[var(--text-muted)] block">الإجمالي المطلوب</span>
                <span className="text-2xl font-extrabold text-[var(--ink)] font-mono tabular-nums">
                  {totalEgp.toLocaleString('en-US')} ج.م
                </span>
              </div>

              <button
                type="submit"
                className="cursor-pointer inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-7 py-3 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>
                  متابعة للدفع ({totalEgp.toLocaleString('en-US')} ج.م)
                </span>
              </button>
            </div>
          </form>
        )}

        {/* STEP 2: الدفع */}
        {step === 2 && (
          <form onSubmit={handleConfirmTransfer} className="space-y-6">
            <div className="space-y-1">
              <h3 className="text-xl font-extrabold text-[var(--ink)]">ادفع بضغطة نسخ</h3>
              <p className="text-sm text-[var(--text-muted)]">
                انسخ المبلغ والحساب وحوّل من محفظتك
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Block 1: Exact Amount */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 space-y-3">
                <span className="text-xs font-semibold text-[var(--text-muted)] block">
                  المبلغ المطلوب تحويله (بالظبط)
                </span>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-2xl font-extrabold font-mono tabular-nums text-[var(--link-and-active)]">
                    {totalEgp.toLocaleString('en-US')} ج.م
                  </span>
                  <CopyButton value={String(totalEgp)} label="نسخ المبلغ" />
                </div>
              </div>

              {/* Block 2: Transfer Account + Alternatives */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
                    حوّل على الحساب ده ({currentPaymentCfg.label})
                  </span>
                </div>

                <div className="space-y-2">
                  {accountsList.map((acct, index) => {
                    const isPrimary = index === 0;
                    const isSelected = selectedAccount === acct;
                    return (
                      <div
                        key={acct}
                        onClick={() => setSelectedAccount(acct)}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 cursor-pointer transition-colors ${
                          isSelected
                            ? 'border-[var(--brand)] bg-[var(--surface-muted)]'
                            : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--brand)]'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <span className="text-[11px] font-semibold text-[var(--text-muted)] block">
                            {isPrimary ? 'الحساب الأساسي' : `حساب بديل ${index}`}
                          </span>
                          <span
                            dir="ltr"
                            className="text-base font-extrabold font-mono text-[var(--ink)] tracking-wide"
                          >
                            {acct}
                          </span>
                        </div>
                        <CopyButton value={acct} label="نسخ الرقم" />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Block 3: Payment Instructions */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 space-y-2.5">
              <h4 className="text-sm font-bold text-[var(--ink)]">تعليمات الدفع</h4>
              <ul className="space-y-1.5 text-xs sm:text-sm text-[var(--text-muted)] list-disc list-inside leading-6">
                <li>افتح تطبيق المحفظة أو إنستا باي على موبايلك</li>
                <li>حوّل المبلغ بالظبط زي ما هو مكتوب ({totalEgp.toLocaleString('en-US')} ج.م)</li>
                <li>تأكد من تحويل المبلغ على الحساب الصحيح الموضح فوق</li>
                <li>اكتب {currentPaymentCfg.referenceLabel} في الخانة اللي تحت</li>
                <li>اضغط «حوّلت — أكّد الطلب» لإرسال طلبك للمراجعة</li>
              </ul>
              <p className="text-xs text-[var(--link-and-active)] pt-1">
                ساعات العمل: {WORKING_HOURS_AR}
              </p>
            </div>

            {/* Block 4: Transfer Reference Input */}
            <div className="space-y-1.5">
              <label
                htmlFor="guest-transfer-ref"
                className="block text-xs font-bold text-[var(--ink)]"
              >
                {currentPaymentCfg.referenceLabel}{' '}
                <span className="text-[var(--danger)]">*</span>
              </label>
              <input
                id="guest-transfer-ref"
                type="text"
                dir="ltr"
                required
                value={transferReference}
                onChange={(e) => setTransferReference(e.target.value)}
                placeholder={currentPaymentCfg.referencePlaceholder}
                className="min-h-[46px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm font-mono text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>

            {stepError && (
              <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs sm:text-sm text-[var(--danger)]">
                {stepError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-[var(--divider)] pt-4">
              <div className="flex flex-col sm:flex-row gap-3 flex-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="cursor-pointer inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-6 py-3 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>
                    {submitting ? 'جاري تسجيل الطلب...' : 'حوّلت — أكّد الطلب'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setStepError(null);
                    setStep(1);
                    scrollToCheckoutTop();
                  }}
                  className="cursor-pointer inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-5 py-3 text-sm font-bold text-[var(--ink)] hover:border-[var(--brand)] transition-colors"
                >
                  تعديل البيانات
                </button>
              </div>
            </div>

            <div className="text-center pt-1">
              <a
                href={`https://wa.me/${SUPPORT_WHATSAPP_E164}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--link-and-active)] hover:text-[var(--brand-hover)] underline"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>الصفحة قفلت؟ ابعتلنا على واتساب</span>
              </a>
            </div>
          </form>
        )}

        {/* STEP 3: التأكيد */}
        {step === 3 && createdOrder && (
          <div className="space-y-6 text-center py-2">
            <div className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--info-border)] bg-[var(--info-bg)] text-[var(--link-and-active)]">
              {!pollTimedOut ? (
                <RefreshCw className="h-8 w-8 animate-spin" />
              ) : (
                <Clock className="h-8 w-8 text-[var(--warning)]" />
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-2xl font-extrabold text-[var(--ink)]">
                استلمنا طلبك وبانراجع التحويل
              </h3>
              <p className="text-sm text-[var(--text-muted)]">
                متوسط وقت المراجعة: <span className="font-bold text-[var(--ink)]">{REVIEW_ETA_AR}</span>
              </p>
            </div>

            <div className="mx-auto max-w-md rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 space-y-3">
              <span className="text-xs text-[var(--text-muted)] block">الرقم المرجعي للطلب</span>
              <div className="flex items-center justify-center gap-3">
                <span
                  dir="ltr"
                  className="text-2xl font-extrabold font-mono text-[var(--link-and-active)] tracking-wider"
                >
                  {createdOrder.ref}
                </span>
                <CopyButton value={createdOrder.ref} label="نسخ" />
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                الحالة الحالية:{' '}
                <span className="font-bold text-[var(--warning)]">{currentStatusLabel}</span>
              </div>
            </div>

            {pollTimedOut && (
              <div className="mx-auto max-w-lg rounded-2xl border border-[var(--warning-border)] bg-[var(--warning-bg)] p-4 text-sm text-[var(--warning)] leading-7">
                طلبك محفوظ برقم{' '}
                <strong className="font-mono" dir="ltr">
                  {createdOrder.ref}
                </strong>
                ، وهنكلمك على واتساب أول ما نراجع التحويل
              </div>
            )}

            {popupBlocked && waOpenedUrl && (
              <div className="mx-auto max-w-lg rounded-2xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4 text-xs sm:text-sm text-[var(--success)] space-y-2">
                <p>اضغط الزر التالي لفتح محادثة واتساب وإرسال ملخص التحويل:</p>
                <a
                  href={waOpenedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2 text-xs sm:text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>إرسال ملخص الطلب على واتساب</span>
                </a>
              </div>
            )}

            <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleManualStatusRefresh}
                disabled={refreshingStatus}
                className="cursor-pointer inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-5 py-2.5 text-sm font-bold text-[var(--ink)] hover:border-[var(--brand)] transition-colors"
              >
                <RefreshCw className={`h-4 w-4 ${refreshingStatus ? 'animate-spin' : ''}`} />
                <span>تحديث الحالة</span>
              </button>

              {waOpenedUrl && (
                <a
                  href={waOpenedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-5 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>فتح واتساب</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  setStep(4);
                  scrollToCheckoutTop();
                }}
                className="cursor-pointer inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-5 py-2.5 text-sm font-bold text-[var(--ink)] hover:border-[var(--brand)] transition-colors"
              >
                <span>متابعة لصفحة الاستلام</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: الاستلام */}
        {step === 4 && createdOrder && (
          <div className="space-y-6 py-2">
            <div className="text-center space-y-3">
              <div className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--info-bg)] border border-[var(--info-border)] text-[var(--link-and-active)]">
                <CheckCircle2 className="h-8 w-8" />
              </div>

              <div>
                <span
                  className={`inline-block rounded-lg border px-3 py-1 text-xs font-bold ${
                    currentStatus === 'paid_confirmed' ||
                    currentStatus === 'contacted' ||
                    currentStatus === 'delivered'
                      ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]'
                      : currentStatus === 'rejected' || currentStatus === 'expired'
                        ? 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]'
                        : 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]'
                  }`}
                >
                  {currentStatusLabel}
                </span>
              </div>

              <h3 className="text-2xl font-extrabold text-[var(--ink)]">تم استلام طلبك</h3>

              <div className="inline-flex items-center justify-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-5 py-3">
                <span
                  dir="ltr"
                  className="text-2xl font-extrabold font-mono text-[var(--link-and-active)] tracking-wider"
                >
                  {createdOrder.ref}
                </span>
                <CopyButton value={createdOrder.ref} label="نسخ" />
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-[var(--text-muted)]">الخدمة:</span>
                <span className="font-bold text-[var(--ink)] text-left" dir="auto">
                  {polledOrder?.serviceTitle || createdOrder.serviceTitle}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--text-muted)]">الكمية:</span>
                <span className="font-mono font-bold text-[var(--ink)]">
                  {polledOrder?.qty || createdOrder.qty}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--text-muted)]">الإجمالي:</span>
                <span className="font-extrabold font-mono tabular-nums text-[var(--link-and-active)]">
                  {(polledOrder?.total || createdOrder.total).toLocaleString('en-US')} ج.م
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--text-muted)]">وسيلة الدفع:</span>
                <span className="font-semibold text-[var(--ink)]">
                  {PAYMENT_CONFIG[createdOrder.method]?.label || createdOrder.method}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--text-muted)]">رقم الواتساب:</span>
                <span dir="ltr" className="font-mono text-[var(--ink)]">
                  {polledOrder?.whatsappMasked || createdOrder.whatsappMasked}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 text-center text-sm text-[var(--text-muted)] leading-7">
              هنراجع التحويل ونتواصل معاك على واتساب على الرقم اللي كتبته
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <a
                href={
                  waOpenedUrl ||
                  `https://wa.me/${SUPPORT_WHATSAPP_E164}?text=${encodeURIComponent(
                    `مرجع الطلب: ${createdOrder.ref}`
                  )}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-5 py-3 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
              >
                <MessageCircle className="h-5 w-5" />
                <span>كلمنا على واتساب</span>
              </a>

              <button
                type="button"
                onClick={() => onNavigate('/track')}
                className="cursor-pointer flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-5 py-3 text-sm font-bold text-[var(--ink)] hover:border-[var(--brand)] transition-colors"
              >
                <Search className="h-4 w-4" />
                <span>تتبع الطلب</span>
              </button>

              <button
                type="button"
                onClick={onBack}
                className="cursor-pointer flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-5 py-3 text-sm font-bold text-[var(--ink)] hover:border-[var(--brand)] transition-colors"
              >
                العودة للخدمات
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
