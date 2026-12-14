import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BatteryCharging,
  Cpu,
  Layers,
  Maximize2,
  Monitor,
  Zap,
  ZoomIn,
} from 'lucide-react';
import { CircuitBackdrop } from '../components/MotionPrimitives';
import {
  Badge,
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
  CircuitSectionCard,
  CircuitSectionsResponse,
  ComponentKind,
} from '../types/boardview';

const CIRCUIT_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Zap,
  BatteryCharging,
  Cpu,
  Monitor,
};

function getPreviewComponentColors(kind: ComponentKind, isKey?: boolean) {
  switch (kind) {
    case 'bga':
    case 'ic':
      return {
        fill: '#131C31',
        stroke: isKey ? '#22D3EE' : '#3B82F6',
      };
    case 'inductor':
      return {
        fill: '#263248',
        stroke: '#94A3B8',
      };
    case 'connector':
      return {
        fill: '#0D172A',
        stroke: '#38BDF8',
      };
    case 'diode':
      return {
        fill: '#1E293B',
        stroke: '#F472B6',
      };
    case 'capacitor':
      return {
        fill: '#784E22',
        stroke: '#F59E0B',
      };
    case 'testpoint':
      return {
        fill: '#CA8A04',
        stroke: '#FDE047',
      };
    default:
      return {
        fill: '#1E293B',
        stroke: '#64748B',
      };
  }
}

