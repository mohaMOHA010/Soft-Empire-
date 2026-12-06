import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

const FIREBASE_PROJECT_ID = firebaseConfig.projectId || 'fluid-dahlia-z4cnq';
const JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

const ADMIN_EMAILS = new Set(['samehelsayed974@gmail.com']);

export interface VerifiedEdgeUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  phone: string;
  role: 'admin' | 'student';
  createdAt: string;
}

interface JwkKey {
  kid: string;
  kty: string;
  alg?: string;
  n: string;
  e: string;
}

let cachedJwks: { keys: Map<string, JwkKey>; expiresAt: number } | null = null;

function base64UrlToUint8Array(input: string): Uint8Array<ArrayBuffer> {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const base64 = padded + '='.repeat(padLen);
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlJson<T>(input: string): T | null {
  try {
    const bytes = base64UrlToUint8Array(input);
    const text = new TextDecoder().decode(bytes);
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

async function getFirebaseJwks(): Promise<Map<string, JwkKey>> {
  const now = Date.now();
  if (cachedJwks && cachedJwks.expiresAt > now) {
    return cachedJwks.keys;
  }

  const res = await fetch(JWK_URL);
  if (!res.ok) {
    throw new Error('Failed to fetch Firebase public keys');
  }

  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  const body = (await res.json()) as { keys?: JwkKey[] };
  const keyMap = new Map<string, JwkKey>();
  for (const k of body.keys ?? []) {
    if (k.kid) keyMap.set(k.kid, k);
  }

  cachedJwks = {
    keys: keyMap,
    expiresAt: now + maxAgeSec * 1000,
  };
  return keyMap;
}

function stableNumericId(uid: string): number {
  let hash = 2166136261;
  for (let i = 0; i < uid.length; i++) {
    hash ^= uid.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (Math.abs(hash) % 900000) + 1000;
}

export async function verifyFirebaseBearerToken(
  authHeader: string | null
): Promise<VerifiedEdgeUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    user_id?: string;
    email?: string;
    name?: string;
    exp?: number;
    iat?: number;
  }>(payloadB64);

  if (!header || !payload || header.alg !== 'RS256' || !header.kid) {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec
  ) {
    return null;
  }

  try {
    const jwks = await getFirebaseJwks();
    const jwk = jwks.get(header.kid);
    if (!jwk) return null;

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const dataBytes = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const sigBytes = base64UrlToUint8Array(sigB64);

    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      sigBytes,
      dataBytes as Uint8Array<ArrayBuffer>
    );
    if (!valid) return null;

    const email = (payload.email || '').trim() || `${payload.sub}@user.local`;
    const isAdmin = ADMIN_EMAILS.has(email.toLowerCase());
    const displayName =
      (payload.name || '').trim() || email.split('@')[0] || 'مستخدم';

    return {
      id: stableNumericId(payload.sub),
      uid: payload.sub,
      email,
      displayName,
      phone: '',
      role: isAdmin ? 'admin' : 'student',
      createdAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
