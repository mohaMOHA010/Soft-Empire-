import { handleStandaloneApi } from './src/worker/standaloneApi.ts';
import type { D1Database } from './src/worker/authD1.ts';

interface WorkerEnv {
  DB?: D1Database;
  ADMIN_SETUP_TOKEN?: string;
  APP_URL?: string;
  BACKEND_API_URL?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
}

interface WorkerExecutionContext {
  waitUntil?(promise: Promise<unknown>): void;
}

async function proxyToBackend(
  request: Request,
  backendBase: string,
  pathnameWithQuery: string
): Promise<Response> {
  const targetUrl = `${backendBase}${pathnameWithQuery}`;
  const headers = new Headers();
  const forwardNames = [
    'accept',
    'authorization',
    'content-type',
    'cookie',
    'origin',
    'user-agent',
  ];
  for (const name of forwardNames) {
    const val = request.headers.get(name);
    if (val) headers.set(name, val);
  }

  const incomingUrl = new URL(request.url);
  headers.set('x-forwarded-host', incomingUrl.host);
  headers.set('x-forwarded-proto', incomingUrl.protocol.replace(':', '') || 'https');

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
  async fetch(
    request: Request,
    env: WorkerEnv,
    ctx?: WorkerExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);
    const backendBase = (env.BACKEND_API_URL || '').trim().replace(/\/+$/, '');

    if (
      url.pathname === '/sitemap.xml' ||
      url.pathname === '/robots.txt' ||
      url.pathname === '/api' ||
      url.pathname.startsWith('/api/')
    ) {
      if (backendBase) {
        return proxyToBackend(
          request,
          backendBase,
          `${url.pathname}${url.search}`
        );
      }
      try {
        return await handleStandaloneApi(request, env.ASSETS, env, ctx);
      } catch (err: unknown) {
        const detail = err instanceof Error ? err.message : String(err);
        console.error('[worker] Unhandled API exception:', err);
        return new Response(
          JSON.stringify({
            error: 'حدث خطأ غير متوقع في الخادم',
            detail,
          }),
          {
            status: 500,
            headers: {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'no-store',
            },
          }
        );
      }
    }

    const assetResponse = await env.ASSETS.fetch(request);
    const noIndex =
      url.pathname.startsWith('/photo-test/') ||
      url.pathname.startsWith('/api/diag/');
    const contentType = assetResponse.headers.get('content-type') || '';
    if (!contentType.includes('text/html')) {
      return assetResponse;
    }
    // HTML must never be cached: the SPA shell points at a hashed bundle, so a
    // stale copy silently keeps a browser on an old build.
    const htmlHeaders = new Headers(assetResponse.headers);
    htmlHeaders.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    if (noIndex) htmlHeaders.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    htmlHeaders.delete('ETag');
    htmlHeaders.delete('Last-Modified');
    htmlHeaders.delete('Expires');
    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers: htmlHeaders,
    });
  },
};

