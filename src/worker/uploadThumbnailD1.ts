import {
  type AuthD1Env,
  authenticateD1Session,
  buildAuditStatement,
  getClientIp,
  getUserAgent,
  jsonResp,
  permissionsFor,
  verifySameOrigin,
} from './authD1';

const UPLOAD_PATH = '/api/admin/upload-thumbnail';
const CATBOX_UPLOAD_URL = 'https://catbox.moe/user/api.php';
const MAX_THUMBNAIL_BYTES = 300 * 1024; // 300 KB
const MAX_MULTIPART_CONTENT_LENGTH = 512 * 1024; // early guard before buffering body
const CATBOX_TIMEOUT_MS = 15000;

const ALLOWED_VIDEO_MANAGE_PERMISSIONS = [
  'maintenance.manage',
  'vulnerabilities.manage',
  'site_videos.manage',
  'isp_videos.manage',
] as const;

const ALLOWED_CATBOX_HOSTS = new Set(['files.catbox.moe', 'catbox.moe']);
const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

interface DetectedImageFormat {
  mime: 'image/png' | 'image/jpeg' | 'image/webp';
  ext: 'png' | 'jpg' | 'webp';
}

function detectImageFormatFromBytes(bytes: Uint8Array): DetectedImageFormat | null {
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }

  // JPEG: FF D8 FF
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }

  // WebP: "RIFF" (0..3) + "WEBP" (8..11)
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }

  return null;
}

function validateCatboxHttpsUrl(rawText: string): URL | null {
  const trimmed = rawText.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  if (!ALLOWED_CATBOX_HOSTS.has(parsed.hostname.toLowerCase())) return null;
  if (!parsed.pathname || parsed.pathname === '/') return null;
  if (!/\.(png|jpe?g|webp)$/i.test(parsed.pathname)) return null;
  return parsed;
}

export async function handleThumbnailUploadApi(
  request: Request,
  env?: AuthD1Env
): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== UPLOAD_PATH && url.pathname !== `${UPLOAD_PATH}/`) {
    return null;
  }

  if (request.method.toUpperCase() !== 'POST') {
    return jsonResp({ error: 'Method not allowed' }, 405);
  }

  if (!verifySameOrigin(request, env)) {
    return jsonResp({ error: 'طلب غير مصرح به: مصدر الطلب غير مطابق للموقع' }, 403);
  }

  const authSession = await authenticateD1Session(request, env);
  if (!authSession) {
    if (!env?.DB) {
      return jsonResp({ error: 'قاعدة البيانات مش مربوطة', dbConfigured: false }, 503);
    }
    return jsonResp({ error: 'يجب تسجيل الدخول للمتابعة' }, 401);
  }

  const actor = authSession.user;
  if (actor.role !== 'admin') {
    const perms = await permissionsFor(env!.DB!, actor);
    const hasAnyVideoManage = ALLOWED_VIDEO_MANAGE_PERMISSIONS.some((key) =>
      perms.has(key)
    );
    if (!hasAnyVideoManage) {
      return jsonResp(
        { error: 'مالكش صلاحية لرفع صور مصغرة للفيديوهات' },
        403
      );
    }
  }

  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('multipart/form-data')) {
    return jsonResp(
      { error: 'صيغة الطلب غير مدعومة. أرسل الصورة كـ multipart/form-data.' },
      400
    );
  }

  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > MAX_MULTIPART_CONTENT_LENGTH) {
      return jsonResp(
        { error: 'حجم الصورة يتجاوز الحد الأقصى المسموح به (300 كيلوبايت).' },
        413
      );
    }
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResp({ error: 'تعذر قراءة بيانات الصورة المرسلة.' }, 400);
  }

  const entry = formData.get('file');
  if (!entry || typeof entry === 'string') {
    return jsonResp({ error: 'لم يتم إرفاق ملف صورة.' }, 400);
  }

  const declaredType = (entry.type || '').trim().toLowerCase();
  if (declaredType && !ALLOWED_MIME_TYPES.has(declaredType)) {
    return jsonResp(
      { error: 'نوع الملف غير مدعوم. المسموح: PNG أو JPEG أو WebP فقط.' },
      400
    );
  }

  if (entry.size <= 0) {
    return jsonResp({ error: 'ملف الصورة فارغ.' }, 400);
  }
  if (entry.size > MAX_THUMBNAIL_BYTES) {
    return jsonResp(
      { error: 'حجم الصورة يتجاوز الحد الأقصى المسموح به (300 كيلوبايت).' },
      413
    );
  }

  const bytes = new Uint8Array(await entry.arrayBuffer());
  if (bytes.byteLength === 0) {
    return jsonResp({ error: 'ملف الصورة فارغ.' }, 400);
  }
  if (bytes.byteLength > MAX_THUMBNAIL_BYTES) {
    return jsonResp(
      { error: 'حجم الصورة يتجاوز الحد الأقصى المسموح به (300 كيلوبايت).' },
      413
    );
  }

  const detected = detectImageFormatFromBytes(bytes);
  if (!detected) {
    return jsonResp(
      { error: 'الملف المرسل ليس صورة صالحة بصيغة PNG أو JPEG أو WebP.' },
      400
    );
  }

  if (declaredType && declaredType !== detected.mime) {
    return jsonResp(
      { error: 'نوع الصورة المعلن لا يطابق محتوى الملف الفعلي.' },
      400
    );
  }

  const catboxForm = new FormData();
  catboxForm.set('reqtype', 'fileupload');
  catboxForm.set(
    'fileToUpload',
    new Blob([bytes], { type: detected.mime }),
    `thumbnail.${detected.ext}`
  );

  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(CATBOX_UPLOAD_URL, {
      method: 'POST',
      body: catboxForm,
      signal: AbortSignal.timeout(CATBOX_TIMEOUT_MS),
    });
  } catch (err) {
    const isTimeout =
      err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return jsonResp(
      {
        error: isTimeout
          ? 'انتهت مهلة الاتصال بخدمة رفع الصور. حاول مرة أخرى.'
          : 'تعذر الاتصال بخدمة رفع الصور حالياً. حاول مرة أخرى.',
      },
      502
    );
  }

  if (!upstreamRes.ok) {
    return jsonResp(
      { error: 'خدمة رفع الصور رفضت الملف أو غير متاحة حالياً.' },
      502
    );
  }

  const rawBody = await upstreamRes.text().catch(() => '');
  const safeUrl = validateCatboxHttpsUrl(rawBody);
  if (!safeUrl) {
    return jsonResp(
      { error: 'الرابط الراجع من خدمة رفع الصور غير صالح أو غير آمن.' },
      502
    );
  }

  const finalUrl = safeUrl.toString();

  if (env?.DB) {
    try {
      await buildAuditStatement(env.DB, {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: 'thumbnail.upload',
        targetType: 'thumbnail',
        targetId: safeUrl.pathname.slice(0, 160),
        details: {
          url: finalUrl,
          bytes: bytes.byteLength,
          mime: detected.mime,
        },
        ip: getClientIp(request),
        userAgent: getUserAgent(request),
      }).run();
    } catch {
      // Do not fail a completed upload if audit insertion fails
    }
  }

  return jsonResp({ url: finalUrl }, 200);
}
