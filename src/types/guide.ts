/**
 * Types for the Arabic device guide («الدليل») shown as a tab on the model page.
 * The payload is authored per model and served as a static JSON document, so a
 * model without an entry in `BOARDVIEW_GUIDE_INDEX` simply has no tab.
 */

export interface GuideFigure {
  src: string;
  caption: string;
  w?: number;
  h?: number;
}

export type GuideBlock =
  | { t: 'h'; text: string }
  | { t: 'p'; text: string }
  | { t: 'ul'; items: string[] }
  | { t: 'ol'; items: string[] }
  | { t: 'quote'; text: string }
  | { t: 'table'; head: string[]; rows: string[][] };

export interface GuideFaultStep {
  n: number;
  q: string;
  ok: string | null;
  not: string | null;
  designators?: string[];
  measures?: string[];
}

export interface GuideFaultChain {
  symptom: string;
  steps: GuideFaultStep[];
  note: string | null;
}

export interface GuideComponentFault {
  id: string;
  jump: string;
  symptom: string;
  causes: string[];
  measure: string;
  decision: string;
}

export interface GuideComponentInfo {
  designator: string;
  nameAr: string;
  kindAr: string;
  confidence: string;
  role: string;
  probe: Array<{ pin: string; net: string; why: string }>;
  faults: GuideComponentFault[];
  caveat: string;
  measure?: string;
  /** Board section slug, so the viewer can open just that section. */
  section?: string;
}

export interface GuideTopic {
  id: string;
  anchor: string;
  title: string;
  titleEn?: string;
  manual?: string;
  kind: 'prose' | 'fault' | 'component';
  blocks: GuideBlock[];
  chain?: GuideFaultChain;
  component?: GuideComponentInfo;
  figures: GuideFigure[];
}

export interface GuideSection {
  id: string;
  order: number;
  anchor: string;
  title: string;
  titleEn?: string;
  intro: string;
  note?: string;
  topics: GuideTopic[];
}

export interface GuidePartRow {
  code: string;
  designators: string[];
  desc: string;
}

export interface GuideDoc {
  brandSlug: string;
  modelSlug: string;
  title: string;
  subtitle: string;
  source: string;
  hero: GuideFigure;
  stats: {
    sections: number;
    topics: number;
    figures: number;
    parts: number;
    faults: number;
  };
  sections: GuideSection[];
  glossary: Array<Record<string, unknown>>;
  partList: {
    note: string;
    rows: GuidePartRow[];
    variants?: Record<string, number>;
    /** Designators that exist in the board payload for this model. */
    onBoard?: string[];
    onBoardNote?: string;
  };
  notes: Array<{ type: string; text: string }>;
  sources: Array<Record<string, unknown>>;
}

export interface GuideIndexEntry {
  brandSlug: string;
  modelSlug: string;
  title: string;
  subtitle: string;
  sections: number;
  topics: number;
  figures: number;
  faults: number;
  /** Static path of the full payload, relative to the site root. */
  dataUrl: string;
  updatedAt: string;
}
