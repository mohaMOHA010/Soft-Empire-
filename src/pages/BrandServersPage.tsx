import { useEffect, useState } from 'react';
import { ArrowRight, Clock, MessageCircle, Server } from 'lucide-react';
import { FadeSlideUp, StaggerGrid, StaggerItem } from '../components/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { requireAuth } from '../lib/accessGate';
import { apiRequest } from '../lib/api';
import { Brand } from '../types';

export function BrandServersPage({
  slug,
  onNavigate,
}: {
  slug: string;
  onNavigate: (path: string) => void;
}) {
  const { user, loading: authLoading } = useAuth();
  const [brand, setBrand] = useState<Brand | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!requireAuth('servicePages', Boolean(user), onNavigate)) return;
    let active = true;
    setLoading(true);
    apiRequest<Brand>(`/api/brands/${encodeURIComponent(slug)}`)
      .then((data) => {
        if (!active) return;
        setBrand(data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'تعذر تحميل بيانات الماركة');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, onNavigate, slug, user]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="glass-card h-72 rounded-3xl animate-pulse bg-[var(--surface-muted)]" />
      </div>
    );
  }

  if (error || !brand) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-8 text-[var(--danger)]">
          {error || 'الماركة غير موجودة'}
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/servers')}
          className="cursor-pointer rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
        >
          العودة لكتالوج السيرفرات
        </button>
      </div>
    );
  }

  const services = brand.services || [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <button
        type="button"
        onClick={() => onNavigate('/servers')}
        className="cursor-pointer inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--link-and-active)] transition-colors"
      >
        <ArrowRight className="h-4 w-4" />
        <span>العودة إلى جميع الماركات</span>
      </button>

      <FadeSlideUp>
        <div className="glass-card rounded-3xl p-7 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span
                className="h-3.5 w-3.5 rounded-full"
                style={{ backgroundColor: brand.accentColor }}
              />
              <span className="text-sm font-semibold text-[var(--link-and-active)]">
                خدمات سيرفرات {brand.nameAr}
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--ink)]">
              {brand.name} — {brand.nameAr}
            </h1>
            <p className="max-w-2xl text-base leading-7 text-[var(--text-muted)]">
              {brand.tagline}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-6 py-4 text-center shrink-0">
            <Server className="mx-auto h-6 w-6 text-[var(--link-and-active)] mb-1" />
            <div className="text-2xl font-extrabold text-[var(--ink)] font-mono tabular-nums">
              {services.length}
            </div>
            <div className="text-xs text-[var(--text-muted)]">خدمة متاحة حالياً</div>
          </div>
        </div>
      </FadeSlideUp>

      {services.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center text-[var(--text-muted)]">
          لا توجد خدمات مضافة لهذه الماركة حالياً.
        </div>
      ) : (
        <StaggerGrid className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {services.map((srv) => (
            <StaggerItem key={srv.id}>
              <div className="glass-card glass-card-hover flex h-full flex-col justify-between rounded-2xl p-6 space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span className="font-mono text-[var(--link-and-active)]">{srv.serviceType}</span>
                    {srv.isPopular && (
                      <span className="text-[var(--success)] font-semibold">· الأكثر طلباً</span>
                    )}
                  </div>
                  <h2 className="text-lg font-extrabold text-[var(--ink)]" dir="auto">
                    {srv.name}
                  </h2>
                  <p className="text-sm leading-7 text-[var(--text-muted)]">
                    {srv.description}
                  </p>
                </div>

                <div className="space-y-4 border-t border-[var(--divider)] pt-4">
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-[var(--link-and-active)]" />
                      <span>{srv.deliveryTime}</span>
                    </span>
                    <span className="text-lg font-extrabold text-[var(--ink)] tabular-nums">
                      {srv.priceLabel}
                    </span>
                  </div>

                  <a
                    href={`https://wa.me/201001676476?text=${encodeURIComponent(
                      `مرحباً، أرغب في طلب خدمة ${srv.name} لماركة ${brand.name}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>اطلب الخدمة الآن</span>
                  </a>
                </div>
              </div>
            </StaggerItem>
          ))}
        </StaggerGrid>
      )}
    </div>
  );
}
