export class ApiError extends Error {
  status: number;
  data: Record<string, unknown> | null;

  constructor(message: string, status: number, data: Record<string, unknown> | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

const rawApiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';
export const API_BASE_URL = rawApiBase.trim().replace(/\/+$/, '');

export function resolveApiUrl(url: string): string {
  if (!url || /^https?:\/\//i.test(url) || !API_BASE_URL) {
    return url;
  }
  if (url.startsWith('/api/') || url === '/api' || url === '/sitemap.xml') {
    return `${API_BASE_URL}${url}`;
  }
  return url;
}

export async function apiRequest<T>(
  url: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(resolveApiUrl(url), {
      method: options.method || 'GET',
      headers,
      credentials: 'include',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const data = (res.headers.get('content-type') || '').includes('application/json')
      ? await res.json()
      : null;

    if (!res.ok) {
      throw new ApiError(
        data?.error || 'حدث خطأ أثناء الاتصال بالخادم',
        res.status,
        data
      );
    }

    return data as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError(
        'انتهت مهلة الاتصال بالخادم (15 ثانية). جرّب تاني.',
        0,
        null
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
