import type { GuideDoc, GuideIndexEntry } from '../types/guide';
import { ASSET_VERSION } from '../generated/assetVersion';

/**
 * Registry of models that carry a translated Arabic service guide.
 *
 * The model page reads this to decide whether to show the «الدليل» tab at all:
 * a model with no entry gets no tab, so the other models in the catalog are
 * untouched. The full payload is fetched only when the tab is opened, which
 * keeps the model page as light as it was before.
 *
 * To add a guide for another model: drop `public/assets/guides/<brand>/<model>/`
 * (with `guide.json` + `img/`) and add one line here.
 */
export const BOARDVIEW_GUIDE_INDEX: Record<string, GuideIndexEntry> = {
  'samsung/galaxy-a12': {
    brandSlug: 'samsung',
    modelSlug: 'galaxy-a12',
    title: 'دليل صيانة سامسونج جالاكسي A12',
    subtitle: 'SM-A127F / SM-A127M — دليل خدمة سامسونج الأصلي مترجم بالكامل',
    sections: 6,
    topics: 48,
    figures: 67,
    faults: 28,
    dataUrl: '/assets/guides/samsung/galaxy-a12/guide.json',
    updatedAt: '2026-12-31',
  },
  'apple/iphone-11-pro': {
    brandSlug: 'apple',
    modelSlug: 'iphone-11-pro',
    title: 'دليل مرجع مكونات آيفون 11 برو',
    subtitle: 'iPhone 11 Pro (AP+BB) — مرجع المكونات من ملف بوردفيو XZZPCB',
    sections: 2,
    topics: 18,
    figures: 0,
    faults: 26,
    dataUrl: '/assets/guides/apple/iphone-11-pro/guide.json',
    updatedAt: '2026-12-31',
  },
};

export function guideKey(brandSlug: string, modelSlug: string): string {
  return `${brandSlug}/${modelSlug}`;
}

export function getGuideEntry(
  brandSlug: string | undefined,
  modelSlug: string | undefined
): GuideIndexEntry | null {
  if (!brandSlug || !modelSlug) return null;
  return BOARDVIEW_GUIDE_INDEX[guideKey(brandSlug, modelSlug)] ?? null;
}

const cache = new Map<string, Promise<GuideDoc>>();

export function loadGuide(entry: GuideIndexEntry): Promise<GuideDoc> {
  const key = guideKey(entry.brandSlug, entry.modelSlug);
  const cached = cache.get(key);
  if (cached) return cached;
  const promise = fetch(`${entry.dataUrl}?v=${ASSET_VERSION}`, { headers: { accept: 'application/json' } }).then(
    async (res) => {
      if (!res.ok) {
        cache.delete(key);
        throw new Error(`تعذر تحميل الدليل (${res.status})`);
      }
      return (await res.json()) as GuideDoc;
    }
  );
  cache.set(key, promise);
  return promise;
}
