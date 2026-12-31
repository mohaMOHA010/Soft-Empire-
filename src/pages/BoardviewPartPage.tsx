import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Loader2, MonitorSmartphone } from 'lucide-react';
import { PartDiagnosticCard } from '../components/boardviews/PartDiagnosticCard';
import { buildLocalBoardDocument, boardIdForModel } from '../lib/localBoardDoc';
import { loadPartFacts, partCardHref, type PartFacts } from '../lib/partFacts';
import type { BoardviewDocument } from '../types/boardview';

/**
 * Standalone diagnostic card route: `/boardviews/part/<brand>/<model>/<designator>`.
 *
 * Used for parts that are not drawn on the board we hold (the guide names 756
 * designators, the payload draws 396), and as a shareable link to one component.
 */
export function BoardviewPartPage({
  brandSlug,
  modelSlug,
  designator,
  onNavigate,
}: {
  brandSlug: string;
  modelSlug: string;
  designator: string;
  onNavigate: (path: string) => void;
}) {
  const [facts, setFacts] = useState<PartFacts | null>(null);
  const [doc, setDoc] = useState<BoardviewDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    loadPartFacts(`${brandSlug}/${modelSlug}`, designator)
      .then((f) => {
        if (!alive) return;
        setFacts(f);
        setDoc(buildLocalBoardDocument(brandSlug, modelSlug));
        if (!f) setError('مفيش بيانات مسجّلة للتصميم ده في الكتالوج.');
      })
      .catch((err: Error) => {
        if (alive) setError(err.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [brandSlug, modelSlug, designator]);

  const modelTitle = useMemo(() => {
    if (brandSlug === 'samsung' && modelSlug === 'galaxy-a12') return 'Samsung Galaxy A12';
    if (brandSlug === 'apple' && modelSlug === 'iphone-11-pro') return 'iPhone 11 Pro';
    return `${brandSlug} ${modelSlug}`;
  }, [brandSlug, modelSlug]);

  const boardId = boardIdForModel(brandSlug, modelSlug);
  const onBoard = Boolean(
    doc?.components.some((c) => c.designator.toUpperCase() === designator.toUpperCase())
  );

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-3 py-5 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigate(`/boardviews/${brandSlug}/${modelSlug}?tab=guide`)}
          className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-[11.5px] font-bold text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          رجوع للدليل
        </button>
        {boardId && onBoard && (
          <button
            type="button"
            onClick={() =>
              onNavigate(`/boardviews/viewer/${brandSlug}/${modelSlug}?comp=${encodeURIComponent(designator)}`)
            }
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--brand)] bg-[var(--brand)] px-3 text-[11.5px] font-bold text-[var(--on-dark)] hover:opacity-90"
          >
            <MonitorSmartphone className="h-3.5 w-3.5" />
            افتحها على اللوحة
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] py-10 text-sm text-[var(--text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          بجمع بيانات القطعة…
        </div>
      ) : error ? (
        <div className="space-y-2 rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4">
          <p className="text-sm font-bold text-[var(--danger)]">{error}</p>
          <p className="text-[11.5px] leading-relaxed text-[var(--text-muted)]">
            التصميم <span className="font-mono" dir="ltr">{designator}</span> مش موجود في بيانات{' '}
            {modelTitle}. جرّب تدوّر عليه في جدول القطع أو في سلسلة عطل بتذكره.
          </p>
        </div>
      ) : (
        <PartDiagnosticCard
          designator={designator}
          facts={facts}
          boardDoc={doc}
          modelTitle={modelTitle}
          modelHref={`/boardviews/${brandSlug}/${modelSlug}`}
          chainHref={({ model, anchor }) => `/boardviews/${model}?tab=guide#guide-${anchor}`}
          partHref={(d) => partCardHref(brandSlug, modelSlug, d)}
          onOpenDesignator={(d) => onNavigate(partCardHref(brandSlug, modelSlug, d))}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
}