function SectionRegionThumbnail({
  section,
}: {
  section: CircuitSectionCard;
}) {
  const { bbox, previewComponents, previewTraces } = section;
  const pad = 22;
  const vx = bbox.x - pad;
  const vy = bbox.y - pad;
  const vw = bbox.w + pad * 2;
  const vh = bbox.h + pad * 2;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[#0B1F1C]">
      <svg
        viewBox={`${vx} ${vy} ${vw} ${vh}`}
        className="h-44 w-full select-none sm:h-48"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        {/* Subtle PCB Substrate */}
        <rect
          x={vx}
          y={vy}
          width={vw}
          height={vh}
          fill="#07100E"
        />
        {/* Section Bounding Frame */}
        <rect
          x={bbox.x}
          y={bbox.y}
          width={bbox.w}
          height={bbox.h}
          rx={10}
          fill="#0B1F1C"
          stroke="rgba(45, 212, 191, 0.35)"
          strokeWidth={1.5}
          strokeDasharray="6 4"
        />

        {/* Derived Orthogonal Copper Traces */}
        {previewTraces.map((poly, idx) => {
          const ptsStr = poly.map((p) => `${p.x},${p.y}`).join(' ');
          return (
            <polyline
              key={idx}
              points={ptsStr}
              fill="none"
              stroke="rgba(245, 196, 81, 0.55)"
              strokeWidth={1.8}
              strokeLinecap="square"
              strokeLinejoin="miter"
            />
          );
        })}

        {/* Section Components */}
        {previewComponents.map((comp) => {
          const colors = getPreviewComponentColors(comp.kind, comp.isKey);
          if (comp.kind === 'testpoint') {
            return (
              <g key={comp.designator}>
                <circle
                  cx={comp.x + comp.w / 2}
                  cy={comp.y + comp.h / 2}
                  r={Math.max(5, comp.w / 2)}
                  fill={colors.fill}
                  stroke={colors.stroke}
                  strokeWidth={1.4}
                />
                {comp.isKey && (
                  <text
                    x={comp.x + comp.w / 2}
                    y={comp.y - 4}
                    textAnchor="middle"
                    fill="#FDE047"
                    fontSize={9}
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="700"
                  >
                    {comp.designator}
                  </text>
                )}
              </g>
            );
          }

          return (
            <g key={comp.designator}>
              <rect
                x={comp.x}
                y={comp.y}
                width={comp.w}
                height={comp.h}
                rx={2}
                fill={colors.fill}
                stroke={colors.stroke}
                strokeWidth={comp.isKey ? 1.8 : 1}
              />
              {(comp.isKey || comp.w >= 40) && (
                <text
                  x={comp.x + comp.w / 2}
                  y={
                    comp.kind === 'ic' || comp.kind === 'bga'
                      ? comp.y + comp.h / 2 + 4
                      : comp.y - 4
                  }
                  textAnchor="middle"
                  fill="#F8FAFC"
                  fontSize={comp.kind === 'ic' || comp.kind === 'bga' ? 12 : 9.5}
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="700"
                >
                  {comp.designator}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div
        dir="ltr"
        className="pointer-events-none absolute bottom-2 left-2 rounded-lg border border-white/15 bg-[#07100E]/90 px-2 py-0.5 font-mono text-[10px] text-[#2DD4BF]"
      >
        Region {bbox.w}×{bbox.h}
      </div>
    </div>
  );
}

export function BoardviewsCircuitSectionsPage({
  boardId,
  circuitSlug,
  onNavigate,
}: {
  boardId: string;
  circuitSlug: string;
  onNavigate: (path: string) => void;
}) {
  const { firebaseUser, getToken } = useAuth();
  const [data, setData] = useState<CircuitSectionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const token = firebaseUser ? await getToken().catch(() => null) : null;
        const res = await apiRequest<CircuitSectionsResponse>(
          `/api/boardviews/devices/${encodeURIComponent(
            boardId
          )}/circuits/${encodeURIComponent(circuitSlug)}`,
          { token }
        );
        if (!active) return;
        setData(res);
        applySeoMetadata({
          title: `${res.circuit.nameAr} · ${res.model.displayName} | Soft Empire (إمبراطورية السوفت)`,
          description: `الأقسام الفرعية لدائرة ${res.circuit.nameAr} لهاتف ${res.model.displayName}: معاينة المنطقة على البوردة وقائمة الآيسيهات والملفات والكونكتورات.`,
          path: `/boardviews/device/${boardId}/circuit/${circuitSlug}`,
        });
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'تعذر تحميل أقسام الدائرة'
        );
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [boardId, circuitSlug, firebaseUser, getToken]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-6 w-80 rounded-lg bg-[var(--surface-muted)]" />
        <SkeletonCard className="h-32" />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <SkeletonCard className="h-80" />
          <SkeletonCard className="h-80" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <EmptyState
          title="تعذر تحميل أقسام هذه الدائرة"
          description={error || 'الدائرة المطلوبة غير متوفرة حالياً.'}
          actionLabel="العودة لدوائر الجهاز"
          onAction={() => onNavigate(`/boardviews/device/${boardId}`)}
        />
      </div>
    );
  }

  const { brand, model, board, circuit, sections } = data;
  const IconComp = CIRCUIT_ICON_MAP[circuit.icon] || Layers;

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      {/* Breadcrumb + Circuit Header */}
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
                { label: 'الدوائر', href: `/boardviews/device/${board.id}` },
                { label: circuit.nameAr },
              ]}
              onNavigate={onNavigate}
            />

            <button
              type="button"
              onClick={() => onNavigate(`/boardviews/device/${board.id}`)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--ink)] transition hover:border-[var(--brand)] hover:text-[var(--link-and-active)] sm:self-auto"
            >
              <ArrowRight className="h-4 w-4 text-[var(--link-and-active)]" />
              <span>رجوع إلى الدوائر</span>
            </button>
          </div>

          <BoardviewFadeUp>
            <GlassCard padding="lg">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--link-and-active)]">
                    <IconComp className="h-7 w-7" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="cyan" label={circuit.nameEn} />
                      <span className="font-mono text-xs text-[var(--text-muted)]" dir="ltr">
                        {model.displayName} · {board.boardVersion}
                      </span>
                    </div>
                    <h1 className="text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">
                      دائرة {circuit.nameAr}
                    </h1>
                    <p className="text-sm text-[var(--text-muted)]">
                      اختر القسم الفرعي لفتح العارض مقربًا ومتركزًا مباشرة على منطقة العطل ومكوناتها الأساسية.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate(`/boardviews/viewer/${board.id}`)}
                  className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-5 py-2.5 text-xs font-extrabold text-[var(--ink)] transition hover:border-[var(--brand)] sm:text-sm"
                >
                  <Maximize2 className="h-4 w-4 text-[var(--link-and-active)]" />
                  <span>عرض الجهاز بالكامل</span>
                </button>
              </div>
            </GlassCard>
          </BoardviewFadeUp>
        </div>
      </section>

      {/* Sections Grid */}
      <main className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="المستوى الثالث · الأقسام الفرعية للدائرة"
          title={`أقسام ${circuit.nameAr} (${sections.length})`}
          subtitle="كل بطاقة تعرض موضع المنطقة الفعلي على البوردة وقائمة المكونات الرئيسية الجاهزة للتتبع."
        />

        {sections.length === 0 ? (
          <EmptyState
            title="لم يتم إضافة أقسام لهذه الدائرة بعد"
            description="يمكنك عرض اللوحة بالكامل أو اختيار دائرة أخرى متاحة."
            actionLabel="عرض الجهاز بالكامل"
            onAction={() => onNavigate(`/boardviews/viewer/${board.id}`)}
          />
        ) : (
          <BoardviewStaggerGrid className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {sections.map((sec) => (
              <BoardviewStaggerItem key={sec.slug}>
                <GlassCard
                  hoverable
                  padding="md"
                  className="flex h-full flex-col justify-between gap-5"
                >
                  <div className="space-y-4">
                    {/* Mini Region Preview SVG */}
                    <SectionRegionThumbnail section={sec} />

                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <h2 className="text-lg font-extrabold text-[var(--ink)]">
                          {sec.nameAr}
                        </h2>
                        <p className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
                          {sec.description}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-[var(--link-and-active)]">
                        {sec.componentCount} عنصر
                      </span>
                    </div>

                    {/* Key Components List */}
                    {sec.keyComponents.length > 0 && (
                      <div className="space-y-2 border-t border-[var(--divider)] pt-3">
                        <p className="text-xs font-bold text-[var(--text-muted)]">
                          المكونات الرئيسية في هذا القسم:
                        </p>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {sec.keyComponents.map((kc) => (
                            <button
                              key={kc.id}
                              type="button"
                              onClick={() =>
                                onNavigate(
                                  `/boardviews/viewer/${board.id}?section=${encodeURIComponent(
                                    sec.slug
                                  )}&comp=${encodeURIComponent(kc.designator)}`
                                )
                              }
                              className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-left transition hover:border-[var(--brand)] hover:bg-[var(--surface-muted)]"
                              dir="ltr"
                            >
                              <div className="min-w-0">
                                <div className="font-mono text-xs font-extrabold text-[var(--ink)]">
                                  {kc.designator}
                                </div>
                                <div className="truncate text-[11px] text-[var(--text-muted)]">
                                  {kc.value}
                                </div>
                              </div>
                              <ZoomIn className="h-3.5 w-3.5 shrink-0 text-[var(--link-and-active)]" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Primary Action CTA */}
                  <div className="border-t border-[var(--divider)] pt-4">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(
                          `/boardviews/viewer/${board.id}?section=${encodeURIComponent(
                            sec.slug
                          )}`
                        )
                      }
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-3 text-sm font-extrabold text-[var(--on-dark)] dark:text-[#07100E] transition hover:bg-[var(--brand-hover)]"
                    >
                      <span>فتح القسم في العارض (تركيز تلقائي)</span>
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                  </div>
                </GlassCard>
              </BoardviewStaggerItem>
            ))}
          </BoardviewStaggerGrid>
        )}
      </main>
    </div>
  );
}
