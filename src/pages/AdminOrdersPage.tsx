import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import {
  GUEST_ORDER_STATUS_LABELS,
  type GuestOrderStatus,
  type GuestPaymentMethodId,
  PAYMENT_CONFIG,
} from '../config/paymentConfig';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';

interface AdminGuestOrder {
  ref: string;
  createdAt: string;
  updatedAt: string;
  status: GuestOrderStatus;
  statusLabel: string;
  statusHistory: Array<{
    status: GuestOrderStatus;
    note: string;
    at: string;
    by?: string;
  }>;
  service: {
    id: number;
    title: string;
    deliveryBadge: string;
    unitPrice: number;
  };
  qty: number;
  total: number;
  method: GuestPaymentMethodId;
  methodAccount: string;
  fields: Array<{ label: string; value: string }>;
  whatsapp: string;
  transferReference: string;
  transferSubmittedAt: string;
  notes: string;
}

function getStatusBadgeClass(status: GuestOrderStatus): string {
  if (status === 'paid_confirmed') {
    return 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200';
  }
  if (status === 'contacted') {
    return 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200';
  }
  if (status === 'delivered') {
    return 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200';
  }
  if (status === 'rejected' || status === 'expired') {
    return 'border-rose-400/40 bg-rose-500/15 text-rose-200';
  }
  return 'border-amber-400/40 bg-amber-500/15 text-amber-200';
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('ar-EG', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export function AdminOrdersPage({
  onNavigate,
}: {
  onNavigate: (path: string, options?: { replace?: boolean }) => void;
}) {
  const {
    user,
    firebaseUser,
    dbUser,
    loading: authLoading,
    getToken,
    hasPermission,
    hasAnyPermission,
  } = useAuth();
  const { showToast } = useToast();

  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const [orders, setOrders] = useState<AdminGuestOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingRef, setUpdatingRef] = useState<string | null>(null);
  const [rejectingRef, setRejectingRef] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [copiedRef, setCopiedRef] = useState<string | null>(null);

  const isSignedIn = Boolean(user || firebaseUser);
  const canViewOrders =
    hasAnyPermission('orders.view', 'orders.edit') ||
    (!user && Boolean(firebaseUser) && dbUser?.role === 'admin');
  const canEditOrders =
    hasPermission('orders.edit') ||
    (!user && Boolean(firebaseUser) && dbUser?.role === 'admin');

  useEffect(() => {
    applySeoMetadata({
      title: 'إدارة طلبات الزوار – Soft Empire',
      description: 'لوحة مراجعة طلبات الزوار وتأكيد التحويلات في Soft Empire.',
      path: '/admin/orders',
    });
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!isSignedIn) {
      onNavigate('/login?next=%2Fadmin%2Forders', { replace: true });
      return;
    }
    if (!canViewOrders) {
      onNavigate('/no-access', { replace: true });
    }
  }, [authLoading, isSignedIn, canViewOrders, onNavigate]);

  const loadOrders = useCallback(async () => {
    if (!canViewOrders) return;
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      const res = await apiRequest<{ orders: AdminGuestOrder[] }>(
        `/api/admin/orders?status=${filter}`,
        { token }
      );
      setOrders(res.orders || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل الطلبات');
    } finally {
      setLoading(false);
    }
  }, [canViewOrders, filter, getToken]);

  useEffect(() => {
    if (!authLoading && canViewOrders) {
      void loadOrders();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, canViewOrders, loadOrders]);

  const handleStatusUpdate = async (
    ref: string,
    status: GuestOrderStatus,
    note = ''
  ) => {
    if (updatingRef) return;
    setUpdatingRef(ref);
    try {
      const token = await getToken();
      const res = await apiRequest<{ order: AdminGuestOrder }>(
        `/api/admin/orders/${encodeURIComponent(ref)}/status`,
        {
          method: 'POST',
          token,
          body: { status, note },
        }
      );
      setOrders((prev) =>
        prev.map((o) => (o.ref === ref ? res.order : o))
      );
      setRejectingRef(null);
      setRejectReason('');
      showToast(
        `تم تحديث حالة ${ref} إلى: ${GUEST_ORDER_STATUS_LABELS[status]}`,
        'success'
      );
      if (filter === 'open' && (status === 'delivered' || status === 'rejected')) {
        void loadOrders();
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر تحديث الحالة',
        'error'
      );
    } finally {
      setUpdatingRef(null);
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedRef(text);
      window.setTimeout(() => setCopiedRef(null), 1500);
    } catch {
      // ignore
    }
  };

  if (authLoading || !isSignedIn || !canViewOrders) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-slate-300">
        جاري التحقق من صلاحيات الإدارة...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            طلبات الزوار ومراجعة التحويلات
          </h1>
          <p className="text-sm text-slate-400">
            مراجعة مراجع فودافون كاش وإنستا باي وتحديث حالة التنفيذ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter('open')}
            className={`cursor-pointer min-h-[40px] rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
              filter === 'open'
                ? 'border-[#2F6BFF] bg-[#2F6BFF] text-white'
                : 'border-[#1e293b] bg-[#0D1324] text-slate-300 hover:text-white'
            }`}
          >
            الطلبات المفتوحة
          </button>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`cursor-pointer min-h-[40px] rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
              filter === 'all'
                ? 'border-[#2F6BFF] bg-[#2F6BFF] text-white'
                : 'border-[#1e293b] bg-[#0D1324] text-slate-300 hover:text-white'
            }`}
          >
            كل الطلبات
          </button>
          <button
            type="button"
            onClick={() => void loadOrders()}
            className="cursor-pointer inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#1e293b] bg-[#0D1324] px-3.5 py-2 text-xs font-bold text-cyan-300 hover:border-cyan-400/60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-40 rounded-2xl border border-[#1e293b] bg-slate-900/40 animate-pulse"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-[#1e293b] bg-[#0D1324]/85 p-10 text-center text-slate-400">
          لا توجد طلبات في هذا التصنيف حالياً.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const waClean = order.whatsapp.replace(/^\+/, '');
            const isRejecting = rejectingRef === order.ref;
            const busy = updatingRef === order.ref;

            return (
              <div
                key={order.ref}
                className="glass-card rounded-2xl border border-sky-400/15 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopy(order.ref)}
                        className="cursor-pointer inline-flex items-center gap-1.5 font-mono text-base font-extrabold text-cyan-300 hover:text-white"
                      >
                        <span dir="ltr">{order.ref}</span>
                        {copiedRef === order.ref ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>

                      <span
                        className={`rounded-lg border px-2.5 py-0.5 text-xs font-bold ${getStatusBadgeClass(
                          order.status
                        )}`}
                      >
                        {order.statusLabel}
                      </span>
                    </div>

                    <h2 className="text-base font-bold text-white" dir="auto">
                      {order.service.title}
                    </h2>
                  </div>

                  <div className="text-right sm:text-left space-y-1">
                    <div className="text-xl font-extrabold font-mono tabular-nums text-white">
                      {order.total.toLocaleString('en-US')} ج.م
                    </div>
                    <div className="inline-flex items-center gap-1 text-xs text-slate-400">
                      <Clock className="h-3 w-3" />
                      <span>{formatDateTime(order.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm">
                  <div className="space-y-1.5 rounded-xl border border-slate-800/80 bg-[#0A0E1A]/70 p-3">
                    <div className="text-slate-400 font-semibold">بيانات الدفع</div>
                    <div className="text-white">
                      الوسيلة:{' '}
                      <strong>
                        {PAYMENT_CONFIG[order.method]?.label || order.method}
                      </strong>
                    </div>
                    <div className="text-slate-300">
                      الحساب المستلم:{' '}
                      <span dir="ltr" className="font-mono text-white">
                        {order.methodAccount}
                      </span>
                    </div>
                    <div className="text-cyan-300">
                      مرجع التحويل:{' '}
                      <span dir="ltr" className="font-mono font-bold">
                        {order.transferReference}
                      </span>
                    </div>
                    <div className="text-slate-300">
                      الكمية: <span className="font-mono">{order.qty}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5 rounded-xl border border-slate-800/80 bg-[#0A0E1A]/70 p-3">
                    <div className="text-slate-400 font-semibold">بيانات العميل</div>
                    <div className="flex items-center justify-between gap-2">
                      <span dir="ltr" className="font-mono text-white">
                        {order.whatsapp}
                      </span>
                      <a
                        href={`https://wa.me/${waClean}?text=${encodeURIComponent(
                          `مرحباً، بخصوص طلبك رقم ${order.ref} في Soft Empire`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-1 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>واتساب مباشر</span>
                      </a>
                    </div>
                    {order.fields.length > 0 && (
                      <div className="pt-1 space-y-1 border-t border-slate-800">
                        {order.fields.map((f) => (
                          <div key={`${f.label}-${f.value}`} className="text-xs text-slate-300">
                            <span className="text-slate-400">{f.label}:</span>{' '}
                            <span dir="ltr" className="font-mono text-white">
                              {f.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 rounded-xl border border-slate-800/80 bg-[#0A0E1A]/70 p-3">
                    <div className="text-slate-400 font-semibold">سجل الحالة</div>
                    <div className="space-y-1 max-h-28 overflow-y-auto text-xs">
                      {order.statusHistory.map((h, i) => (
                        <div key={`${h.at}-${i}`} className="text-slate-300">
                          <span className="font-bold text-cyan-300">
                            {GUEST_ORDER_STATUS_LABELS[h.status] || h.status}
                          </span>
                          {h.note ? ` — ${h.note}` : ''}{' '}
                          <span className="text-slate-500">({formatDateTime(h.at)})</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Admin / Staff Actions */}
                {canEditOrders ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleStatusUpdate(order.ref, 'paid_confirmed')}
                        className="cursor-pointer inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3.5 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>تأكيد الدفع</span>
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleStatusUpdate(order.ref, 'contacted')}
                        className="cursor-pointer inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-3.5 py-1.5 text-xs font-bold text-indigo-200 hover:bg-indigo-500/25 disabled:opacity-50"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>تم التواصل</span>
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleStatusUpdate(order.ref, 'delivered')}
                        className="cursor-pointer inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>تم التسليم</span>
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setRejectingRef(isRejecting ? null : order.ref);
                          setRejectReason(order.notes || '');
                        }}
                        className="cursor-pointer inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>رفض بسبب</span>
                      </button>
                    </div>

                    {isRejecting && (
                      <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-800/80">
                        <input
                          type="text"
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder="اكتب سبب الرفض (مطلوب)..."
                          className="min-h-[40px] flex-1 rounded-xl border border-rose-400/30 bg-[#0A0E1A] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={busy || !rejectReason.trim()}
                          onClick={() =>
                            void handleStatusUpdate(order.ref, 'rejected', rejectReason)
                          }
                          className="cursor-pointer min-h-[40px] rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50"
                        >
                          تأكيد الرفض
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="rounded-xl border border-slate-800 bg-slate-900/50 px-3 py-2 text-xs text-slate-400">
                    وضع عرض فقط (صلاحية التعديل غير مفعلة لهذا الحساب).
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
