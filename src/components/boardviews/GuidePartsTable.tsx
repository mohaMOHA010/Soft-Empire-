import React, { useEffect, useMemo, useState } from 'react';
import { Cpu, ExternalLink, Search, X } from 'lucide-react';
import type { GuidePartRow } from '../../types/guide';
import { GlassCard } from './GlassCard';
import { DesignatorWhy } from './DesignatorWhy';
import { DESC_AR, KIND_AR, categoryOf, descArOf } from '../../lib/guidePartsAr';

interface PartsPayload {
  note?: string;
  rows: GuidePartRow[];
  onBoard?: string[];
  variants?: Record<string, number>;
}

/** Designator cells in the manual sometimes carry a trailing type word ("SC7002   SHIELD"). */
function splitDesignator(raw: string): { code: string; suffix: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { code: '', suffix: null };
  const parts = trimmed.split(/\s+/);
  return { code: parts[0], suffix: parts.length > 1 ? parts.slice(1).join(' ') : null };
}

/**
 * Arabic description for every English part description in the Samsung part list.
 * The English term is kept next to it because technicians search suppliers with it.
 * Only the 13 descriptions that actually occur in the source are mapped; anything
 * else falls back to the English text alone rather than an invented translation.
 */
const PAGE = 40;

export function GuidePartsTable({
  partList,
  boardId,
  initialQuery,
  partHref,
  onNavigate,
  onJump,
  onOpenBoard,
}: {
  partList: PartsPayload;
  boardId: number | null;
  /** Arrives from a search result (`?part=<code>`), so the row is already found. */
  initialQuery?: string;
  /** Standalone card route for a designator the board does not draw. */
  partHref?: (designator: string) => string;
  onNavigate?: (path: string) => void;
  onJump: (designator: string, section?: string) => void;
  onOpenBoard: () => void;
}) {
  const [q, setQ] = useState(initialQuery ?? '');
  const [why, setWhy] = useState<string | null>(null);

  useEffect(() => {
    if (!initialQuery) return;
    setQ(initialQuery);
    setLimit(PAGE);
  }, [initialQuery]);
  const [kind, setKind] = useState<string>('all');
  const [onBoardOnly, setOnBoardOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  const boardSet = useMemo(
    () => new Set((partList.onBoard ?? []).map((d) => d.toUpperCase())),
    [partList.onBoard]
  );

  const rows = useMemo(
    () =>
      partList.rows.map((row) => {
        const designators = (row.designators ?? []).map(splitDesignator);
        const onBoard = designators
          .map((d) => d.code)
          .filter((c) => c && boardSet.has(c.toUpperCase()));
        return {
          raw: row,
          designators,
          onBoard,
          kind: categoryOf(row.desc),
          descAr: descArOf(row.desc),
          search: [
            row.code,
            row.desc,
            descArOf(row.desc) ?? '',
            ...designators.map((d) => d.code),
            ...designators.map((d) => d.suffix ?? ''),
          ]
            .join(' ')
            .toLowerCase(),
        };
      }),
    [partList.rows, boardSet]
  );

  const manualDesignatorCount = useMemo(() => {
    const set = new Set<string>();
    for (const row of partList.rows) {
      for (const d of row.designators ?? []) {
        const code = d.trim().split(/\s+/)[0];
        if (code) set.add(code.toUpperCase());
      }
    }
    return set.size;
  }, [partList.rows]);

  const kinds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of rows) counts.set(r.kind, (counts.get(r.kind) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [rows]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (kind !== 'all' && r.kind !== kind) return false;
      if (onBoardOnly && r.onBoard.length === 0) return false;
      if (needle && !r.search.includes(needle)) return false;
      return true;
    });
  }, [rows, q, kind, onBoardOnly]);

  const visible = filtered.slice(0, limit);
  const withBoardCount = rows.filter((r) => r.onBoard.length > 0).length;

  return (
    <GlassCard padding="lg" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <h4 className="inline-flex items-center gap-2 text-base font-extrabold text-[var(--ink)] sm:text-lg">
            <Cpu className="h-4 w-4 text-[var(--link-and-active)]" />
            جدول القطع الكامل
          </h4>
          <p className="text-[11.5px] leading-relaxed text-[var(--text-muted)]">
            {partList.note ||
              'قائمة القطع الرسمية من دليل الخدمة. الكود والتوصيف زي ما هما في الأصل.'}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5 text-[10px] font-bold">
          <span className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 text-[var(--text-muted)]">
            {partList.rows.length} صف
          </span>
          <span className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 text-[var(--text-muted)]">
            {withBoardCount} منها لها تصميم على اللوحة
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(PAGE);
            }}
            placeholder="ابحث بالتصميم أو كود القطعة أو التوصيف…"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2 pe-9 ps-3 text-xs font-semibold text-[var(--ink)] outline-none transition placeholder:font-normal placeholder:text-[var(--text-faint)] focus:border-[var(--brand)]"
          />
          {q && (
            <button
              type="button"
              onClick={() => {
                setQ('');
                setLimit(PAGE);
              }}
              className="absolute start-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-faint)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
              aria-label="مسح البحث"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setKind('all');
              setLimit(PAGE);
            }}
            className={`rounded-lg border px-2 py-1 text-[10.5px] font-bold transition ${
              kind === 'all'
                ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--ink)]'
            }`}
          >
            الكل ({rows.length})
          </button>
          {kinds.map(([k, n]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setKind(k);
                setLimit(PAGE);
              }}
              className={`rounded-lg border px-2 py-1 font-mono text-[10.5px] font-bold transition ${
                kind === k
                  ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {KIND_AR[k] ?? k} {k} ({n})
            </button>
          ))}
          <label className="ms-auto inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[10.5px] font-bold text-[var(--text-muted)]">
            <input
              type="checkbox"
              checked={onBoardOnly}
              onChange={(e) => {
                setOnBoardOnly(e.target.checked);
                setLimit(PAGE);
              }}
              className="h-3 w-3 accent-[var(--brand)]"
            />
            اللي على اللوحة بس
          </label>
        </div>
      </div>

      {why && (
        <DesignatorWhy
          code={why}
          onBoard={boardSet.size}
          manual={manualDesignatorCount}
          href={partHref?.(why)}
          onNavigate={onNavigate}
        />
      )}

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--border)] px-3 py-6 text-center text-xs font-semibold text-[var(--text-faint)]">
          مفيش قطعة مطابقة لـ «{q || kind}». جرّب تصميم زي U6000 أو كود زي 1203-003393.
        </p>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-xl border border-[var(--border)] sm:block">
            <table className="w-full min-w-[30rem] border-collapse text-start">
              <thead>
                <tr className="bg-[var(--surface-muted)] text-[10.5px] font-extrabold text-[var(--text-muted)]">
                  <th className="px-2.5 py-2 text-start">التصميم</th>
                  <th className="px-2.5 py-2 text-start">كود القطعة</th>
                  <th className="px-2.5 py-2 text-start">التوصيف</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r, i) => (
                  <tr
                    key={`${r.raw.code}-${i}`}
                    className="border-t border-[var(--divider)] align-top text-[11.5px] text-[var(--ink)] odd:bg-[var(--surface)] even:bg-[var(--bg)]"
                  >
                    <td className="px-2.5 py-2">
                      <div className="flex flex-wrap gap-1">
                        {r.designators.length === 0 ? (
                          <span className="text-[10.5px] text-[var(--text-faint)]">
                            بدون تصميم في القائمة
                          </span>
                        ) : (
                          r.designators.map((d, di) =>
                            d.code && boardSet.has(d.code.toUpperCase()) ? (
                              <button
                                key={`${d.code}-${di}`}
                                type="button"
                                onClick={() => onJump(d.code)}
                                className="rounded-md border border-[var(--brand)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[var(--link-and-active)] transition hover:bg-[var(--brand)] hover:text-[var(--on-dark)]"
                                title="افتح القطعة على المخطط"
                              >
                                {d.code}
                              </button>
                            ) : (
                              <button
                                key={`${d.code}-${di}`}
                                type="button"
                                onClick={() => setWhy(why === d.code ? null : d.code)}
                                className={`cursor-pointer rounded-md border border-dashed px-1.5 py-0.5 font-mono text-[10.5px] transition ${
                                  why === d.code
                                    ? 'border-[var(--brand)] text-[var(--link-and-active)]'
                                    : 'border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--link-and-active)]'
                                }`}
                                title="اضغط تعرف ليه مش بينط للعارض"
                              >
                                {d.code || '—'}
                              </button>
                            )
                          )
                        )}
                      </div>
                      {r.designators.some((d) => d.suffix) && (
                        <div className="mt-1 text-[9.5px] text-[var(--text-faint)]">
                          في الأصل:{' '}
                          {r.designators
                            .filter((d) => d.suffix)
                            .map((d) => `${d.code} ${d.suffix}`)
                            .join(' · ')}
                        </div>
                      )}
                    </td>
                    <td className="px-2.5 py-2 font-mono text-[10.5px] text-[var(--text-muted)]" dir="ltr">
                      {r.raw.code || '—'}
                    </td>
                    <td className="px-2.5 py-2">
                      {r.descAr ? (
                        <div className="space-y-0.5">
                          <div className="text-[11.5px] font-semibold text-[var(--ink)]">
                            {r.descAr}
                          </div>
                          <div className="font-mono text-[10px] text-[var(--text-faint)]" dir="ltr">
                            {r.raw.desc}
                          </div>
                        </div>
                      ) : (
                        <span className="font-mono text-[10.5px] text-[var(--text-muted)]" dir="ltr">
                          {r.raw.desc || '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phone cards */}
          <div className="space-y-2 sm:hidden">
            {visible.map((r, i) => (
              <div
                key={`m-${r.raw.code}-${i}`}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap gap-1">
                    {r.designators.map((d, di) =>
                      d.code && boardSet.has(d.code.toUpperCase()) ? (
                        <button
                          key={`${d.code}-${di}`}
                          type="button"
                          onClick={() => onJump(d.code)}
                          className="rounded-md border border-[var(--brand)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[var(--link-and-active)]"
                        >
                          {d.code}
                        </button>
                      ) : (
                        <button
                          key={`${d.code}-${di}`}
                          type="button"
                          onClick={() => setWhy(why === d.code ? null : d.code)}
                          className={`cursor-pointer rounded-md border border-dashed px-1.5 py-0.5 font-mono text-[11px] ${
                            why === d.code
                              ? 'border-[var(--brand)] text-[var(--link-and-active)]'
                              : 'border-[var(--border)] text-[var(--text-muted)]'
                          }`}
                        >
                          {d.code || '—'}
                        </button>
                      )
                    )}
                  </div>
                  <span className="shrink-0 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[var(--text-faint)]">
                    {r.kind}
                  </span>
                </div>
                <div className="mt-1.5 space-y-1 text-[10.5px] text-[var(--text-muted)]">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-mono" dir="ltr">
                      {r.raw.code || '—'}
                    </span>
                    {r.descAr && (
                      <span className="font-semibold text-[var(--ink)]">{r.descAr}</span>
                    )}
                  </div>
                  <div className="font-mono text-[10px] text-[var(--text-faint)]" dir="ltr">
                    {r.raw.desc || '—'}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[var(--text-faint)]">
            <span>
              ظاهر {visible.length} من {filtered.length}
              {filtered.length !== rows.length ? ` (مفلتر من ${rows.length})` : ''}
            </span>
            {visible.length < filtered.length && (
              <button
                type="button"
                onClick={() => setLimit((l) => l + PAGE)}
                className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--text-muted)] transition hover:border-[var(--brand)] hover:text-[var(--ink)]"
              >
                عرض {Math.min(PAGE, filtered.length - visible.length)} كمان
              </button>
            )}
          </div>
        </>
      )}

      {boardId !== null && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--divider)] pt-3">
          <p className="text-[10.5px] leading-relaxed text-[var(--text-faint)]">
            التصميمات اللي عليها إطار بلون الموقع موجودة على اللوحة في العارض، واضغط عليها تفتحها.
            التصميمات الرمادية موجودة في قائمة الدليل بس مش على لوحة A12 اللي في العارض.
          </p>
          <button
            type="button"
            onClick={onOpenBoard}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-3 py-2 text-[11px] font-bold text-[var(--on-dark)] transition hover:bg-[var(--brand-hover)] dark:text-[#07100E]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            افتح المخطط التفاعلي
          </button>
        </div>
      )}
    </GlassCard>
  );
}
