import { Info } from 'lucide-react';

/**
 * One tap on a designator that cannot jump has to say why.
 *
 * The guide names 756 designators; the board payload we hold draws 396 of them.
 * A chip that silently does nothing reads as a broken site, so the non-jumping
 * chips are buttons too, and they open this line instead of the viewer.
 */
export function DesignatorWhy({
  code,
  onBoard,
  manual,
  href,
  onNavigate,
}: {
  code: string;
  onBoard?: number;
  manual?: number;
  /** Standalone diagnostic card for the designator, when one exists. */
  href?: string;
  onNavigate?: (path: string) => void;
}) {
  return (
    <p className="flex w-full items-start gap-1.5 rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-[10.5px] leading-relaxed text-[var(--text-muted)]">
      <Info className="mt-0.5 h-3 w-3 shrink-0 text-[var(--text-faint)]" />
      <span>
        <span className="font-mono font-bold text-[var(--ink)]" dir="ltr">
          {code}
        </span>{' '}
        مذكور في دليل سامسونج، لكنه مش موجود في بيانات اللوحة المرفوعة
        {onBoard && manual ? ` (${onBoard} تصميم من ${manual} في قائمة القطع)` : ''} — فمفيش مكان
        ينط ليه. القطعة موجودة في جدول القطع بكودها.
      </span>
      {href && onNavigate && (
        <button
          type="button"
          onClick={() => onNavigate(href)}
          className="ms-auto shrink-0 cursor-pointer rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--link-and-active)] hover:border-[var(--brand)]"
        >
          كارت القطعة
        </button>
      )}
    </p>
  );
}
