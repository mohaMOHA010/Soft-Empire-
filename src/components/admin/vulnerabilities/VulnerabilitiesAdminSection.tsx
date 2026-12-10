import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, Edit3, Plus, Trash2, Video, X } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { apiRequest } from '../../../lib/api';

interface AdminVulnerabilityVideo {
  id: string;
  title: string;
  durationSeconds: number;
  publishedOn: string;
  thumbnailUrl: string;
  isShort: boolean;
  category: string;
  brand: string;
  kind: string;
  lang: string;
  tags: string[];
  isPublished: boolean;
}

const BRAND_OPTIONS = [
  { value: 'samsung', label: 'سامسونج (Samsung)' },
  { value: 'oppo', label: 'أوبو (OPPO)' },
  { value: 'huawei', label: 'هواوي (Huawei)' },
  { value: 'vivo', label: 'فيفو (Vivo)' },
  { value: 'xiaomi', label: 'شاومي (Xiaomi)' },
  { value: 'realme', label: 'ريلمي (Realme)' },
  { value: 'infinix', label: 'إنفينكس (Infinix)' },
  { value: 'sony', label: 'سوني (Sony)' },
  { value: 'apple', label: 'أبل (Apple)' },
  { value: 'generic', label: 'أخرى (Generic)' },
];

const CATEGORY_OPTIONS = [
  { value: 'android', label: 'أندرويد (Android)' },
  { value: 'ios', label: 'آيفون (iOS)' },
  { value: 'multi', label: 'متعدد (Multi)' },
];

const KIND_OPTIONS = [
  { value: 'frp_bypass', label: 'تجاوز حماية جوجل (FRP Bypass)' },
  { value: 'unlock_tool', label: 'أدوات فك القفل (Unlock Tool)' },
  { value: 'account_lock', label: 'قفل الحساب (Account Lock)' },
  { value: 'activation_lock', label: 'قفل التنشيط (Activation Lock)' },
];

const LANG_OPTIONS = [
  { value: 'ar', label: 'عربي' },
  { value: 'en', label: 'إنجليزي' },
  { value: 'es', label: 'إسباني' },
  { value: 'other', label: 'أخرى' },
];

const BRAND_DISPLAY: Record<string, string> = {
  samsung: 'سامسونج',
  oppo: 'أوبو',
  huawei: 'هواوي',
  vivo: 'فيفو',
  xiaomi: 'شاومي',
  realme: 'ريلمي',
  infinix: 'إنفينكس',
  sony: 'سوني',
  apple: 'أبل',
  generic: 'أخرى',
};

const CATEGORY_DISPLAY: Record<string, string> = {
  android: 'أندرويد',
  ios: 'آيفون',
  multi: 'متعدد',
};

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function createInitialFormState() {
  return {
    youtubeUrl: '',
    title: '',
    brand: 'generic',
    category: 'android',
    kind: 'frp_bypass',
    isShort: false,
    lang: 'ar',
    tagsText: '',
    publishedOn: getTodayDateString(),
    isPublished: true,
  };
}

