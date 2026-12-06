interface CfEnv {
  BACKEND_API_URL?: string;
}

interface PagesFunctionContext {
  request: Request;
  env: CfEnv;
}

export async function onRequest(context: PagesFunctionContext): Promise<Response> {
  const backendBase = (context.env.BACKEND_API_URL || '').trim().replace(/\/+$/, '');
  const origin = new URL(context.request.url).origin;

  if (!backendBase) {
    const fallbackXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${origin}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>
  <url><loc>${origin}/courses</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>
  <url><loc>${origin}/services</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>
  <url><loc>${origin}/servers</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>
  <url><loc>${origin}/boardviews</loc><changefreq>daily</changefreq><priority>0.9</priority></url>
  <url><loc>${origin}/about</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>
  <url><loc>${origin}/contact</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>
</urlset>`;
    return new Response(fallbackXml, {
      status: 200,
      headers: { 'Content-Type': 'application/xml; charset=utf-8' },
    });
  }

  try {
    const upstream = await fetch(`${backendBase}/sitemap.xml`, {
      headers: {
        'x-forwarded-host': new URL(context.request.url).host,
        'x-forwarded-proto': 'https',
      },
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        'Content-Type':
          upstream.headers.get('content-type') || 'application/xml; charset=utf-8',
      },
    });
  } catch {
    return new Response('Failed to fetch sitemap', { status: 502 });
  }
}
