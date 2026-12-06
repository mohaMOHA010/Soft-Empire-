export interface CatalogInputField {
  name: string;
  type: string;
  required?: boolean;
  min?: number | string | null;
  max?: number | string | null;
  options?: string[];
}

export interface CatalogSection {
  id: number;
  name: string;
  display_name_ar: string;
  tagline_ar: string;
  icon: string;
  accent: string;
  order: number;
  service_count: number;
  children: number;
  min_price_egp: number;
}

export interface CatalogCategory {
  id: number;
  name: string;
  parent_id: number;
  section_id: number;
  order: number;
  service_count: number;
  direct_service_count?: number;
  image_url: string | null;
}

export interface CatalogService {
  id: number;
  section_id: number;
  category_id: number;
  name: string;
  price_egp: number;
  price_egp_form_total: number;
  price_usd: number;
  delivery_time: string | null;
  description: string | null;
  image_url: string | null;
  input_fields: CatalogInputField[];
}

export interface ServicesCatalog {
  sections: CatalogSection[];
  categories: CatalogCategory[];
  services: CatalogService[];
}

export type DurationBucket = 'instant' | 'hours' | 'days' | 'unknown';

const STORAGE_KEY = 'soft_empire_services_catalog_v1';

let memoryCatalog: ServicesCatalog | null = null;
let inflightCatalogPromise: Promise<ServicesCatalog> | null = null;

function stripForbiddenBrand(text: string): string {
  return text.replace(/wegsm/gi, '').replace(/\s{2,}/g, ' ').trim();
}

function normalizeCatalogPayload(raw: Record<string, unknown>): ServicesCatalog {
  const rawSections = Array.isArray(raw.sections) ? raw.sections : [];
  const rawCategories = Array.isArray(raw.categories) ? raw.categories : [];
  const rawServices = Array.isArray(raw.services) ? raw.services : [];

  const sections: CatalogSection[] = rawSections
    .map((sec) => {
      const s = sec as Record<string, unknown>;
      return {
        id: Number(s.id),
        name: stripForbiddenBrand(String(s.name || '')),
        display_name_ar: stripForbiddenBrand(String(s.display_name_ar || s.name || '')),
        tagline_ar: stripForbiddenBrand(String(s.tagline_ar || '')),
        icon: String(s.icon || 'Wrench'),
        accent: String(s.accent || '#22d3ee'),
        order: Number(s.order || 0),
        service_count: Number(s.service_count || 0),
        children: Number(s.children || 0),
        min_price_egp: Number(s.min_price_egp || 0),
      };
    })
    .sort((a, b) => a.order - b.order);

  const categories: CatalogCategory[] = rawCategories
    .map((cat) => {
      const c = cat as Record<string, unknown>;
      return {
        id: Number(c.id),
        name: stripForbiddenBrand(String(c.name || '')),
        parent_id: Number(c.parent_id || 0),
        section_id: Number(c.section_id || 0),
        order: Number(c.order || 0),
        service_count: Number(c.service_count || 0),
        direct_service_count:
          c.direct_service_count !== undefined
            ? Number(c.direct_service_count)
            : undefined,
        image_url: typeof c.image_url === 'string' ? c.image_url : null,
      };
    })
    .sort((a, b) => a.order - b.order);

  // Rule 6.3: Hide zero-price services (price_egp === 0)
  const services: CatalogService[] = rawServices
    .filter((srv) => {
      const s = srv as Record<string, unknown>;
      return Number(s.price_egp) > 0;
    })
    .map((srv) => {
      const s = srv as Record<string, unknown>;
      const priceEgp = Number(s.price_egp);
      const rawTotal = Number(s.price_egp_form_total);
      const formTotal =
        Number.isFinite(rawTotal) && rawTotal > 0
          ? Math.ceil(rawTotal)
          : Math.ceil(priceEgp);
      const fields = Array.isArray(s.input_fields)
        ? (s.input_fields as CatalogInputField[]).map((f) => ({
            name: stripForbiddenBrand(String(f.name || '')),
            type: String(f.type || 'text').toLowerCase(),
            required: Boolean(f.required),
            min: f.min ?? null,
            max: f.max ?? null,
            options: Array.isArray(f.options)
              ? f.options.map((opt) => stripForbiddenBrand(String(opt)))
              : undefined,
          }))
        : [];

      const rawDesc =
        typeof s.description === 'string' && s.description.trim()
          ? stripForbiddenBrand(s.description)
          : null;

      return {
        id: Number(s.id),
        section_id: Number(s.section_id),
        category_id: Number(s.category_id),
        name: stripForbiddenBrand(String(s.name || '')),
        price_egp: priceEgp,
        price_egp_form_total: formTotal,
        price_usd: Number(s.price_usd || 0),
        delivery_time:
          typeof s.delivery_time === 'string' && s.delivery_time.trim()
            ? stripForbiddenBrand(s.delivery_time)
            : null,
        description: rawDesc,
        image_url: typeof s.image_url === 'string' ? s.image_url : null,
        input_fields: fields,
      };
    });

  return { sections, categories, services };
}

