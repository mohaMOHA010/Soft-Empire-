/**
 * Loader + types for the diagnostic card data.
 *
 * `scripts/gen-search-index.ts` writes one entry per designator that has something
 * to say beyond the board document: its Samsung part code, the fault chains that
 * name it, the parts replaced alongside it, and (for the iPhone reference) the
 * written role and faults. Everything else about a part is read live from the
 * board document the viewer already holds.
 */
import { ASSET_VERSION } from '../generated/assetVersion';

export interface PartChainRef {
  model: string;
  id: string;
  anchor: string;
  title: string;
  steps: number[];
}

export interface PartSibling {
  designator: string;
  code: string;
  desc: string;
}

export interface PartGuideFacts {
  nameAr: string;
  kindAr: string;
  role: string;
  caveat: string;
  probe: Array<{ pin: string; net: string; why: string }>;
  faults: Array<{ id: string; symptom: string; causes: string[]; measure: string; decision: string }>;
}

export interface PartFacts {
  designator: string;
  kind: string;
  package: string;
  side: string;
  value: string;
  description: string;
  partCode?: string;
  partDescEn?: string;
  circuitAr?: string;
  sectionAr?: string;
  chains: PartChainRef[];
  siblings: PartSibling[];
  guide?: PartGuideFacts;
}

interface PartCardsFile {
  version: number;
  models: Record<string, Record<string, PartFacts>>;
}

let promise: Promise<PartCardsFile> | null = null;

export function loadPartCards(): Promise<PartCardsFile> {
  if (!promise) {
    promise = fetch(`/assets/search/part-cards.json?v=${ASSET_VERSION}`, {
      headers: { accept: 'application/json' },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`تعذر تحميل بيانات القطع (${res.status})`);
        return (await res.json()) as PartCardsFile;
      })
      .catch((err) => {
        promise = null;
        throw err;
      });
  }
  return promise;
}

export async function loadPartFacts(modelKey: string, designator: string): Promise<PartFacts | null> {
  const file = await loadPartCards();
  return file.models[modelKey]?.[designator.toUpperCase()] ?? file.models[modelKey]?.[designator] ?? null;
}

/** A reading with no unit in the source is not a voltage, and must not be read as one. */
export function readingMode(value: string | undefined): { mode: string; known: boolean } {
  const raw = (value ?? '').trim();
  if (!raw) return { mode: 'غير مذكور', known: false };
  if (/mhz$/i.test(raw)) return { mode: 'تردد (أوسيلوسكوب)', known: true };
  if (/v$/i.test(raw) || /\d\s*v\b/i.test(raw)) return { mode: 'فولت', known: true };
  if (/ma$/i.test(raw) || /a$/i.test(raw)) return { mode: 'تيار', known: true };
  if (/^[<>]?\s*\d*\.?\d+$/.test(raw)) return { mode: 'غير محدد في المصدر', known: false };
  return { mode: 'غير محدد في المصدر', known: false };
}

export function partCardHref(brandSlug: string, modelSlug: string, designator: string): string {
  return `/boardviews/part/${encodeURIComponent(brandSlug)}/${encodeURIComponent(modelSlug)}/${encodeURIComponent(designator)}`;
}
