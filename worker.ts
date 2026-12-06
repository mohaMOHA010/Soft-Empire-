interface WorkerEnv {
  BACKEND_API_URL?: string;
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
}

function buildFallbackSitemap(origin: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${origin}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>
  <url><loc>${origin}/courses</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>
  <url><loc>${origin}/services</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>
  <url><loc>${origin}/servers</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>
  <url><loc>${origin}/boardviews</loc><changefreq>daily</changefreq><priority>0.9</priority></url>
  <url><loc>${origin}/about</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>
  <url><loc>${origin}/contact</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>
</urlset>`;
}

async function proxyToBackend(
  request: Request,
  backendBase: string,
  pathnameWithQuery: string
): Promise<Response> {
  const targetUrl = `${backendBase}${pathnameWithQuery}`;
  const headers = new Headers();
  const forwardNames = ['accept', 'authorization', 'content-type', 'user-agent'];
  for (const name of forwardNames) {
    const val = request.headers.get(name);
    if (val) headers.set(name, val);
  }

  const incomingUrl = new URL(request.url);
  headers.set('x-forwarded-host', incomingUrl.host);
  headers.set('x-forwarded-proto', 'https');

  const clientIp =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for');
  if (clientIp) {
    headers.set('x-forwarded-for', clientIp);
  }

  const method = request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';

  try {
    const upstream = await fetch(targetUrl, {
      method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
    });

    const responseHeaders = new Headers(upstream.headers);
    responseHeaders.delete('content-encoding');
    responseHeaders.delete('content-length');

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'تعذر الاتصال بالخادم الخلفي';
    return new Response(JSON.stringify({ error: message }), {
      status: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const backendBase = (env.BACKEND_API_URL || '').trim().replace(/\/+$/, '');

    if (url.pathname === '/sitemap.xml') {
      if (!backendBase) {
        return new Response(buildFallbackSitemap(url.origin), {
          status: 200,
          headers: { 'Content-Type': 'application/xml; charset=utf-8' },
        });
      }
      return proxyToBackend(request, backendBase, '/sitemap.xml');
    }

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      if (!backendBase) {
        return new Response(
          JSON.stringify({
            error:
              'BACKEND_API_URL غير مضبوط في متغيرات البيئة على Cloudflare.',
          }),
          {
            status: 503,
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
          }
        );
      }
      return proxyToBackend(
        request,
        backendBase,
        `${url.pathname}${url.search}`
      );
    }

    return env.ASSETS.fetch(request);
  },
};
