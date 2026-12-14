import { useEffect, useState } from 'react';
import { ArrowRight, Cpu, Layers } from 'lucide-react';
import { CircuitBackdrop } from '../MotionPrimitives';
import {
  Badge,
  BoardviewFadeUp,
  Breadcrumb,
  BreadcrumbItem,
  EmptyState,
  GlassCard,
  SectionHeader,
  SkeletonCard,
} from './index';
import { resolveApiUrl } from '../../lib/api';
import type { BoardviewBrand, PhoneBoard, PhoneModel } from '../../types';

export type BoardviewsRouteMode =
  | { kind: 'brands' }
  | { kind: 'brand'; brandSlug: string }
  | { kind: 'model'; brandSlug: string; modelSlug: string }
  | { kind: 'viewer'; boardId: string };

interface FoundationState {
  loading: boolean;
  error: string | null;
  brandsCount: number;
  modelsCount: number;
  boardsCount: number;
  activeBrand?: BoardviewBrand | null;
  activeModel?: PhoneModel | null;
  activeBoard?: PhoneBoard | null;
}

export function BoardviewsRouteShell({
  route,
  onNavigate,
}: {
  route: BoardviewsRouteMode;
  onNavigate: (path: string) => void;
}) {
  const [state, setState] = useState<FoundationState>({
    loading: true,
    error: null,
    brandsCount: 0,
    modelsCount: 0,
    boardsCount: 0,
  });

  useEffect(() => {
    let cancelled = false;
    setState((prev) => ({ ...prev, loading: true, error: null }));

    async function loadFoundationCheck() {
      try {
        if (route.kind === 'brands') {
          const res = await fetch(resolveApiUrl('/api/boardviews/brands'));
          if (!res.ok) throw new Error('تعذر الاتصال بقاعدة بيانات المخططات');
          const data = (await res.json()) as BoardviewBrand[];
          if (cancelled) return;
          setState({
            loading: false,
            error: null,
            brandsCount: data.length,
            modelsCount: data.reduce((s, b) => s + (b.modelsCount ?? 0), 0),
            boardsCount: data.reduce((s, b) => s + (b.boardsCount ?? 0), 0),
          });
          return;
        }

        if (route.kind === 'brand') {
          const res = await fetch(
            resolveApiUrl(
              `/api/boardviews/brands/${encodeURIComponent(route.brandSlug)}/models`
            )
          );
          if (!res.ok) throw new Error('الماركة المطلوبة غير متوفرة');
          const data = (await res.json()) as {
            brand: BoardviewBrand;
            models: PhoneModel[];
          };
          if (cancelled) return;
          setState({
            loading: false,
            error: null,
            brandsCount: 1,
            modelsCount: data.models.length,
            boardsCount: data.models.reduce((s, m) => s + m.boardsCount, 0),
            activeBrand: data.brand,
          });
          return;
        }

        if (route.kind === 'model') {
          const res = await fetch(
            resolveApiUrl(
              `/api/boardviews/brands/${encodeURIComponent(
                route.brandSlug
              )}/${encodeURIComponent(route.modelSlug)}`
            )
          );
          if (!res.ok) throw new Error('الموديل المطلوب غير متوفر');
          const data = (await res.json()) as {
            brand: BoardviewBrand;
            model: PhoneModel;
            boards: PhoneBoard[];
          };
          if (cancelled) return;
          setState({
            loading: false,
            error: null,
            brandsCount: 1,
            modelsCount: 1,
            boardsCount: data.boards.length,
            activeBrand: data.brand,
            activeModel: data.model,
          });
          return;
        }

        const res = await fetch(
          resolveApiUrl(`/api/boardviews/boards/${encodeURIComponent(route.boardId)}`)
        );
        if (!res.ok) throw new Error('المخطط المطلوب غير متوفر');
        const data = (await res.json()) as {
          board: PhoneBoard;
          model: PhoneModel;
          brand: BoardviewBrand | null;
        };
        if (cancelled) return;
        setState({
          loading: false,
          error: null,
          brandsCount: data.brand ? 1 : 0,
          modelsCount: 1,
          boardsCount: 1,
          activeBrand: data.brand,
          activeModel: data.model,
          activeBoard: data.board,
        });
      } catch (err: unknown) {
        if (cancelled) return;
        setState((prev) => ({
          ...prev,
          loading: false,
          error: err instanceof Error ? err.message : 'حدث خطأ غير متوقع',
        }));
      }
    }

    loadFoundationCheck();
    return () => {
      cancelled = true;
    };
  }, [route]);

  const breadcrumbItems: BreadcrumbItem[] = [
    { label: 'الرئيسية', href: '/' },
    { label: 'مخططات الهواتف', href: '/boardviews' },
  ];

  if (route.kind === 'brand') {
    breadcrumbItems.push({
      label: state.activeBrand?.nameAr || route.brandSlug,
    });
  } else if (route.kind === 'model') {
    breadcrumbItems.push(
      {
        label: state.activeBrand?.nameAr || route.brandSlug,
        href: `/boardviews/${route.brandSlug}`,
      },
      {
        label: state.activeModel?.name || route.modelSlug,
      }
    );
  } else if (route.kind === 'viewer') {
    if (state.activeBrand) {
      breadcrumbItems.push({
        label: state.activeBrand.nameAr,
        href: `/boardviews/${state.activeBrand.slug}`,
      });
    }
    if (state.activeBrand && state.activeModel) {
      breadcrumbItems.push({
        label: state.activeModel.name,
        href: `/boardviews/${state.activeBrand.slug}/${state.activeModel.slug}`,
      });
    }
    breadcrumbItems.push({
      label: state.activeBoard?.boardVersion || `اللوحة #${route.boardId}`,
    });
  }

  const routeTitle =
    route.kind === 'brands'
      ? 'مخططات الهواتف (Boardviews)'
      : route.kind === 'brand'
      ? `مخططات ${state.activeBrand?.nameAr ?? route.brandSlug}`
      : route.kind === 'model'
      ? state.activeModel?.name ?? route.modelSlug
      : `عارض المخطط · ${state.activeBoard?.boardVersion ?? route.boardId}`;

  return (
    <section className="relative min-h-[70vh] overflow-hidden bg-[var(--bg)] py-12 sm:py-16">
      <CircuitBackdrop />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <BoardviewFadeUp className="space-y-6">
          <Breadcrumb items={breadcrumbItems} onNavigate={onNavigate} />

          <SectionHeader
            eyebrow="البنية التحتية لقسم المخططات"
            icon={<Cpu className="h-4 w-4 text-[var(--link-and-active)]" />}
            title={routeTitle}
            subtitle="تم تجهيز قاعدة البيانات، المسارات، ونظام التصميم لقسم مخططات الهواتف بنجاح."
            action={
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--ink)] transition hover:border-[var(--brand)] hover:text-[var(--link-and-active)]"
              >
                <ArrowRight className="h-4 w-4" />
                <span>العودة للرئيسية</span>
              </button>
            }
          />

          {state.loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : state.error ? (
            <EmptyState
              title="تعذر الوصول للمسار المطلوب"
              description={state.error}
              actionLabel="العودة لقسم المخططات"
              onAction={() => onNavigate('/boardviews')}
            />
          ) : (
            <GlassCard hoverable padding="lg">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--link-and-active)]">
                    <Layers className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[var(--ink)]">
                      المسار جاهز ومتصل بقاعدة البيانات
                    </h2>
                    <p className="text-sm text-[var(--text-muted)]">
                      متوافق مع التوجيه، نظام التصميم، وتفضيلات تقليل الحركة.
                    </p>
                  </div>
                </div>
                <Badge tone="cyan" label="البنية الأساسية جاهزة" />
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[var(--divider)] pt-6 sm:grid-cols-3">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                  <p className="text-xs text-[var(--text-muted)]">الماركات المسجلة</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[var(--ink)] tabular-nums">
                    {state.brandsCount}
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                  <p className="text-xs text-[var(--text-muted)]">الموديلات المتاحة</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[var(--link-and-active)] tabular-nums">
                    {state.modelsCount}
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                  <p className="text-xs text-[var(--text-muted)]">ملفات البورد</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[var(--brand)] tabular-nums">
                    {state.boardsCount}
                  </p>
                </div>
              </div>
            </GlassCard>
          )}
        </BoardviewFadeUp>
      </div>
    </section>
  );
}
