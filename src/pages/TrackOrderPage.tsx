import React, { useEffect, useState } from 'react';
import { ArrowRight, Clock, MessageCircle, Search, ShieldCheck } from 'lucide-react';
import {
  type GuestOrderStatus,
  SUPPORT_WHATSAPP_E164,
  WORKING_HOURS_AR,
} from '../config/paymentConfig';
import { apiRequest } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';

interface TrackLookupResult {
  status: GuestOrderStatus;
  statusLabel: string;
  serviceTitle: string;
  total: number;
  createdAt: string;
}

function formatArabicDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('ar-EG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function getStatusBadgeClasses(status: GuestOrderStatus): string {
  if (status === 'paid_confirmed' || status === 'contacted' || status === 'delivered') {
    return 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]';
  }
  if (status === 'rejected' || status === 'expired') {
    return 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]';
  }
  return 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]';
}

export function TrackOrderPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [refInput, setRefInput] = useState('');
  const [whatsappInput, setWhatsappInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackLookupResult | null>(null);

  useEffect(() => {
    applySeoMetadata({
      title: 'تتبع الطلب – Soft Empire (إمبراطورية السوفت)',
      description: 'استعلم عن حالة طلبك في Soft Empire برقم الطلب ورقم الواتساب.',
      path: '/track',
    });

    try {
      const lastRef = sessionStorage.getItem('soft_empire_last_order_ref');
      if (lastRef && !refInput) {
        setRefInput(lastRef);
      }
    } catch {
      // Ignore sessionStorage errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setResult(null);

    const cleanedRef = refInput.trim().toUpperCase();
    const cleanedWa = whatsappInput.trim();
    if (!cleanedRef || !cleanedWa) {
      setError('مفيش طلب بالبيانات دي');
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest<TrackLookupResult>('/api/orders/lookup', {
        method: 'POST',
        body: {
          ref: cleanedRef,
          whatsapp: cleanedWa,
        },
      });
      setResult(data);
    } catch {
      setError('مفيش طلب بالبيانات دي');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--ink)]">
            تتبع الطلب
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            أدخل رقم الطلب ورقم الواتساب المسجل لمتابعة الحالة الحالية
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('/services')}
          className="cursor-pointer inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--link-and-active)] transition-colors"
        >
          <ArrowRight className="h-4 w-4" />
          <span>الخدمات</span>
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="glass-card rounded-3xl p-5 sm:p-7 space-y-5"
      >
        <div className="space-y-1.5">
          <label
            htmlFor="track-ref-input"
            className="block text-xs font-bold text-[var(--ink)]"
          >
            رقم الطلب
          </label>
          <input
            id="track-ref-input"
            type="text"
            dir="ltr"
            required
            value={refInput}
            onChange={(e) => setRefInput(e.target.value)}
            placeholder="ORD-XXXXXXXX"
            className="min-h-[46px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm font-mono uppercase text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="track-wa-input"
            className="block text-xs font-bold text-[var(--ink)]"
          >
            رقم الواتساب
          </label>
          <input
            id="track-wa-input"
            type="tel"
            inputMode="tel"
            dir="ltr"
            required
            value={whatsappInput}
            onChange={(e) => setWhatsappInput(e.target.value)}
            placeholder="01012345678"
            className="min-h-[46px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm font-mono text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>

        {error && (
          <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm font-bold text-[var(--danger)] text-center">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="cursor-pointer flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-6 py-3 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:opacity-50 transition-colors"
        >
          <Search className="h-4 w-4" />
          <span>{loading ? 'جاري البحث...' : 'عرض حالة الطلب'}</span>
        </button>
      </form>

      {result && (
        <div className="glass-card rounded-3xl p-5 sm:p-7 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--divider)] pb-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
              <ShieldCheck className="h-5 w-5 text-[var(--link-and-active)]" />
              <span>بيانات الطلب</span>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-bold ${getStatusBadgeClasses(
                result.status
              )}`}
            >
              {result.statusLabel}
            </span>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-[var(--text-muted)] shrink-0">الحالة:</span>
              <span className="font-bold text-[var(--ink)]">{result.statusLabel}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[var(--text-muted)] shrink-0">الخدمة:</span>
              <span className="font-bold text-[var(--ink)] text-left" dir="auto">
                {result.serviceTitle}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[var(--text-muted)] shrink-0">المبلغ:</span>
              <span className="font-extrabold font-mono tabular-nums text-[var(--link-and-active)]">
                {result.total.toLocaleString('en-US')} ج.م
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[var(--text-muted)] shrink-0">تاريخ الطلب:</span>
              <span className="text-[var(--ink)]">{formatArabicDateTime(result.createdAt)}</span>
            </div>
          </div>

          <div className="border-t border-[var(--divider)] pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[var(--link-and-active)]" />
              <span>{WORKING_HOURS_AR}</span>
            </span>

            <a
              href={`https://wa.me/${SUPPORT_WHATSAPP_E164}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-bold text-[var(--link-and-active)] hover:text-[var(--brand-hover)]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>تواصل مع الدعم</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
