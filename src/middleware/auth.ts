import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/users.ts';
import {
  type AuthD1Env,
  type AuthUserRecord,
  type D1Database,
  authenticateD1Session,
  recordAuditLog,
  requirePermission,
  toNumericBridgeId,
  verifySameOrigin,
} from '../worker/authD1.ts';

export interface AuthRequest extends ExpressRequest {
  user?: DecodedIdToken;
  d1User?: AuthUserRecord;
  dbUser?: {
    id: number;
    uid: string;
    email: string;
    displayName: string;
    phone: string;
    role: string;
  };
}

export function getNodeAuthEnv(): AuthD1Env {
  return {
    DB: (globalThis as { __SOFT_EMPIRE_D1__?: D1Database }).__SOFT_EMPIRE_D1__,
    ADMIN_SETUP_TOKEN: process.env.ADMIN_SETUP_TOKEN,
    APP_URL: process.env.APP_URL,
  };
}

export function expressToWebRequest(req: ExpressRequest): Request {
  const proto =
    (typeof req.headers['x-forwarded-proto'] === 'string'
      ? req.headers['x-forwarded-proto'].split(',')[0].trim()
      : '') ||
    req.protocol ||
    'http';
  const host =
    (typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : '') ||
    req.get('host') ||
    'localhost:3000';
  const url = `${proto}://${host}${req.originalUrl}`;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (Array.isArray(v)) {
      for (const item of v) headers.append(k, item);
    } else if (typeof v === 'string') {
      headers.set(k, v);
    }
  }
  const method = req.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';
  const body =
    hasBody && req.body !== undefined
      ? typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body)
      : undefined;
  return new Request(url, { method, headers, body });
}

export async function sendWebResponse(
  res: ExpressResponse,
  webRes: Response
): Promise<void> {
  res.status(webRes.status);
  const headersWithCookie = webRes.headers as unknown as {
    getSetCookie?: () => string[];
  };
  const setCookies =
    typeof headersWithCookie.getSetCookie === 'function'
      ? headersWithCookie.getSetCookie()
      : [];
  if (setCookies.length > 0) {
    res.setHeader('Set-Cookie', setCookies);
  }
  webRes.headers.forEach((value, key) => {
    if (key.toLowerCase() === 'set-cookie') return;
    res.setHeader(key, value);
  });
  const text = await webRes.text();
  res.send(text);
}

export async function auditExpressAction(
  req: AuthRequest,
  action: string,
  targetType: string,
  targetId: string,
  details?: Record<string, unknown>
): Promise<void> {
  const env = getNodeAuthEnv();
  if (!env.DB || !req.d1User) return;
  await recordAuditLog(env, expressToWebRequest(req), {
    actorUserId: req.d1User.id,
    actorEmail: req.d1User.email,
    action,
    targetType,
    targetId,
    details,
  });
}

export const requireAuth = async (
  req: AuthRequest,
  res: ExpressResponse,
  next: NextFunction
) => {
  const env = getNodeAuthEnv();
  if (env.DB) {
    const webReq = expressToWebRequest(req);
    const d1Session = await authenticateD1Session(webReq, env);
    if (d1Session) {
      const method = req.method.toUpperCase();
      if (method !== 'GET' && method !== 'HEAD' && !verifySameOrigin(webReq, env)) {
        return res
          .status(403)
          .json({ error: 'طلب غير مصرح به: مصدر الطلب غير مطابق للموقع' });
      }
      req.d1User = d1Session.user;
      req.dbUser = {
        id: toNumericBridgeId(d1Session.user.id),
        uid: `d1:${d1Session.user.id}`,
        email: d1Session.user.email,
        displayName: d1Session.user.name,
        phone: '',
        role: d1Session.user.role,
      };
      return next();
    }
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'غير مصرح: يرجى تسجيل الدخول أولاً' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    const dbUser = await getOrCreateUser(
      decodedToken.uid,
      decodedToken.email || '',
      decodedToken.name || ''
    );
    req.dbUser = dbUser;
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'جلسة الدخول غير صالحة أو منتهية' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: ExpressResponse,
  next: NextFunction
) => {
  const env = getNodeAuthEnv();
  if (env.DB) {
    const d1Session = await authenticateD1Session(expressToWebRequest(req), env);
    if (d1Session) {
      req.d1User = d1Session.user;
      req.dbUser = {
        id: toNumericBridgeId(d1Session.user.id),
        uid: `d1:${d1Session.user.id}`,
        email: d1Session.user.email,
        displayName: d1Session.user.name,
        phone: '',
        role: d1Session.user.role,
      };
      return next();
    }
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    const dbUser = await getOrCreateUser(
      decodedToken.uid,
      decodedToken.email || '',
      decodedToken.name || ''
    );
    req.dbUser = dbUser;
  } catch {
    // Ignore invalid optional token
  }
  next();
};

export const requireAdmin = async (
  req: AuthRequest,
  res: ExpressResponse,
  next: NextFunction
) => {
  if (!req.dbUser || req.dbUser.role !== 'admin') {
    return res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة لإتمام هذه العملية' });
  }
  next();
};

export const requirePermissionAny = (...allowedKeys: string[]) => {
  return async (req: AuthRequest, res: ExpressResponse, next: NextFunction) => {
    const env = getNodeAuthEnv();
    if (env.DB) {
      let lastFailResponse: Response | null = null;
      for (const key of allowedKeys) {
        const result = await requirePermission(env, req.d1User ?? null, key);
        if (result.ok) {
          return next();
        }
        lastFailResponse = result.response;
      }
      if (lastFailResponse) {
        await sendWebResponse(res, lastFailResponse);
        return;
      }
      return res.status(403).json({ error: 'مالكش صلاحية لتنفيذ الإجراء ده' });
    }
    return requireAdmin(req, res, next);
  };
};
