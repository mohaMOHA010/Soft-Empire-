import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BatteryCharging,
  Camera,
  Compass,
  Cpu,
  Fingerprint,
  Layers,
  Maximize2,
  Monitor,
  Signal,
  Usb,
  Vibrate,
  Volume2,
  Wifi,
  Zap,
} from 'lucide-react';
import { CircuitBackdrop } from '../components/MotionPrimitives';
import {
  Badge,
  BoardAccessBadge,
  BoardviewFadeUp,
  BoardviewStaggerGrid,
  BoardviewStaggerItem,
  Breadcrumb,
  EmptyState,
  GlassCard,
  SectionHeader,
  SkeletonCard,
} from '../components/boardviews';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import type {
  BoardCircuitMeta,
  DeviceCircuitsResponse,
} from '../types/boardview';

const CIRCUIT_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Zap,
  BatteryCharging,
  Cpu,
  Monitor,
  Volume2,
  Signal,
  Wifi,
  Camera,
  Compass,
  Fingerprint,
  Usb,
  Vibrate,
};

export function BoardviewsDeviceCircuitsPage({
  boardId,
  onNavigate,
}: {
  boardId: string;
  onNavigate: (path: string) => void;
}) {
  const { firebaseUser, getToken } = useAuth();
  const [data, setData] = useState<DeviceCircuitsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const token = firebaseUser ? await getToken().catch(() => null) : null;
        const res = await apiRequest<DeviceCircuitsResponse>(
          `/api/boardviews/devices/${encodeURIComponent(boardId)}/circuits`,
          { token }
        );
        if (!active) return;
        setData(res);
        applySeoMetadata({
          title: `دوائر البوردة · ${res.model.displayName} | Soft Empire (إمبراطورية السوفت)`,
          description: `تصفح دوائر الصيانة لهاتف ${res.model.displayName} (${res.model.modelNumber}): الشحن، الباور، الشاشة، المعالج والشبكة.`,
          path: `/boardviews/device/${boardId}`,
        });
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'تعذر تحميل دوائر الجهاز'
        );
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [boardId, firebaseUser, getToken]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-6 w-72 rounded-lg bg-[var(--surface-muted)]" />
        <SkeletonCard className="h-36" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonCard key={i} className="h-44" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <EmptyState
          title="تعذر تحميل دوائر الجهاز"
          description={error || 'اللوحة المطلوبة غير متوفرة حالياً.'}
          actionLabel="العودة لمكتبة المخططات"
          onAction={() => onNavigate('/boardviews')}
        />
      </div>
    );
  }

  const { brand, model, board, circuits, totalComponentsCount } = data;
  const activeCircuitsCount = circuits.filter((c) => c.componentsCount > 0).length;

  const handleOpenCircuit = (circuit: BoardCircuitMeta) => {
    if (circuit.componentsCount <= 0) return;
    onNavigate(`/boardviews/device/${board.id}/circuit/${circuit.slug}`);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      {/* Top Breadcrumb + Device Summary Hero */}
      <section className="relative overflow-hidden border-b border-[var(--divider)] py-8 sm:py-10">
        <CircuitBackdrop />

        <div className="relative mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Breadcrumb
              items={[
                { label: 'الرئيسية', href: '/' },
                { label: 'مخططات الهواتف', href: '/boardviews' },
                { label: brand.nameAr, href: `/boardviews/${brand.slug}` },
                {
                  label: model.displayName,
                  href: `/boardviews/${brand.slug}/${model.slug}`,
                },
                { label: 'دوائر البوردة' },
              ]}
              onNavigate={onNavigate}
            />

            <button
              type="button"
              onClick={() => onNavigate(`/boardviews/${brand.slug}/${model.slug}`)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--ink)] transition hover:border-[var(--brand)] hover:text-[var(--link-and-active)] sm:self-auto"
            >
              <ArrowRight className="h-4 w-4 text-[var(--link-and-active)]" />
              <span>رجوع لصفحة الموديل</span>
            </button>
          </div>

          <BoardviewFadeUp>
            <GlassCard padding="lg" className="overflow-hidden">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Badge
                      tone="primary"
                      label={brand.nameAr}
                      icon={<Layers className="h-3.5 w-3.5" />}
                    />
                    <BoardAccessBadge level={board.accessLevel} />
                    <span
                      dir="ltr"
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--link-and-active)]"
                    >
                      {board.boardVersion}
                    </span>
                  </div>

                  <div>
                    <h1
                      className="text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl"
                      dir="ltr"
                    >
                      {model.displayName}{' '}
                      <span className="text-lg font-mono text-[var(--text-muted)]">
                        ({model.modelNumber})
                      </span>
                    </h1>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
                      اختر الدائرة الوظيفية للانتقال مباشرة إلى أقسامها والمكونات المرتبطة بها على اللوحة، أو افتح البوردة بالكامل.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-6 pt-1 text-xs text-[var(--text-muted)]">
                    <div>
                      المعالج:{' '}
                      <span className="font-mono font-bold text-[var(--ink)]" dir="ltr">
                        {model.chipset}
                      </span>
                    </div>
                    <div>
                      الدوائر الجاهزة:{' '}
                      <span className="font-mono font-bold tabular-nums text-[var(--link-and-active)]">
                        {activeCircuitsCount} / {circuits.length}
                      </span>
                    </div>
                    <div>
                      إجمالي العناصر الموثّقة:{' '}
                      <span className="font-mono font-bold tabular-nums text-[var(--ink)]">
                        {totalComponentsCount}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col lg:items-end">
                  <button
                    type="button"
                    onClick={() => onNavigate(`/boardviews/viewer/${board.id}`)}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-2xl bg-[var(--brand)] px-6 py-3 text-sm font-extrabold text-[var(--on-dark)] dark:text-[#07100E] transition hover:bg-[var(--brand-hover)]"
                  >
                    <Maximize2 className="h-4 w-4" />
                    <span>عرض الجهاز بالكامل</span>
                  </button>
                  <p className="text-center text-[11px] text-[var(--text-muted)] lg:text-left">
                    فتح اللوحة الكاملة في العارض التفاعلي بدون تصفية لقسم محدد
                  </p>
                </div>
              </div>
            </GlassCard>
          </BoardviewFadeUp>
        </div>
      </section>

      {/* 12 Functional Circuit Categories Grid */}
      <main className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="المستوى الثاني · تصنيف الأعطال والوظائف"
          title="دوائر الهاتف الوظيفية (12 دائرة)"
          subtitle="اختر الدائرة المطلوب فحصها لعرض أقسامها الفرعية (الأيسيهات، الملفات، الكونكتورات) والانتقال إليها في العارض."
        />

        <BoardviewStaggerGrid className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {circuits.map((circuit) => {
            const IconComp = CIRCUIT_ICON_MAP[circuit.icon] || Cpu;
            const isAvailable = circuit.componentsCount > 0;

            return (
              <BoardviewStaggerItem key={circuit.slug}>
                <button
                  type="button"
                  disabled={!isAvailable}
                  onClick={() => handleOpenCircuit(circuit)}
                  className={`group block h-full w-full text-right focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] rounded-[20px] ${
                    isAvailable ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'
                  }`}
                >
                  <GlassCard
                    hoverable={isAvailable}
                    padding="md"
                    className={`flex h-full flex-col justify-between gap-4 transition ${
                      isAvailable
                        ? 'border-[var(--border)] hover:border-[var(--brand)]'
                        : 'border-[var(--divider)] opacity-80'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div
                          className={`flex h-12 w-12 items-center justify-center rounded-2xl border transition ${
                            isAvailable
                              ? 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--link-and-active)] group-hover:bg-[var(--brand)] group-hover:text-[var(--on-dark)] dark:group-hover:text-[#07100E]'
                              : 'border-[var(--divider)] bg-[var(--bg)] text-[var(--text-faint)]'
                          }`}
                        >
                          <IconComp className="h-6 w-6" />
                        </div>

                        {isAvailable ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--success)]">
                            متاح · {circuit.sectionsCount} أقسام
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                            قريبًا
                          </span>
                        )}
                      </div>

                      <div>
                        <h2 className="text-lg font-extrabold text-[var(--ink)]">
                          {circuit.nameAr}
                        </h2>
                        <p
                          className="mt-0.5 font-mono text-xs text-[var(--text-muted)]"
                          dir="ltr"
                        >
                          {circuit.nameEn}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-[var(--divider)] pt-3 text-xs">
                      <span className="text-[var(--text-muted)]">
                        المكونات المربوطة:{' '}
                        <strong
                          className={`font-mono tabular-nums ${
                            isAvailable ? 'text-[var(--ink)]' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {circuit.componentsCount}
                        </strong>
                      </span>

                      {isAvailable ? (
                        <span className="inline-flex items-center gap-1 font-bold text-[var(--link-and-active)] transition group-hover:-translate-x-0.5">
                          <span>استعراض الأقسام</span>
                          <ArrowLeft className="h-3.5 w-3.5" />
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">قيد التوثيق</span>
                      )}
                    </div>
                  </GlassCard>
                </button>
              </BoardviewStaggerItem>
            );
          })}
        </BoardviewStaggerGrid>
      </main>
    </div>
  );
}
