/**
 * Search over the technical content we actually hold: fault chains, part rows,
 * board components, nets and models. The index is a static JSON document built by
 * `scripts/gen-search-index.ts` and fetched once, the first time the search sheet
 * opens, so no page pays for it up front.
 *
 * Matching is deliberately forgiving about how a technician writes: Arabic
 * diacritics and hamza forms are flattened, the definite article is ignored, and
 * colloquial symptom words are carried on the chain entries themselves.
 */

import { ASSET_VERSION } from '../generated/assetVersion';

export type SearchType = 'fault' | 'part' | 'net' | 'model' | 'lesson';

export interface IndexEntry {
  id: string;
  type: SearchType;
  model: string;
  title: string;
  sub: string;
  preview?: string;
  url: string;
  kw: string;
}

export interface SearchModel {
  key: string;
  brand: string;
  brandAr: string;
  title: string;
  hasGuide: boolean;
  boardId: number | null;
  url: string;
  aliases: string[];
}

export interface TechnicalIndex {
  version: number;
  models: SearchModel[];
  entries: IndexEntry[];
}

export interface SearchHit extends IndexEntry {
  score: number;
}

const DIACRITICS = /[\u0610-\u061A\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g;

/** Flatten the ways the same Arabic word gets typed. */
export function normalizeAr(input: string): string {
  return (input || '')
    .toLowerCase()
    .replace(DIACRITICS, '')
    .replace(/[\u0623\u0625\u0622]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const squash = (s: string) => s.replace(/\s+/g, '');

const STOPWORDS = new Set([
  'ايه', 'ايش', 'وش', 'اللي', 'اللى', 'الذي', 'التي', 'منين', 'فين', 'وين', 'في', 'من', 'على',
  'عن', 'هو', 'هي', 'ازاي', 'إزاي', 'ليه', 'ليش', 'هل', 'و', 'او', 'أو', 'ثم', 'كل', 'ده', 'دي',
  'the', 'a', 'an', 'is', 'are', 'to', 'of', 'for', 'and', 'my', 'me', 'in', 'on', 'at', 'it',
  'not', 'no', 'does', 'doesnt', 'dont', 'how', 'what', 'where', 'why',
]);

function tokensOf(normalized: string): string[] {
  return normalized
    .split(' ')
    .map((t) => {
      if (t.length > 4 && t.startsWith('بال')) return t.slice(3);
      if (t.length > 4 && t.startsWith('وال')) return t.slice(3);
      if (t.length > 4 && t.startsWith('لل')) return t.slice(2);
      if (t.length > 4 && t.startsWith('ال')) return t.slice(2);
      return t;
    })
    .filter((t) => t.length > 0 && !STOPWORDS.has(t));
}

interface Prepared {
  entry: IndexEntry;
  title: string;
  titleSquashed: string;
  kw: string;
  kwSquashed: string;
}

let preparedCache: Prepared[] | null = null;

function prepare(index: TechnicalIndex): Prepared[] {
  if (preparedCache) return preparedCache;
  preparedCache = index.entries.map((entry) => {
    const title = normalizeAr(entry.title);
    const kw = normalizeAr(`${entry.title} ${entry.sub} ${entry.preview ?? ''} ${entry.kw}`);
    return { entry, title, titleSquashed: squash(title), kw, kwSquashed: squash(kw) };
  });
  return preparedCache;
}

const TYPE_BONUS: Record<SearchType, number> = {
  fault: 8,
  part: 4,
  net: 3,
  model: 2,
  lesson: 1,
};

export function scoreEntry(
  item: Prepared,
  query: string,
  tokens: string[],
  weights?: Map<string, number>,
  minCoverage = 0.6
): number {
  const nq = query;
  const sq = squash(nq);
  if (!sq) return 0;

  let score = 0;
  if (item.titleSquashed === sq) score += 400;
  else if (item.titleSquashed.startsWith(sq)) score += 200;
  else if (item.titleSquashed.includes(sq)) score += 120;
  else if (item.kwSquashed.includes(sq)) score += 70;

  let matched = 0;
  let matchedWeight = 0;
  let maxWeight = 0;
  for (const token of tokens) {
    const weight = weights?.get(token) ?? 1;
    if (item.title.includes(token)) {
      score += 55 * weight;
      matched += 1;
      matchedWeight += weight;
      maxWeight = Math.max(maxWeight, weight);
    } else if (item.kw.includes(token)) {
      score += 20 * weight;
      matched += 1;
      matchedWeight += weight;
      maxWeight = Math.max(maxWeight, weight);
    }
  }

  if (!tokens.length) return score > 0 ? score + TYPE_BONUS[item.entry.type] : 0;
  if (!matched) return 0;

  const coverage = matched / tokens.length;
  if (tokens.length > 1 && coverage < minCoverage) return 0;
  // A word that shows up in half the index ("مش", "شحن") must not carry a
  // multi-word query on its own: one of the words has to be reasonably rare.
  if (tokens.length > 1 && maxWeight < 1.5) return 0;
  void matchedWeight;

  score *= 0.5 + coverage;
  return score + TYPE_BONUS[item.entry.type];
}

export function searchTechnical(
  index: TechnicalIndex,
  rawQuery: string,
  options?: { currentModel?: string | null; limit?: number }
): { own: SearchHit[]; rest: SearchHit[]; total: number } {
  const query = normalizeAr(rawQuery);
  if (query.length < 2) return { own: [], rest: [], total: 0 };
  const tokens = tokensOf(query);
  const limit = options?.limit ?? 12;
  const currentModel = options?.currentModel ?? null;

  const items = prepare(index);
  const weights = new Map<string, number>();
  for (const token of tokens) {
    let df = 0;
    for (const item of items) if (item.kw.includes(token)) df += 1;
    weights.set(token, Math.log(1 + items.length / (1 + df)));
  }

  let hits: SearchHit[] = [];
  for (const item of items) {
    const score = scoreEntry(item, query, tokens, weights, 0.6);
    if (score > 0) hits.push({ ...item.entry, score });
  }
  // Nothing matched every meaningful word: fall back to a looser pass rather than
  // telling a technician his symptom is unknown.
  if (!hits.length && tokens.length > 1) {
    for (const item of items) {
      const score = scoreEntry(item, query, tokens, weights, 0.45);
      if (score > 0) hits.push({ ...item.entry, score });
    }
  }

  hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));

  const own: SearchHit[] = [];
  const rest: SearchHit[] = [];
  for (const hit of hits) {
    if (currentModel && hit.model === currentModel) own.push(hit);
    else rest.push(hit);
  }
  return {
    own: own.slice(0, limit),
    rest: rest.slice(0, limit),
    total: hits.length,
  };
}

let indexPromise: Promise<TechnicalIndex> | null = null;

export function loadTechnicalIndex(): Promise<TechnicalIndex> {
  if (!indexPromise) {
    indexPromise = fetch(`/assets/search/technical-index.json?v=${ASSET_VERSION}`, {
      headers: { accept: 'application/json' },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`تعذر تحميل فهرس البحث (${res.status})`);
        return (await res.json()) as TechnicalIndex;
      })
      .catch((err) => {
        indexPromise = null;
        throw err;
      });
  }
  return indexPromise;
}

/** Model key for the page the technician is standing on, so its results come first. */
export function currentModelFromPath(path: string): string | null {
  const clean = path.split('#')[0].split('?')[0];
  const parts = clean.split('/').filter(Boolean);
  if (parts[0] !== 'boardviews') return null;
  if (parts[1] === 'viewer' && parts[2]) {
    const id = Number(parts[2]);
    if (id === 21 || id === 22) return 'samsung/galaxy-a12';
    if (id === 187) return 'apple/iphone-11-pro';
    return null;
  }
  if (parts.length >= 3) return `${parts[1]}/${parts[2]}`;
  return null;
}

/** The four symptoms a technician most often walks in with. */
export const SYMPTOM_CHIPS = ['مش بيشحن', 'مش بيفتح', 'الشاشة سودا', 'بيسخن'];

export const RECENT_SEARCH_KEY = 'soft-empire:recent-searches';

export function readRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCH_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((v): v is string => typeof v === 'string').slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function rememberSearch(term: string): void {
  const clean = term.trim();
  if (clean.length < 2) return;
  try {
    const next = [clean, ...readRecentSearches().filter((t) => t !== clean)].slice(0, 6);
    window.localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next));
  } catch {
    /* a full or blocked localStorage must not break search */
  }
}
