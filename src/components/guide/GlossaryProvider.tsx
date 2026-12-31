import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { GLOSSARY, type GlossaryEntry } from '../../content/teachingAr';

/**
 * Tappable terms.
 *
 * Every term in the glossary becomes a button wherever it appears in guide text
 * and on the diagnostic cards. Tapping opens the definition over the page — the
 * technician never loses the step he was reading.
 */

interface OpenState {
  entry: GlossaryEntry;
  x: number;
  y: number;
  below: boolean;
}

const GlossaryCtx = createContext<((entry: GlossaryEntry, rect: DOMRect) => void) | null>(null);

const DIACRITICS = /[\u0610-\u061A\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g;

function norm(input: string): string {
  return input
    .toLowerCase()
    .replace(DIACRITICS, '')
    .replace(/[\u0623\u0625\u0622]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .replace(/^ال/, '')
    .trim();
}

/** Two-word phrases are matched too, so «وضع الدايود» and «مكثف فصل» work. */
function buildIndex(): Map<string, GlossaryEntry> {
  const map = new Map<string, GlossaryEntry>();
  for (const entry of GLOSSARY) {
    map.set(norm(entry.term), entry);
    for (const alias of entry.aliases ?? []) map.set(norm(alias), entry);
  }
  return map;
}

const TERM_INDEX = buildIndex();

const SPLIT = /(\s+|[،.:؛!؟()«»"']+)/;

export function TermText({ text }: { text: string }) {
  const open = useContext(GlossaryCtx);
  const parts = useMemo(() => text.split(SPLIT), [text]);
  if (!open) return <>{text}</>;

  const out: React.ReactNode[] = [];
  for (let i = 0; i < parts.length; i += 1) {
    const chunk = parts[i];
    if (!chunk || /^\s+$/.test(chunk) || SPLIT.test(chunk)) {
      out.push(chunk);
      continue;
    }
    const entry = TERM_INDEX.get(norm(chunk));
    if (entry) {
      out.push(
        <button
          key={`${chunk}-${i}`}
          type="button"
          onClick={(e) => open(entry, (e.currentTarget as HTMLElement).getBoundingClientRect())}
          className="cursor-pointer rounded-sm text-[var(--link-and-active)] underline decoration-dotted decoration-1 underline-offset-2 hover:bg-[var(--surface-muted)]"
        >
          {chunk}
        </button>
      );
      continue;
    }
    // try a two-word phrase: current word + next word
    const next = parts[i + 2];
    if (next && !/^\s+$/.test(next) && !SPLIT.test(next)) {
      const phrase = TERM_INDEX.get(norm(`${chunk} ${next}`));
      if (phrase) {
        out.push(
          <button
            key={`${chunk}-${i}-p`}
            type="button"
            onClick={(e) => open(phrase, (e.currentTarget as HTMLElement).getBoundingClientRect())}
            className="cursor-pointer rounded-sm text-[var(--link-and-active)] underline decoration-dotted decoration-1 underline-offset-2 hover:bg-[var(--surface-muted)]"
          >
            {chunk} {next}
          </button>
        );
        i += 2; // skip the space and the second word
        continue;
      }
    }
    out.push(chunk);
  }
  return <>{out}</>;
}

export function GlossaryProvider({ children }: { children: React.ReactNode }) {
  const [openState, setOpenState] = useState<OpenState | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const open = useCallback((entry: GlossaryEntry, rect: DOMRect) => {
    const width = Math.min(320, window.innerWidth - 24);
    const x = Math.max(12, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 12));
    const below = rect.bottom + 220 < window.innerHeight;
    const y = below ? rect.bottom + 8 : Math.max(12, rect.top - 8);
    setOpenState({ entry, x, y, below });
  }, []);

  useEffect(() => {
    if (!openState) return;
    const onDown = (e: MouseEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) setOpenState(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenState(null);
    };
    const onScroll = () => setOpenState(null);
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [openState]);

  return (
    <GlossaryCtx.Provider value={open}>
      {children}
      {openState && (
        <div
          ref={cardRef}
          role="dialog"
          aria-label={`تعريف ${openState.entry.term}`}
          style={{
            left: openState.x,
            top: openState.below ? openState.y : undefined,
            bottom: openState.below ? undefined : window.innerHeight - openState.y,
            width: Math.min(320, window.innerWidth - 24),
          }}
          className="fixed z-[70] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-[var(--shadow)]"
        >
          <div className="mb-1.5 flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold text-[var(--ink)]">
              <BookOpen className="h-3.5 w-3.5 text-[var(--link-and-active)]" />
              <span dir="auto">{openState.entry.term}</span>
            </span>
            <button
              type="button"
              onClick={() => setOpenState(null)}
              aria-label="إغلاق التعريف"
              className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--text-faint)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          <p className="text-[11.5px] leading-[1.9] text-[var(--text-muted)]">{openState.entry.body}</p>
        </div>
      )}
    </GlossaryCtx.Provider>
  );
}
