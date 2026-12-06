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
        <div className="h-6 w-72 rounded-lg bg-white/[0.06]" />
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
    <div className="min-h-screen bg-[#0A0E1A]">
      {/* Top Breadcrumb + Device Summary Hero */}
      <section className="relative overflow-hidden border-b border-white/[0.06] py-8 sm:py-10">
        <CircuitBackdrop />
        <div
          className="pointer-events-none absolute -top-24 right-1/4 h-72 w-72 rounded-full opacity-20 blur-[120px]"
          style={{ backgroundColor: brand.accentColor || '#2F6BFF' }}
          aria-hidden="true"
        />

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
              className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-bold text-slate-200 transition hover:border-[#2F6BFF]/50 hover:text-white sm:self-auto"
            >
              <ArrowRight className="h-4 w-4 text-[#22D3EE]" />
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
                      className="rounded-lg border border-white/[0.08] bg-[#0B1120] px-2.5 py-1 font-mono text-xs font-bold text-[#22D3EE]"
                    >
                      {board.boardVersion}
                    </span>
                  </div>

                  <div>
                    <h1
                      className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl"
                      dir="ltr"
                    >
                      {model.displayName}{' '}
                      <span className="text-lg font-mono text-slate-400">
                        ({model.modelNumber})
                      </span>
                    </h1>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                      اختر الدائرة الوظيفية للانتقال مباشرة إلى أقسامها والمكونات المرتبطة بها على اللوحة، أو افتح البوردة بالكامل.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-6 pt-1 text-xs text-slate-400">
                    <div>
                      المعالج:{' '}
                      <span className="font-mono font-bold text-slate-200" dir="ltr">
                        {model.chipset}
                      </span>
                    </div>
                    <div>
                      الدوائر الجاهزة:{' '}
                      <span className="font-mono font-bold tabular-nums text-[#22D3EE]">
                        {activeCircuitsCount} / {circuits.length}
                      </span>
                    </div>
                    <div>
                      إجمالي العناصر الموثّقة:{' '}
                      <span className="font-mono font-bold tabular-nums text-white">
                        {totalComponentsCount}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col lg:items-end">
                  <button
                    type="button"
                    onClick={() => onNavigate(`/boardviews/viewer/${board.id}`)}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-2xl bg-[#2F6BFF] px-6 py-3 text-sm font-extrabold text-white shadow-[0_12px_32px_-8px_rgba(47,107,255,0.8)] transition hover:bg-[#2558DB]"
                  >
                    <Maximize2 className="h-4 w-4" />
                    <span>عرض الجهاز بالكامل</span>
                  </button>
                  <p className="text-center text-[11px] text-slate-400 lg:text-left">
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
                  className={`group block h-full w-full text-right focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] rounded-[20px] ${
                    isAvailable ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'
                  }`}
                >
                  <GlassCard
                    hoverable={isAvailable}
                    padding="md"
                    className={`flex h-full flex-col justify-between gap-4 transition ${
                      isAvailable
                        ? 'border-white/[0.1] hover:border-[#22D3EE]/50'
                        : 'border-white/[0.05] bg-[#0B1020]/50'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div
                          className={`flex h-12 w-12 items-center justify-center rounded-2xl border transition ${
                            isAvailable
                              ? 'border-[#22D3EE]/35 bg-[#2F6BFF]/15 text-[#22D3EE] group-hover:bg-[#2F6BFF]/25 group-hover:text-white'
                              : 'border-white/[0.08] bg-white/[0.03] text-slate-500'
                          }`}
                        >
                          <IconComp className="h-6 w-6" />
                        </div>

                        {isAvailable ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                            متاح · {circuit.sectionsCount} أقسام
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-400">
                            قريبًا
                          </span>
                        )}
                      </div>

                      <div>
                        <h2 className="text-lg font-extrabold text-white">
                          {circuit.nameAr}
                        </h2>
                        <p
                          className="mt-0.5 font-mono text-xs text-slate-400"
                          dir="ltr"
                        >
                          {circuit.nameEn}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-white/[0.06] pt-3 text-xs">
                      <span className="text-slate-400">
                        المكونات المربوطة:{' '}
                        <strong
                          className={`font-mono tabular-nums ${
                            isAvailable ? 'text-white' : 'text-slate-500'
                          }`}
                        >
                          {circuit.componentsCount}
                        </strong>
                      </span>

                      {isAvailable ? (
                        <span className="inline-flex items-center gap-1 font-bold text-[#22D3EE] transition group-hover:-translate-x-0.5">
                          <span>استعراض الأقسام</span>
                          <ArrowLeft className="h-3.5 w-3.5" />
                        </span>
                      ) : (
                        <span className="text-slate-500">قيد التوثيق</span>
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
