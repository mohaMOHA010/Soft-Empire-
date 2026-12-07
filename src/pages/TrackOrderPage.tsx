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
    return 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200';
  }
  if (status === 'rejected' || status === 'expired') {
    return 'border-rose-400/40 bg-rose-500/15 text-rose-200';
  }
  return 'border-amber-400/40 bg-amber-500/15 text-amber-200';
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
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            تتبع الطلب
          </h1>
          <p className="text-sm text-slate-300">
            أدخل رقم الطلب ورقم الواتساب المسجل لمتابعة الحالة الحالية
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('/services')}
          className="cursor-pointer inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#1e293b] bg-[#0D1324] px-3.5 py-2 text-xs font-bold text-slate-300 hover:border-slate-500 hover:text-white transition-colors"
        >
          <ArrowRight className="h-4 w-4" />
          <span>الخدمات</span>
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="glass-card rounded-3xl border border-sky-400/20 p-5 sm:p-7 space-y-5"
      >
        <div className="space-y-1.5">
          <label
            htmlFor="track-ref-input"
            className="block text-xs font-bold text-slate-200"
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
            className="min-h-[46px] w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/90 px-4 py-3 text-sm font-mono uppercase text-white placeholder:text-slate-600 focus:border-[#2F6BFF] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="track-wa-input"
            className="block text-xs font-bold text-slate-200"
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
            className="min-h-[46px] w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/90 px-4 py-3 text-sm font-mono text-white placeholder:text-slate-600 focus:border-[#2F6BFF] focus:outline-none"
          />
        </div>

        {error && (
          <div className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-200 text-center">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="cursor-pointer flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2F6BFF] px-6 py-3 text-sm font-bold text-white shadow-[0_0_24px_-4px_rgba(47,107,255,0.75)] hover:bg-[#2459DF] disabled:opacity-50 transition-colors"
        >
          <Search className="h-4 w-4" />
          <span>{loading ? 'جاري البحث...' : 'عرض حالة الطلب'}</span>
        </button>
      </form>

      {result && (
        <div className="glass-card rounded-3xl border border-cyan-400/25 p-5 sm:p-7 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <ShieldCheck className="h-5 w-5 text-cyan-300" />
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
              <span className="text-slate-400 shrink-0">الحالة:</span>
              <span className="font-bold text-white">{result.statusLabel}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400 shrink-0">الخدمة:</span>
              <span className="font-bold text-white text-left" dir="auto">
                {result.serviceTitle}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400 shrink-0">المبلغ:</span>
              <span className="font-extrabold font-mono tabular-nums text-cyan-300">
                {result.total.toLocaleString('en-US')} ج.م
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400 shrink-0">تاريخ الطلب:</span>
              <span className="text-slate-200">{formatArabicDateTime(result.createdAt)}</span>
            </div>
          </div>

          <div className="border-t border-slate-800/80 pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-cyan-400" />
              <span>{WORKING_HOURS_AR}</span>
            </span>

            <a
              href={`https://wa.me/${SUPPORT_WHATSAPP_E164}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-bold text-emerald-300 hover:text-emerald-200"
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
