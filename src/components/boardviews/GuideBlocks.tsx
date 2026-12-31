import React from 'react';
import type { GuideBlock } from '../../types/guide';
import { TermText } from '../guide/GlossaryProvider';
import { DiodePrimer } from '../guide/DiodePrimer';

/** Inline renderer for the `**bold**` and `` `code` `` spans the manual uses. */
export function GuideInline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={i} className="font-bold text-[var(--ink)]">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <code
              key={i}
              dir="ltr"
              className="mx-0.5 inline-block rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[0.85em] text-[var(--link-and-active)]"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        return (
          <React.Fragment key={i}>
            <TermText text={part} />
          </React.Fragment>
        );
      })}
    </>
  );
}

function GuideTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="-mx-1 overflow-x-auto rounded-2xl border border-[var(--border)]">
      <table className="w-full min-w-[28rem] border-collapse text-right text-xs sm:text-sm">
        <thead>
          <tr className="bg-[var(--surface-muted)]">
            {head.map((cell, i) => (
              <th
                key={i}
                className="whitespace-nowrap border-b border-[var(--border)] px-3 py-2.5 text-xs font-extrabold text-[var(--ink)]"
              >
                <GuideInline text={cell} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr
              key={r}
              className={r % 2 === 1 ? 'bg-[var(--bg)]/60' : undefined}
            >
              {row.map((cell, c) => (
                <td
                  key={c}
                  className="border-b border-[var(--divider)] px-3 py-2 align-top text-[var(--text-muted)] last:border-b-0"
                >
                  <GuideInline text={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Renders one topic body (prose topics only; fault topics use the chain view). */
export function GuideBlocks({ blocks, sectionId }: { blocks: GuideBlock[]; sectionId?: string }) {
  if (!blocks.length) return null;
  return (
    <div className="space-y-3.5">
      {blocks.map((block, i) => {
        switch (block.t) {
          case 'h':
            return (
              <h4
                key={i}
                className="pt-1 text-sm font-extrabold text-[var(--ink)] sm:text-base"
              >
                <GuideInline text={block.text} />
              </h4>
            );
          case 'p':
            return (
              <p
                key={i}
                className="text-[13px] leading-[1.95] text-[var(--text-muted)] sm:text-sm"
              >
                <GuideInline text={block.text} />
              </p>
            );
          case 'ul':
            return (
              <ul key={i} className="space-y-2">
                {block.items.map((item, k) => (
                  <li
                    key={k}
                    className="flex gap-2 text-[13px] leading-[1.9] text-[var(--text-muted)] sm:text-sm"
                  >
                    <span
                      aria-hidden
                      className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand)]"
                    />
                    <span>
                      <GuideInline text={item} />
                    </span>
                  </li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={i} className="space-y-2.5">
                {block.items.map((item, k) => (
                  <li key={k} className="flex gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-muted)] font-mono text-[11px] font-bold text-[var(--link-and-active)]">
                      {k + 1}
                    </span>
                    <span className="text-[13px] leading-[1.9] text-[var(--text-muted)] sm:text-sm">
                      <GuideInline text={item} />
                    </span>
                  </li>
                ))}
              </ol>
            );
          case 'quote':
            return (
              <blockquote
                key={i}
                className="rounded-2xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-3 text-[13px] leading-[1.9] text-[var(--text-muted)] sm:text-sm"
              >
                <GuideInline text={block.text} />
              </blockquote>
            );
          case 'table':
            return (
              <React.Fragment key={i}>
                <GuideTable head={block.head} rows={block.rows} />
                {sectionId === 'measurements' && <DiodePrimer />}
              </React.Fragment>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}
