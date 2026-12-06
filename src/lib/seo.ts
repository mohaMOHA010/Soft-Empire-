export interface SeoMetaOptions {
  title: string;
  description: string;
  path?: string;
  image?: string;
  type?: 'website' | 'article' | 'product';
  structuredData?: Record<string, unknown> | Array<Record<string, unknown>>;
}

const DEFAULT_DESCRIPTION =
  'منصة Soft Empire (إمبراطورية السوفت) لتعلّم صيانة الموبايل باحتراف في مصر والشرق الأوسط: كورسات سوفت وير أونلاين وأوفلاين، هارد وير وميكروسولدرينج، ومكتبة مخططات الهواتف المحمولة.';

function upsertMetaTag(
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
) {
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[${attrName}="${attrValue}"]`
  );
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(url: string) {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function upsertStructuredData(
  data?: Record<string, unknown> | Array<Record<string, unknown>>
) {
  const existing = document.getElementById('dynamic-route-jsonld');
  if (!data) {
    if (existing) existing.remove();
    return;
  }
  const script =
    (existing as HTMLScriptElement | null) || document.createElement('script');
  script.id = 'dynamic-route-jsonld';
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(data);
  if (!existing) {
    document.head.appendChild(script);
  }
}

export function applySeoMetadata(options: SeoMetaOptions) {
  if (typeof document === 'undefined') return;
  const origin = window.location.origin;
  const canonicalUrl = options.path
    ? new URL(options.path, origin).toString()
    : window.location.href;
  const description = options.description || DEFAULT_DESCRIPTION;

  document.title = options.title;
  upsertMetaTag('name', 'description', description);
  upsertMetaTag('property', 'og:type', options.type || 'website');
  upsertMetaTag('property', 'og:locale', 'ar_EG');
  upsertMetaTag('property', 'og:site_name', 'Soft Empire (إمبراطورية السوفت)');
  upsertMetaTag('property', 'og:title', options.title);
  upsertMetaTag('property', 'og:description', description);
  upsertMetaTag('property', 'og:url', canonicalUrl);

  if (options.image) {
    const absImage = options.image.startsWith('http')
      ? options.image
      : new URL(options.image, origin).toString();
    upsertMetaTag('property', 'og:image', absImage);
    upsertMetaTag('name', 'twitter:image', absImage);
  }

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', options.title);
  upsertMetaTag('name', 'twitter:description', description);

  upsertCanonical(canonicalUrl);
  upsertStructuredData(options.structuredData);
}