export async function loadServicesCatalog(): Promise<ServicesCatalog> {
  if (memoryCatalog) return memoryCatalog;

  try {
    const cached = sessionStorage.getItem(STORAGE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as ServicesCatalog;
      if (
        parsed &&
        Array.isArray(parsed.sections) &&
        Array.isArray(parsed.categories) &&
        Array.isArray(parsed.services)
      ) {
        memoryCatalog = parsed;
        return memoryCatalog;
      }
    }
  } catch {
    // Ignore sessionStorage parse/access issues
  }

  if (!inflightCatalogPromise) {
    inflightCatalogPromise = fetch('/data/services-catalog.json', {
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('تعذر تحميل كتالوج الخدمات حالياً.');
        }
        const raw = (await res.json()) as Record<string, unknown>;
        const normalized = normalizeCatalogPayload(raw);
        memoryCatalog = normalized;
        try {
          sessionStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
        } catch {
          // Ignore quota exceeded in constrained environments
        }
        return normalized;
      })
      .finally(() => {
        inflightCatalogPromise = null;
      });
  }

  return inflightCatalogPromise;
}

export function isSafeImageUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return (
    url.startsWith('https://') ||
    url.startsWith('http://') ||
    url.startsWith('/')
  );
}

export function formatCardPriceEgp(priceEgp: number): string {
  return `${priceEgp.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ج.م`;
}

export function formatMinPriceEgp(priceEgp: number): string {
  const rounded = Number(priceEgp.toFixed(2));
  return `${rounded.toLocaleString('en-US')} ج.م`;
}

export function getDisplayDeliveryTime(deliveryTime: string | null | undefined): string {
  if (!deliveryTime || !deliveryTime.trim()) {
    return 'المدة تحدد عند الطلب';
  }
  return deliveryTime.trim();
}

export function classifyDuration(deliveryTime: string | null | undefined): DurationBucket {
  if (!deliveryTime || !deliveryTime.trim()) return 'unknown';
  const s = deliveryTime.trim().toLowerCase();

  if (
    s.includes('day') ||
    s.includes('يوم') ||
    s.includes('ايام') ||
    s.includes('أيام')
  ) {
    return 'days';
  }
  if (s.includes('hour') || s.includes('ساع')) {
    return 'hours';
  }
  if (
    s.includes('instant') ||
    s.includes('فوري') ||
    s.includes('min') ||
    s.includes('دقيق') ||
    s.includes('دقايق') ||
    s.includes('دقائق') ||
    /^\d+$/.test(s)
  ) {
    return 'instant';
  }
  return 'unknown';
}

export function estimateDeliveryMinutes(deliveryTime: string | null | undefined): number {
  if (!deliveryTime || !deliveryTime.trim()) return 999999;
  const s = deliveryTime.trim().toLowerCase();

  if (s.includes('instant') || s.includes('فوري')) return 0;

  const numbers = s.match(/\d+/g)?.map(Number) ?? [];
  const firstNum = numbers.length > 0 ? numbers[0] : 1;

  if (
    s.includes('min') ||
    s.includes('دقيق') ||
    s.includes('دقايق') ||
    s.includes('دقائق') ||
    /^\d+$/.test(s)
  ) {
    return firstNum;
  }
  if (s.includes('hour') || s.includes('ساع')) {
    return firstNum * 60;
  }
  if (
    s.includes('day') ||
    s.includes('يوم') ||
    s.includes('ايام') ||
    s.includes('أيام')
  ) {
    return firstNum * 1440;
  }
  return 999998;
}

export function cleanServiceDescription(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  const cleaned = raw
    .replace(/\{\/?(?:gold|blue|red|green)\}/gi, '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^>\s*/gm, '')
    .replace(/wegsm/gi, '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return cleaned || null;
}
