import React, { useRef, useState } from 'react';
import { Loader2, Upload, X } from 'lucide-react';
import { isSafeHttpUrl } from '../../../lib/youtube';

const CATBOX_UPLOAD_URL = 'https://catbox.moe/user/api.php';
const MAX_RAW_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_UPLOAD_BYTES = 300 * 1024; // 300 KB
const TARGET_WIDTH = 1200;
const TARGET_HEIGHT = 675;
const WEBP_QUALITY = 0.85;
const ALLOWED_INPUT_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

interface ThumbnailUploadControlProps {
  inputId: string;
  label?: string;
  placeholder?: string;
  value: string;
  onChange: (nextUrl: string) => void;
  previewFallbackUrl?: string;
  error?: string;
  disabled?: boolean;
  onUploadingChange?: (uploading: boolean) => void;
}

function isSafePreviewSrc(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  return isSafeHttpUrl(trimmed) ? trimmed : '';
}

function validateCatboxFileUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  if (!trimmed.startsWith('https://files.catbox.moe/')) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.hostname.toLowerCase() !== 'files.catbox.moe') return null;
    if (!parsed.pathname || parsed.pathname === '/') return null;
    if (!/\.(png|jpe?g|webp)$/i.test(parsed.pathname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

async function decodeImageDimensionsAndDraw(
  file: File
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = TARGET_WIDTH;
  canvas.height = TARGET_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('المتصفح لا يدعم معالجة الصور حالياً.');
  }

  const drawCover = (source: CanvasImageSource, srcW: number, srcH: number) => {
    if (!srcW || !srcH) {
      throw new Error('أبعاد الصورة غير صالحة.');
    }
    const targetRatio = TARGET_WIDTH / TARGET_HEIGHT;
    const srcRatio = srcW / srcH;

    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;

    if (srcRatio > targetRatio) {
      sw = Math.round(srcH * targetRatio);
      sx = Math.round((srcW - sw) / 2);
    } else if (srcRatio < targetRatio) {
      sh = Math.round(srcW / targetRatio);
      sy = Math.round((srcH - sh) / 2);
    }

    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, TARGET_WIDTH, TARGET_HEIGHT);
  };

  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    try {
      drawCover(bitmap, bitmap.width, bitmap.height);
      return canvas;
    } finally {
      bitmap.close();
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر قراءة ملف الصورة المختار.'));
      el.src = objectUrl;
    });
    drawCover(img, img.naturalWidth, img.naturalHeight);
    return canvas;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function convertToCoverWebp(file: File): Promise<Blob> {
  const canvas = await decodeImageDimensionsAndDraw(file);
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/webp', WEBP_QUALITY);
  });
  if (!blob) {
    throw new Error('تعذر تحويل الصورة إلى صيغة WebP.');
  }
  if (blob.type !== 'image/webp') {
    throw new Error('متصفحك لا يدعم تصدير الصور بصيغة WebP. جرّب Chrome أو Edge أو Firefox.');
  }
  return blob;
}

