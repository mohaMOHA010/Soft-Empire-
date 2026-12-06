import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  CreditCard,
  Crown,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Unlock,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiRequest } from '../../lib/api';
import {
  BOARDVIEW_PAYMENT_LABELS,
  BoardviewAccessStatus,
  BoardviewCreditPack,
  BoardviewPaymentMethod,
  BoardviewSubscriptionPlan,
} from '../../types';

const DEFAULT_PLANS: BoardviewSubscriptionPlan[] = [
  {
    code: 'monthly_pro',
    name: 'باقة المحترفين الشهرية (Pro)',
    subtitle: 'مثالية لفنيي الصيانة اليومية في المراكز',
    priceEgp: 299,
    durationDays: 30,
    durationLabel: 'شهري (30 يوم)',
    bonusCredits: 5,
    accessScope: 'pro',
    features: [
      'فتح غير محدود لجميع مخططات Free و Pro',
      'إزالة الحد اليومي للمشاهدة بالكامل',
      '5 رصيد إضافي لفتح أي موديلات VIP بشكل دائم',
      'حفظ الملاحظات وقياسات الممانعات والأوفلاين كاش',
    ],
  },
  {
    code: 'yearly_vip',
    name: 'باقة الخبراء السنوية (VIP الشامل)',
    subtitle: 'توفير 45% + فتح كامل لمخططات الفلاجشيب والآيفون',
    priceEgp: 1990,
    durationDays: 365,
    durationLabel: 'سنوي (365 يوم)',
    bonusCredits: 25,
    accessScope: 'vip',
    isBestValue: true,
    features: [
      'وصول شامل غير محدود لجميع المخططات (Free + Pro + VIP)',
      'أولوية إضافة أحدث أجهزة الفلاجشيب والآيفون 2025',
      '25 رصيد موديلات هدية + حفظ أوفلاين للمخططات',
      'دعم فني مباشر عبر مجتمع مهندسي Soft Empire',
    ],
  },
];

const DEFAULT_CREDIT_PACKS: BoardviewCreditPack[] = [
  {
    code: 'credits_5',
    name: 'باقة 5 رصيد موديلات',
    credits: 5,
    priceEgp: 150,
    perModelEgp: 30,
    description: 'افتح 5 موديلات مدفوعة (Pro أو VIP) مدى الحياة بدون اشتراك شهري.',
  },
  {
    code: 'credits_15',
    name: 'باقة 15 رصيد موديلات',
    credits: 15,
    priceEgp: 390,
    perModelEgp: 26,
    description: 'أفضل قيمة لفتح 15 موديل مدفوع بالكامل والوصول إليها في أي وقت.',
  },
];

const PAYMENT_OPTIONS: Array<{
  id: BoardviewPaymentMethod;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'vodafone_cash',
    label: 'فودافون كاش',
    hint: 'حوّل على 0100-555-8900 وأدخل رقم المحفظة أو المرجع',
    icon: Smartphone,
  },
  {
    id: 'instapay',
    label: 'إنستا باي (InstaPay)',
    hint: 'العنوان الفوري: softempire@instapay',
    icon: Zap,
  },
  {
    id: 'fawry',
    label: 'فوري (Fawry)',
    hint: 'ادفع عبر كود خدمة فوري Pay في أقرب منفذ',
    icon: Store,
  },
  {
    id: 'card',
    label: 'بطاقة بنكية',
    hint: 'Visa / Mastercard / Meeza بوابة دفع مشفرة',
    icon: CreditCard,
  },
  {
    id: 'wallet',
    label: 'رصيد المحفظة',
    hint: 'خصم فوري من رصيد محفظتك في Soft Empire',
    icon: Wallet,
  },
];