export function VulnerabilitiesAdminSection() {
  const { getToken } = useAuth();
  const { showToast } = useToast();

  const [videos, setVideos] = useState<AdminVulnerabilityVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [extraOptionsOpen, setExtraOptionsOpen] = useState(false);
  const [isShortTouched, setIsShortTouched] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(createInitialFormState);

  const [confirmDeleteVideo, setConfirmDeleteVideo] =
    useState<AdminVulnerabilityVideo | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadVideos = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const res = await apiRequest<{ videos: AdminVulnerabilityVideo[] }>(
        '/api/admin/vulnerabilities',
        { token }
      );
      setVideos(Array.isArray(res?.videos) ? res.videos : []);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر تحميل قائمة فيديوهات الثغرات'
      );
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadVideos();
  }, [loadVideos]);

  const openAddForm = () => {
    setEditingId(null);
    setForm(createInitialFormState());
    setExtraOptionsOpen(false);
    setIsShortTouched(false);
    setFormOpen(true);
    setError(null);
  };

  const openEditForm = (video: AdminVulnerabilityVideo) => {
    setEditingId(video.id);
    setForm({
      youtubeUrl: video.isShort
        ? `https://www.youtube.com/shorts/${video.id}`
        : `https://www.youtube.com/watch?v=${video.id}`,
      title: video.title,
      brand: video.brand || 'generic',
      category: video.category || 'android',
      kind: video.kind || 'frp_bypass',
      isShort: Boolean(video.isShort),
      lang: video.lang || 'ar',
      tagsText: Array.isArray(video.tags) ? video.tags.join(', ') : '',
      publishedOn: video.publishedOn || getTodayDateString(),
      isPublished: Boolean(video.isPublished),
    });
    setExtraOptionsOpen(false);
    setIsShortTouched(false);
    setFormOpen(true);
    setError(null);
  };

  const closeForm = () => {
    setFormOpen(false);
    setExtraOptionsOpen(false);
    setIsShortTouched(false);
    setEditingId(null);
    setForm(createInitialFormState());
  };

  const handleYoutubeUrlChange = (value: string) => {
    const looksLikeShort = /\/shorts\//i.test(value);
    setForm((prev) => ({
      ...prev,
      youtubeUrl: value,
      isShort: isShortTouched ? prev.isShort : looksLikeShort,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const token = await getToken();
      const tags = form.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      if (editingId) {
        await apiRequest(`/api/admin/vulnerabilities/${encodeURIComponent(editingId)}`, {
          method: 'PATCH',
          token,
          body: {
            youtubeUrl: form.youtubeUrl,
            title: form.title,
            brand: form.brand || 'generic',
            category: form.category || 'android',
            kind: form.kind || 'frp_bypass',
            isShort: form.isShort,
            lang: form.lang || 'ar',
            tags,
            publishedOn: form.publishedOn || getTodayDateString(),
            isPublished: form.isPublished,
          },
        });
        showToast('تم تحديث الفيديو بنجاح.', 'success');
      } else {
        await apiRequest('/api/admin/vulnerabilities', {
          method: 'POST',
          token,
          body: {
            youtubeUrl: form.youtubeUrl,
            title: form.title,
            brand: form.brand,
            category: form.category,
            kind: form.kind,
            isShort: form.isShort,
            lang: form.lang,
            tags,
            publishedOn: form.publishedOn,
            isPublished: form.isPublished,
          },
        });
        showToast('تم إضافة الفيديو بنجاح.', 'success');
      }

      closeForm();
      await loadVideos();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر حفظ الفيديو';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteVideo) return;
    setDeleting(true);
    try {
      const token = await getToken();
      await apiRequest(
        `/api/admin/vulnerabilities/${encodeURIComponent(confirmDeleteVideo.id)}`,
        {
          method: 'DELETE',
          token,
        }
      );
      showToast('تم حذف الفيديو بنجاح.', 'success');
      if (editingId === confirmDeleteVideo.id) {
        closeForm();
      }
      setConfirmDeleteVideo(null);
      await loadVideos();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر حذف الفيديو';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="glass-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2F6BFF]/15 text-cyan-300 border border-[#2F6BFF]/30">
            <Video className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-white">
              إدارة فيديوهات الثغرات ({videos.length})
            </h2>
            <p className="text-xs text-slate-400">
              إضافة وتعديل وحذف فيديوهات مكتبة الثغرات وحالة نشرها
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={formOpen && !editingId ? closeForm : openAddForm}
          className="cursor-pointer inline-flex items-center justify-center gap-2 rounded-xl bg-[#2F6BFF] px-5 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#2459DF] transition-colors shrink-0"
        >
          {formOpen && !editingId ? (
            <>
              <X className="h-4 w-4" />
              <span>إغلاق الفورم</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              <span>إضافة فيديو</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Add / Edit Video Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="glass-card rounded-2xl p-6 space-y-4 border border-sky-400/25"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
            <h3 className="text-base font-extrabold text-white">
              {editingId ? 'تعديل الفيديو' : 'إضافة فيديو جديد'}
            </h3>
            <button
              type="button"
              onClick={closeForm}
              className="cursor-pointer rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
              aria-label="إغلاق"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-300">
              لينك يوتيوب
            </label>
            <input
              type="text"
              dir="ltr"
              required
              value={form.youtubeUrl}
              onChange={(e) => handleYoutubeUrlChange(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... أو youtu.be/..."
              className="w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 px-4 py-2.5 text-sm text-white"
            />
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => setExtraOptionsOpen((prev) => !prev)}
              aria-expanded={extraOptionsOpen}
              className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-sky-400/20 bg-[#0A0E1A]/60 px-4 py-2 text-xs font-bold text-cyan-300 hover:border-cyan-400/40 hover:text-white transition-colors"
            >
              <span>خيارات إضافية</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-200 ${
                  extraOptionsOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          {extraOptionsOpen && (
            <div className="space-y-4 rounded-xl border border-slate-800/80 bg-[#0A0E1A]/40 p-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-300">
                    العنوان
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, title: e.target.value }))
                    }
                    placeholder="اختياري — يُجلب تلقائياً من يوتيوب لو فاضي"
                    className="w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 px-4 py-2.5 text-sm text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300">
                    الماركة
                  </label>
                  <select
                    value={form.brand}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, brand: e.target.value }))
                    }
                    className="w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 px-4 py-2.5 text-sm text-white"
                  >
                    {BRAND_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300">
                    التصنيف
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, category: e.target.value }))
                    }
                    className="w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 px-4 py-2.5 text-sm text-white"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300">
                    النوع
                  </label>
                  <select
                    value={form.kind}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, kind: e.target.value }))
                    }
                    className="w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 px-4 py-2.5 text-sm text-white"
                  >
                    {KIND_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300">
                    اللغة
                  </label>
                  <select
                    value={form.lang}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, lang: e.target.value }))
                    }
                    className="w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 px-4 py-2.5 text-sm text-white"
                  >
                    {LANG_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300">
                    تاجات مفصولة بفاصلة
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={form.tagsText}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, tagsText: e.target.value }))
                    }
                    placeholder="samsung, android, frp_bypass, android 15"
                    className="w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 px-4 py-2.5 text-sm text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300">
                    التاريخ
                  </label>
                  <input
                    type="date"
                    dir="ltr"
                    value={form.publishedOn}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, publishedOn: e.target.value }))
                    }
                    className="w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 px-4 py-2.5 text-sm text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-200">
                  <input
                    type="checkbox"
                    checked={form.isPublished}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, isPublished: e.target.checked }))
                    }
                  />
                  <span>منشور</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
                  <input
                    type="checkbox"
                    checked={form.isShort}
                    onChange={(e) => {
                      setIsShortTouched(true);
                      setForm((p) => ({ ...p, isShort: e.target.checked }));
                    }}
                  />
                  <span>فيديو قصير (YouTube Short)</span>
                </label>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-xl bg-[#2F6BFF] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#2459DF] disabled:opacity-60"
            >
              {saving
                ? 'جاري الحفظ...'
                : editingId
                  ? 'حفظ التعديل'
                  : 'إضافة الفيديو'}
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="cursor-pointer rounded-xl border border-slate-700 px-5 py-2.5 text-sm text-slate-300 hover:text-white"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* Videos Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">
            جاري تحميل فيديوهات الثغرات...
          </div>
        ) : videos.length === 0 ? (
          <div className="p-10 text-center text-slate-400">
            لا توجد فيديوهات مضافة في مكتبة الثغرات حتى الآن.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-800/80 bg-[#0A0E1A]/60 text-xs text-slate-400">
                <tr>
                  <th className="px-4 py-3.5 font-bold">العنوان</th>
                  <th className="px-4 py-3.5 font-bold whitespace-nowrap">الماركة</th>
                  <th className="px-4 py-3.5 font-bold whitespace-nowrap">التصنيف</th>
                  <th className="px-4 py-3.5 font-bold whitespace-nowrap">التاريخ</th>
                  <th className="px-4 py-3.5 font-bold whitespace-nowrap">الحالة</th>
                  <th className="px-4 py-3.5 font-bold whitespace-nowrap">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {videos.map((video) => (
                  <tr
                    key={video.id}
                    className="hover:bg-slate-900/40 transition-colors"
                  >
                    <td className="px-4 py-3.5 max-w-md">
                      <div className="font-bold text-white line-clamp-2" dir="auto">
                        {video.title}
                      </div>
                      <div className="mt-0.5 text-[11px] font-mono text-slate-400" dir="ltr">
                        {video.id}
                        {video.isShort ? ' · Short' : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-slate-200 whitespace-nowrap">
                      {BRAND_DISPLAY[video.brand] || video.brand}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-300 whitespace-nowrap">
                      {CATEGORY_DISPLAY[video.category] || video.category}
                    </td>
                    <td
                      className="px-4 py-3.5 text-xs font-mono text-slate-300 whitespace-nowrap"
                      dir="ltr"
                    >
                      {video.publishedOn || '—'}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-bold ${
                          video.isPublished
                            ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
                            : 'border-slate-700 bg-slate-800/70 text-slate-400'
                        }`}
                      >
                        {video.isPublished ? 'منشور' : 'مخفي'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(video)}
                          title="تعديل"
                          aria-label={`تعديل ${video.title}`}
                          className="cursor-pointer rounded-lg border border-sky-400/20 p-2 text-sky-300 hover:border-sky-400/50"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteVideo(video)}
                          title="حذف"
                          aria-label={`حذف ${video.title}`}
                          className="cursor-pointer rounded-lg border border-rose-400/20 p-2 text-rose-300 hover:border-rose-400/50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDeleteVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد حذف الفيديو"
          onClick={() => {
            if (!deleting) setConfirmDeleteVideo(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-card w-full max-w-md rounded-2xl border border-rose-400/30 bg-[#0D1324] p-6 space-y-4"
          >
            <h3 className="text-lg font-extrabold text-white">
              تأكيد حذف الفيديو
            </h3>
            <p className="text-sm leading-relaxed text-slate-300">
              هل أنت متأكد من حذف الفيديو التالي نهائياً من مكتبة الثغرات؟
            </p>
            <div
              className="rounded-xl border border-slate-800 bg-[#0A0E1A]/80 p-3 text-xs font-bold text-cyan-200"
              dir="auto"
            >
              {confirmDeleteVideo.title}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteVideo(null)}
                className="cursor-pointer rounded-xl border border-slate-700 px-4 py-2 text-xs font-bold text-slate-300 hover:text-white disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="cursor-pointer rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                {deleting ? 'جاري الحذف...' : 'تأكيد الحذف'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