export function ThumbnailUploadControl({
  inputId,
  label = 'رابط الصورة المصغرة (اختياري)',
  placeholder = 'يُجلب تلقائياً عند توفره أو ارفع صورة',
  value,
  onChange,
  previewFallbackUrl = '',
  error,
  disabled = false,
  onUploadingChange,
}: ThumbnailUploadControlProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);

  const setBusy = (next: boolean) => {
    setUploading(next);
    onUploadingChange?.(next);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input so choosing the same file again still triggers onChange
    e.target.value = '';
    if (!file || disabled || uploading) return;

    setUploadError(null);

    const fileType = (file.type || '').trim().toLowerCase();
    if (!ALLOWED_INPUT_TYPES.has(fileType)) {
      setUploadError('يرجى اختيار صورة بصيغة PNG أو JPEG أو WebP فقط.');
      return;
    }

    if (file.size <= 0) {
      setUploadError('ملف الصورة المختار فارغ.');
      return;
    }

    if (file.size > MAX_RAW_BYTES) {
      setUploadError('حجم الصورة المختارة يتجاوز الحد الأقصى قبل الضغط (5 ميجابايت).');
      return;
    }

    setBusy(true);
    try {
      const webpBlob = await convertToCoverWebp(file);
      if (webpBlob.size > MAX_UPLOAD_BYTES) {
        const kb = Math.ceil(webpBlob.size / 1024);
        setUploadError(
          `حجم الصورة بعد التحويل (${kb} كيلوبايت) أكبر من الحد المسموح (300 كيلوبايت). جرّب صورة أبسط أو أقل تفاصيلاً.`
        );
        return;
      }

      const formData = new FormData();
      formData.append('reqtype', 'fileupload');
      formData.append('fileToUpload', webpBlob, 'thumbnail.webp');

      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 20000);
      let res: Response;
      try {
        res = await fetch(CATBOX_UPLOAD_URL, {
          method: 'POST',
          body: formData,
          signal: controller.signal,
        });
      } finally {
        window.clearTimeout(timer);
      }

      const rawText = await res.text().catch(() => '');

      if (!res.ok) {
        const detail = rawText.trim().slice(0, 120);
        setUploadError(
          detail
            ? `فشل رفع الصورة إلى Catbox (HTTP ${res.status}): ${detail}`
            : `فشل رفع الصورة إلى Catbox (HTTP ${res.status}). حاول مرة أخرى.`
        );
        return;
      }

      const safeUrl = validateCatboxFileUrl(rawText);
      if (!safeUrl) {
        setUploadError(
          'الرابط الراجع من Catbox غير متوقع أو غير صالح. لم يتم تغيير رابط الصورة.'
        );
        return;
      }

      setPreviewFailed(false);
      onChange(safeUrl);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setUploadError('انتهت مهلة رفع الصورة. تحقق من الاتصال وحاول مرة أخرى.');
      } else if (err instanceof TypeError) {
        setUploadError('تعذر الاتصال بخدمة Catbox من المتصفح (مشكلة شبكة أو حظر CORS).');
      } else {
        setUploadError(
          err instanceof Error && err.message
            ? err.message
            : 'تعذر معالجة أو رفع الصورة. حاول مرة أخرى.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const previewSrc = isSafePreviewSrc(value) || isSafePreviewSrc(previewFallbackUrl);
  const showPreview = Boolean(previewSrc) && !previewFailed;

  return (
    <div className="space-y-2 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="block text-xs font-bold text-[var(--text-muted)]"
        >
          {label}
        </label>
        <span className="text-[11px] text-[var(--text-faint)]">
          PNG / JPEG / WebP · حتى 5MB (يُحوَّل لـ 1200×675 WebP أقل من 300KB)
        </span>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
        <input
          id={inputId}
          type="text"
          dir="ltr"
          disabled={disabled || uploading}
          value={value}
          onChange={(e) => {
            setUploadError(null);
            setPreviewFailed(false);
            onChange(e.target.value);
          }}
          aria-invalid={Boolean(error || uploadError)}
          placeholder={placeholder}
          className={`min-h-[42px] flex-1 rounded-xl border bg-[var(--surface-muted)] px-4 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:outline-none disabled:opacity-60 ${
            error || uploadError
              ? 'border-[var(--danger)] focus:border-[var(--danger)]'
              : 'border-[var(--border)] focus:border-[var(--brand)]'
          }`}
        />

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => void handleFileSelected(e)}
          aria-hidden="true"
          tabIndex={-1}
        />

        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex min-h-[42px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] disabled:cursor-not-allowed disabled:opacity-55"
        >
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-[var(--link-and-active)]" />
              <span>جاري الرفع...</span>
            </>
          ) : (
            <>
              <Upload className="h-4 w-4 text-[var(--link-and-active)]" />
              <span>ارفع صورة</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <p className="text-xs font-semibold text-[var(--danger)]" role="alert">
          {error}
        </p>
      )}
      {uploadError && (
        <p className="text-xs font-semibold text-[var(--danger)]" role="alert">
          {uploadError}
        </p>
      )}

      {showPreview && (
        <div className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2.5">
          <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]">
            <img
              src={previewSrc}
              alt="معاينة الصورة المصغرة"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
              onError={() => setPreviewFailed(true)}
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1 text-xs">
            <p className="font-bold text-[var(--ink)]">
              {value.trim() ? 'معاينة الصورة المصغرة المخصصة' : 'معاينة الصورة التلقائية'}
            </p>
            <p
              className="truncate font-mono text-[11px] text-[var(--text-faint)]"
              dir="ltr"
            >
              {previewSrc}
            </p>
          </div>
          {value.trim() && (
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => {
                setUploadError(null);
                setPreviewFailed(false);
                onChange('');
              }}
              title="مسح رابط الصورة المخصصة"
              aria-label="مسح رابط الصورة المخصصة"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--danger)] hover:text-[var(--danger)] disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