export function BoardviewsPaywallModal({
  open,
  onClose,
  onNavigate,
  onAccessUpdated,
  reasonMessage,
  requiredLevel,
  targetModelId,
  targetModelName,
  accessStatus,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;
  onAccessUpdated?: (nextStatus: BoardviewAccessStatus, unlockedModelId?: number) => void;
  reasonMessage?: string;
  requiredLevel?: string;
  targetModelId?: number;
  targetModelName?: string;
  accessStatus?: BoardviewAccessStatus | null;
}) {
  const { firebaseUser, getToken } = useAuth();
  const { showToast } = useToast();

  const [plans, setPlans] = useState<BoardviewSubscriptionPlan[]>(DEFAULT_PLANS);
  const [creditPacks, setCreditPacks] =
    useState<BoardviewCreditPack[]>(DEFAULT_CREDIT_PACKS);

  const [purchaseType, setPurchaseType] = useState<'subscription' | 'credits'>('subscription');
  const [selectedPlanCode, setSelectedPlanCode] = useState<'monthly_pro' | 'yearly_vip'>(
    requiredLevel === 'vip' ? 'yearly_vip' : 'monthly_pro'
  );
  const [selectedPackCode, setSelectedPackCode] = useState<'credits_5' | 'credits_15'>('credits_5');
  const [paymentMethod, setPaymentMethod] =
    useState<BoardviewPaymentMethod>('vodafone_cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [unlockingWithCredit, setUnlockingWithCredit] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelectedPlanCode(requiredLevel === 'vip' ? 'yearly_vip' : 'monthly_pro');
    apiRequest<{
      plans: BoardviewSubscriptionPlan[];
      creditPacks: BoardviewCreditPack[];
    }>('/api/boardviews/plans')
      .then((res) => {
        if (Array.isArray(res.plans) && res.plans.length > 0) setPlans(res.plans);
        if (Array.isArray(res.creditPacks) && res.creditPacks.length > 0) {
          setCreditPacks(res.creditPacks);
        }
      })
      .catch(() => {});
  }, [open, requiredLevel]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activePlan = plans.find((p) => p.code === selectedPlanCode) ?? plans[0];
  const activePack =
    creditPacks.find((c) => c.code === selectedPackCode) ?? creditPacks[0];
  const currentCredits = accessStatus?.creditsBalance ?? 0;
  const canUnlockTargetDirectly =
    Boolean(firebaseUser) && Boolean(targetModelId) && currentCredits >= 1;

  const handleUnlockWithExistingCredit = async () => {
    if (!targetModelId || !firebaseUser) return;
    setUnlockingWithCredit(true);
    try {
      const token = await getToken();
      if (!token) throw new Error('يرجى تسجيل الدخول أولاً');
      const res = await apiRequest<{
        creditsBalance: number;
        accessStatus: BoardviewAccessStatus;
      }>(`/api/boardviews/models/${targetModelId}/unlock`, {
        method: 'POST',
        token,
      });
      showToast(
        `تم فتح الموديل${targetModelName ? ` (${targetModelName})` : ''} بنجاح. الرصيد المتبقي: ${res.creditsBalance}`,
        'success'
      );
      onAccessUpdated?.(res.accessStatus, targetModelId);
      onClose();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر فتح الموديل بالرصيد',
        'error'
      );
    } finally {
      setUnlockingWithCredit(false);
    }
  };

  const handleConfirmPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onClose();
      onNavigate(`/auth?redirect=${encodeURIComponent(window.location.pathname)}`);
      return;
    }

    setSubmitting(true);
    try {
      const token = await getToken();
      if (!token) throw new Error('يرجى تسجيل الدخول أولاً');

      if (purchaseType === 'subscription') {
        const res = await apiRequest<{
          accessStatus: BoardviewAccessStatus;
        }>('/api/boardviews/subscribe', {
          method: 'POST',
          token,
          body: {
            planCode: selectedPlanCode,
            paymentMethod,
            paymentReference: paymentReference.trim(),
          },
        });
        showToast(
          `تم تفعيل ${activePlan.name} بنجاح عبر ${BOARDVIEW_PAYMENT_LABELS[paymentMethod]}!`,
          'success'
        );
        onAccessUpdated?.(res.accessStatus);
        onClose();
      } else {
        const res = await apiRequest<{
          creditsBalance: number;
          accessStatus: BoardviewAccessStatus;
        }>('/api/boardviews/credits/purchase', {
          method: 'POST',
          token,
          body: {
            packCode: selectedPackCode,
            paymentMethod,
            paymentReference: paymentReference.trim(),
          },
        });
        showToast(
          `تم شحن ${activePack.credits} رصيد موديلات! رصيدك الحالي: ${res.creditsBalance}`,
          'success'
        );
        onAccessUpdated?.(res.accessStatus);
        if (!targetModelId) {
          onClose();
        }
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر إتمام عملية الدفع',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 backdrop-blur-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bv-paywall-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bv-glass-surface relative my-auto w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-[24px] border border-[#2F6BFF]/35 bg-[#0B1020] p-5 sm:p-7 shadow-[0_25px_70px_-15px_rgba(0,0,0,0.95)] space-y-6">
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق نافذة الاشتراك"
          className="absolute left-4 top-4 rounded-xl border border-white/10 bg-white/[0.04] p-2 text-slate-300 transition hover:border-white/25 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pl-10">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
              <Crown className="h-6 w-6" />
            </div>
            <div>
              <h2 id="bv-paywall-title" className="text-lg sm:text-xl font-extrabold text-white">
                افتح مكتبة مخططات الهواتف بالكامل
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-300">
                {reasonMessage ||
                  'اختر الاشتراك الشهري أو السنوي بلا حدود، أو افتح الموديل باستخدام رصيد الموديلات.'}
              </p>
            </div>
          </div>

          {accessStatus && !accessStatus.hasUnlimitedDaily && (
            <div className="shrink-0 rounded-xl border border-white/10 bg-[#070B16] px-3.5 py-2 text-xs">
              <span className="text-slate-400">الاستخدام المجاني اليوم: </span>
              <span className="font-mono font-bold text-[#22D3EE]" dir="ltr">
                {accessStatus.usedToday} / {accessStatus.dailyLimit}
              </span>
            </div>
          )}
        </div>

        {/* One-Click Credit Unlock Banner when user has credits */}
        {canUnlockTargetDirectly && (
          <div className="flex flex-col gap-3 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Coins className="h-6 w-6 shrink-0 text-emerald-300" />
              <div>
                <p className="text-sm font-extrabold text-white">
                  لديك{' '}
                  <span className="font-mono text-emerald-300">{currentCredits}</span>{' '}
                  رصيد موديلات متاح في حسابك
                </p>
                <p className="text-xs text-slate-300">
                  استخدم 1 رصيد لفتح جميع لوحات هذا الموديل{targetModelName ? ` (${targetModelName})` : ''} مدى الحياة.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={unlockingWithCredit}
              onClick={handleUnlockWithExistingCredit}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              <Unlock className="h-4 w-4" />
              <span>
                {unlockingWithCredit ? 'جاري الفتح...' : 'فتح الموديل بـ 1 رصيد'}
              </span>
            </button>
          </div>
        )}

        {/* Mode Switcher Tabs: Subscription Plans vs Per-Model Credits */}
        <div
          className="inline-flex rounded-2xl border border-white/[0.08] bg-[#070B16] p-1"
          role="tablist"
          aria-label="نوع الترقية"
        >
          <button
            type="button"
            role="tab"
            aria-selected={purchaseType === 'subscription'}
            onClick={() => setPurchaseType('subscription')}
            className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition ${
              purchaseType === 'subscription'
                ? 'bg-[#2F6BFF] text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            الباقات الشهرية والسنوية
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={purchaseType === 'credits'}
            onClick={() => setPurchaseType('credits')}
            className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition ${
              purchaseType === 'credits'
                ? 'bg-[#2F6BFF] text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            رصيد فتح الموديلات (Pay-per-Model)
          </button>
        </div>

        {/* Plans OR Credits Selection */}
        {purchaseType === 'subscription' ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {plans.map((plan) => {
              const selected = selectedPlanCode === plan.code;
              return (
                <button
                  key={plan.code}
                  type="button"
                  onClick={() => setSelectedPlanCode(plan.code)}
                  className={`relative flex flex-col justify-between rounded-2xl border p-5 text-right transition ${
                    selected
                      ? 'border-[#2F6BFF] bg-[#2F6BFF]/[0.14] shadow-[0_0_28px_-10px_rgba(47,107,255,0.7)]'
                      : 'border-white/[0.08] bg-[#0F1629]/75 hover:border-white/20'
                  }`}
                >
                  {plan.isBestValue && (
                    <span className="absolute left-4 top-4 inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-950">
                      <Sparkles className="h-3 w-3" />
                      الأفضل قيمة
                    </span>
                  )}

                  <div className="space-y-3">
                    <div>
                      <span className="text-xs font-bold text-[#22D3EE]">
                        {plan.durationLabel}
                      </span>
                      <h3 className="mt-1 text-base font-extrabold text-white">
                        {plan.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-400">{plan.subtitle}</p>
                    </div>

                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono text-3xl font-extrabold text-white tabular-nums">
                        {plan.priceEgp.toLocaleString('en-US')}
                      </span>
                      <span className="text-xs font-bold text-slate-300">ج.م</span>
                    </div>

                    <ul className="space-y-2 border-t border-white/[0.08] pt-3 text-xs text-slate-200">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {creditPacks.map((pack) => {
              const selected = selectedPackCode === pack.code;
              return (
                <button
                  key={pack.code}
                  type="button"
                  onClick={() => setSelectedPackCode(pack.code)}
                  className={`flex flex-col justify-between rounded-2xl border p-5 text-right transition ${
                    selected
                      ? 'border-[#22D3EE] bg-[#22D3EE]/[0.1] shadow-[0_0_24px_-10px_rgba(34,211,238,0.65)]'
                      : 'border-white/[0.08] bg-[#0F1629]/75 hover:border-white/20'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#22D3EE]">
                        <Coins className="h-4 w-4" />
                        <span>{pack.credits} رصيد موديلات</span>
                      </span>
                      <span className="font-mono text-xs text-slate-400">
                        {pack.perModelEgp} ج.م / موديل
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-white">{pack.name}</h3>
                    <p className="text-xs leading-relaxed text-slate-300">
                      {pack.description}
                    </p>
                  </div>
                  <div className="mt-4 flex items-baseline gap-1.5 border-t border-white/[0.08] pt-3">
                    <span className="font-mono text-2xl font-extrabold text-white tabular-nums">
                      {pack.priceEgp.toLocaleString('en-US')}
                    </span>
                    <span className="text-xs font-bold text-slate-300">ج.م</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Quick Plan Comparison Matrix */}
        <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#070B16]/85">
          <table className="w-full min-w-[520px] text-right text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] text-slate-400">
                <th className="px-4 py-3 font-bold">المقارنة بين الباقات</th>
                <th className="px-3 py-3 font-bold">مجاني</th>
                <th className="px-3 py-3 font-bold text-[#22D3EE]">Pro شهري</th>
                <th className="px-3 py-3 font-bold text-amber-300">VIP سنوي</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-slate-300">
              <tr>
                <td className="px-4 py-2.5">الحد اليومي للمشاهدة</td>
                <td className="px-3 py-2.5">5 مخططات / يوم</td>
                <td className="px-3 py-2.5 text-emerald-300 font-bold">بلا حدود</td>
                <td className="px-3 py-2.5 text-emerald-300 font-bold">بلا حدود</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5">مخططات Pro الاحترافية</td>
                <td className="px-3 py-2.5 text-slate-500">مقفل (أو بكريدت)</td>
                <td className="px-3 py-2.5 text-emerald-300 font-bold">مفتوح بالكامل</td>
                <td className="px-3 py-2.5 text-emerald-300 font-bold">مفتوح بالكامل</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5">مخططات VIP (الآيفون والفلاجشيب)</td>
                <td className="px-3 py-2.5 text-slate-500">بكريدت فقط</td>
                <td className="px-3 py-2.5 text-cyan-300">5 كريدت هدية</td>
                <td className="px-3 py-2.5 text-emerald-300 font-bold">مفتوح بالكامل + 25 كريدت</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5">الحفظ للعمل أوفلاين بدون إنترنت</td>
                <td className="px-3 py-2.5">للعينات المجانية</td>
                <td className="px-3 py-2.5 text-emerald-300">متاح</td>
                <td className="px-3 py-2.5 text-emerald-300">متاح بأولوية</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Payment Method & Checkout Form */}
        <form onSubmit={handleConfirmPurchase} className="space-y-4 border-t border-white/[0.08] pt-5">
          <div className="space-y-2.5">
            <label className="block text-sm font-extrabold text-white">
              اختر وسيلة الدفع المناسبة لك
            </label>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {PAYMENT_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = paymentMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaymentMethod(opt.id)}
                    className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-center transition ${
                      active
                        ? 'border-[#2F6BFF] bg-[#2F6BFF]/20 text-white'
                        : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <Icon className="h-4 w-4 text-[#22D3EE]" />
                    <span className="text-xs font-bold">{opt.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-400">
              {PAYMENT_OPTIONS.find((p) => p.id === paymentMethod)?.hint}
            </p>
          </div>

          {paymentMethod !== 'wallet' && (
            <div>
              <label
                htmlFor="bv-payment-ref"
                className="mb-1.5 block text-xs font-semibold text-slate-300"
              >
                رقم المرجع / رقم الهاتف المحول منه (اختياري للتأكيد الفوري)
              </label>
              <input
                id="bv-payment-ref"
                type="text"
                dir="ltr"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="مثال: 010xxxxxxxx أو رقم إيصال فوري"
                className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#070B16] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#2F6BFF] focus:outline-none"
              />
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-2">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>
                الإجمالي المطلوب:{' '}
                <strong className="font-mono text-base font-extrabold text-white">
                  {(purchaseType === 'subscription'
                    ? activePlan.priceEgp
                    : activePack.priceEgp
                  ).toLocaleString('en-US')}{' '}
                  ج.م
                </strong>
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2F6BFF] px-7 py-3.5 text-sm font-extrabold text-white shadow-[0_12px_30px_-8px_rgba(47,107,255,0.8)] transition hover:bg-[#2558DB] disabled:opacity-60"
            >
              {!firebaseUser ? (
                <>
                  <Lock className="h-4 w-4" />
                  <span>سجّل الدخول لإتمام التفعيل</span>
                </>
              ) : submitting ? (
                <span>جاري التفعيل الفوري...</span>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>
                    {purchaseType === 'subscription'
                      ? `تفعيل ${activePlan.name}`
                      : `شراء ${activePack.credits} رصيد موديلات`}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
