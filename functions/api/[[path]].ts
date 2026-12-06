interface CfEnv {
  BACKEND_API_URL?: string;
}

interface PagesFunctionContext {
  request: Request;
  env: CfEnv;
}

export async function onRequest(context: PagesFunctionContext): Promise<Response> {
  const backendBase = (context.env.BACKEND_API_URL || '').trim().replace(/\/+$/, '');
  if (!backendBase) {
    return new Response(
      JSON.stringify({
        error:
          'BACKEND_API_URL غير مضبوط في إعدادات متغيرات البيئة على Cloudflare Pages.',
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }
    );
  }

  const incomingUrl = new URL(context.request.url);
  const targetUrl = `${backendBase}${incomingUrl.pathname}${incomingUrl.search}`;

  const headers = new Headers();
  const forwardNames = [
    'accept',
    'authorization',
    'content-type',
    'user-agent',
  ];
  for (const name of forwardNames) {
    const val = context.request.headers.get(name);
    if (val) headers.set(name, val);
  }

  const clientIp =
    context.request.headers.get('cf-connecting-ip') ||
    context.request.headers.get('x-forwarded-for');
  if (clientIp) {
    headers.set('x-forwarded-for', clientIp);
  }

  const method = context.request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';

  try {
    const upstream = await fetch(targetUrl, {
      method,
      headers,
      body: hasBody ? context.request.body : undefined,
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
