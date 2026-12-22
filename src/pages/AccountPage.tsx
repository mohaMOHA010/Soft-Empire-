import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Link2,
  LogOut,
  Mail,
  Phone,
  PlusCircle,
  Shield,
  User as UserIcon,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import { getVideoPlatformLabel, parseVideoUrl } from '../lib/youtube';
import type { SubmissionSection, UserSubmissionItem } from '../types';

const ROLE_LABELS: Record<string, string> = {
  admin: 'مدير النظام',
  staff: 'موظف',
  user: 'حساب مستخدم',
};

const SUBMISSION_STATUS_LABEL: Record<string, string> = {
  pending: 'قيد المراجعة',
  approved: 'تم النشر',
  rejected: 'مرفوض',
};

const SECTION_LABELS: Record<SubmissionSection, string> = {
  vulnerabilities: 'مكتبة الثغرات',
  maintenance: 'أعطال الصيانة',
};

export function AccountPage({
  onNavigate,
}: {
  onNavigate: (path: string, options?: { replace?: boolean }) => void;
}) {
  const { user, firebaseUser, loading, logout, hasAnyPermission } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'profile' | 'submissions'>('profile');
  const [submissions, setSubmissions] = useState<UserSubmissionItem[]>([]);
  const [subsLoading, setSubsLoading] = useState(false);

  // Submission form state
  const [section, setSection] = useState<SubmissionSection>('vulnerabilities');
  const [videoUrl, setVideoUrl] = useState('');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const canAccessAdminPanel =
    user?.role === 'admin' ||
    (user?.role === 'staff' &&
      hasAnyPermission(
        'orders.view',
        'boardviews.manage',
        'videos.manage',
        'maintenance.manage',
        'site_videos.manage',
        'isp_videos.manage',
        'submissions.manage',
        'support.manage',
        'services.manage',
        'courses.manage',
        'servers.manage',
        'users.manage',
        'audit.view'
      ));

  useEffect(() => {
    applySeoMetadata({
      title: 'حسابي – Soft Empire',
      description: 'تفاصيل الحساب الشخصي وتقديمات الفيديوهات في Soft Empire.',
      path: '/account',
    });
  }, []);

  useEffect(() => {
    if (!loading && !user && !firebaseUser) {
      onNavigate('/login?next=%2Faccount', { replace: true });
    }
  }, [firebaseUser, loading, onNavigate, user]);

  const loadMySubmissions = useCallback(async () => {
    if (!user) return;
    setSubsLoading(true);
    try {
      const res = await apiRequest<{ items: UserSubmissionItem[] }>(
        '/api/submissions/mine'
      );
      setSubmissions(res.items || []);
    } catch {
      // ignore initial error if offline
    } finally {
      setSubsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (activeTab === 'submissions' && user) {
      void loadMySubmissions();
    }
  }, [activeTab, loadMySubmissions, user]);

  const parsedPreview = videoUrl.trim() ? parseVideoUrl(videoUrl.trim()) : null;
  const requiresExplicitTitle =
    parsedPreview?.valid &&
    (parsedPreview.source === 'tiktok' || parsedPreview.source === 'facebook');
  const isMuted = user?.moderation_flag === 'muted';

  const handleSubmissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || isMuted) return;
    setSubmitError(null);

    if (!videoUrl.trim()) {
      setSubmitError('يرجى إدخال رابط الفيديو.');
      return;
    }
    if (!parsedPreview?.valid || !parsedPreview.source) {
      setSubmitError(
        parsedPreview?.error ||
          'يرجى إدخال رابط صحيح من يوتيوب أو تيك توك أو فيسبوك.'
      );
      return;
    }
    if (requiresExplicitTitle && title.trim().length < 3) {
      setSubmitError('يرجى كتابة عنوان واضح للفيديو (3 أحرف على الأقل).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ ok: boolean; submission: UserSubmissionItem }>(
        '/api/submissions',
        {
          method: 'POST',
          body: {
            section,
            videoUrl: videoUrl.trim(),
            title: title.trim(),
            notes: notes.trim(),
          },
        }
      );
      setSubmissions((prev) => [res.submission, ...prev]);
      setVideoUrl('');
      setTitle('');
      setNotes('');
      showToast('تم إرسال الفيديو للمراجعة بنجاح.', 'success');
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'تعذر إرسال التقديم، حاول مرة أخرى.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || (!user && !firebaseUser)) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="glass-card h-64 rounded-3xl animate-pulse" />
      </div>
    );
  }

  const displayName = user?.name || firebaseUser?.displayName || user?.email || '';
  const displayEmail = user?.email || firebaseUser?.email || '';
  const roleLabel = ROLE_LABELS[user?.role || 'user'] || 'مستخدم';

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:py-14 space-y-6">
      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`cursor-pointer min-h-[42px] rounded-xl px-5 py-2 text-xs sm:text-sm font-bold transition-colors ${
            activeTab === 'profile'
              ? 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
              : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--ink)]'
          }`}
        >
          بيانات الحساب
        </button>
        {user && (
          <button
            type="button"
            onClick={() => setActiveTab('submissions')}
            className={`cursor-pointer inline-flex items-center gap-2 min-h-[42px] rounded-xl px-5 py-2 text-xs sm:text-sm font-bold transition-colors ${
              activeTab === 'submissions'
                ? 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
                : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <PlusCircle className="h-4 w-4" />
            <span>تقديماتي</span>
          </button>
        )}
      </div>

      {activeTab === 'profile' ? (
        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--divider)] pb-5">
            <div className="flex items-center gap-4">
              <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--surface-muted)] text-[var(--link-and-active)] border border-[var(--border)]">
                <UserIcon className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--ink)]">
                  {displayName}
                </h1>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)] mt-1">
                  <span className="inline-flex items-center gap-1" dir="ltr">
                    <Mail className="h-3.5 w-3.5 text-[var(--link-and-active)]" />
                    {displayEmail}
                  </span>
                  {user?.username && (
                    <span dir="ltr" className="font-mono font-bold text-[var(--ink)]">
                      @{user.username}
                    </span>
                  )}
                  {user?.phone && (
                    <span className="inline-flex items-center gap-1 font-mono" dir="ltr">
                      <Phone className="h-3 w-3 text-[var(--link-and-active)]" />
                      {user.phone}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <span className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-[var(--info-border)] bg-[var(--info-bg)] px-3 py-1.5 text-xs font-bold text-[var(--info)]">
              <Shield className="h-3.5 w-3.5" />
              <span>{roleLabel}</span>
            </span>
          </div>

          {isMuted && (
            <div
              role="alert"
              className="flex items-center gap-2.5 rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-xs font-bold text-[var(--danger)]"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>حسابك مكتوم حالياً ولا يمكنه إضافة تعليقات أو إرسال روابط أو مواضيع جديدة.</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 space-y-1">
              <div className="text-xs text-[var(--text-muted)]">حالة الحساب</div>
              <div className="font-bold text-[var(--success)]">نشط</div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 space-y-1">
              <div className="text-xs text-[var(--text-muted)]">آخر تسجيل دخول</div>
              <div className="font-bold text-[var(--ink)]" dir="ltr">
                {user?.lastLoginAt
                  ? new Date(user.lastLoginAt).toLocaleString('ar-EG', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })
                  : 'الآن'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              {canAccessAdminPanel && (
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  className="cursor-pointer min-h-[42px] rounded-xl bg-[var(--brand)] px-5 py-2 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
                >
                  لوحة الإدارة
                </button>
              )}
              {user?.role === 'staff' && (
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard')}
                  className="cursor-pointer min-h-[42px] rounded-xl bg-[var(--brand)] px-5 py-2 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
                >
                  لوحة العمل
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('/services')}
                className="cursor-pointer min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)]"
              >
                تصفح الخدمات
              </button>
            </div>

            <button
              type="button"
              onClick={async () => {
                await logout();
                onNavigate('/', { replace: true });
              }}
              className="cursor-pointer inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-2 text-xs font-bold text-[var(--danger)] hover:opacity-90"
            >
              <LogOut className="h-4 w-4" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Submit new video link */}
          <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="space-y-1">
              <h2 className="text-xl font-extrabold text-[var(--ink)]">
                اقترح فيديو أو شرح جديد
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)]">
                أرسل رابط يوتيوب أو تيك توك أو فيسبوك لمراجعته ونشره في مكتبة الثغرات أو أعطال الصيانة.
              </p>
            </div>

            {isMuted ? (
              <div
                role="alert"
                className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-xs font-bold text-[var(--danger)]"
              >
                حسابك مكتوم حالياً ولا يمكنك تقديم روابط جديدة.
              </div>
            ) : (
              <form onSubmit={handleSubmissionSubmit} className="space-y-4" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="submit-section"
                      className="block text-xs font-bold text-[var(--ink)]"
                    >
                      القسم المقترح
                    </label>
                    <select
                      id="submit-section"
                      value={section}
                      onChange={(e) => setSection(e.target.value as SubmissionSection)}
                      className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                    >
                      <option value="vulnerabilities">مكتبة الثغرات</option>
                      <option value="maintenance">أعطال الصيانة</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="submit-url"
                      className="block text-xs font-bold text-[var(--ink)]"
                    >
                      رابط الفيديو (يوتيوب / تيك توك / فيسبوك)
                    </label>
                    <input
                      id="submit-url"
                      type="url"
                      dir="ltr"
                      required
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=... أو tiktok.com / fb.watch"
                      className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="submit-title"
                    className="block text-xs font-bold text-[var(--ink)]"
                  >
                    عنوان الشرح{' '}
                    {requiresExplicitTitle ? '(مطلوب لروابط تيك توك وفيسبوك)' : '(اختياري لليوتيوب)'}
                  </label>
                  <input
                    id="submit-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required={Boolean(requiresExplicitTitle)}
                    placeholder="مثال: تخطي حساب جوجل سامسونج A14 آخر حماية"
                    className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="submit-notes"
                    className="block text-xs font-bold text-[var(--ink)]"
                  >
                    ملاحظات إضافية (اختياري)
                  </label>
                  <textarea
                    id="submit-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="تفاصيل الجهاز، الموديل، أو سبب ترشيح الفيديو..."
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                  />
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-2.5 text-xs font-bold text-[var(--danger)]"
                  >
                    {submitError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="cursor-pointer inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--brand)] px-6 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:opacity-60"
                >
                  <Link2 className="h-4 w-4" />
                  <span>{submitting ? 'جاري الإرسال...' : 'إرسال للمراجعة'}</span>
                </button>
              </form>
            )}
          </div>

          {/* User submissions list */}
          <div className="space-y-3">
            <h3 className="text-base font-extrabold text-[var(--ink)]">
              سجل تقديماتي ({submissions.length})
            </h3>

            {subsLoading ? (
              <div className="glass-card h-32 rounded-2xl animate-pulse" />
            ) : submissions.length === 0 ? (
              <div className="glass-card rounded-2xl p-8 text-center text-sm text-[var(--text-muted)]">
                لم تقم بإرسال أي فيديوهات للمراجعة بعد.
              </div>
            ) : (
              submissions.map((item) => (
                <div
                  key={item.id}
                  className="glass-card rounded-2xl p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] px-2.5 py-0.5 text-xs font-bold text-[var(--info)]">
                        {SECTION_LABELS[item.section]}
                      </span>
                      <span className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-0.5 text-xs font-bold text-[var(--link-and-active)]">
                        {getVideoPlatformLabel(item.source)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-0.5 text-xs font-bold ${
                          item.status === 'approved'
                            ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]'
                            : item.status === 'rejected'
                              ? 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]'
                              : 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]'
                        }`}
                      >
                        {item.status === 'approved' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : item.status === 'rejected' ? (
                          <XCircle className="h-3.5 w-3.5" />
                        ) : (
                          <Clock className="h-3.5 w-3.5" />
                        )}
                        <span>{SUBMISSION_STATUS_LABEL[item.status] || item.status}</span>
                      </span>
                    </div>

                    <span className="text-xs text-[var(--text-muted)]">
                      {new Date(item.createdAt).toLocaleDateString('ar-EG', {
                        dateStyle: 'medium',
                      })}
                    </span>
                  </div>

                  <div className="font-bold text-[var(--ink)]">{item.title}</div>

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      dir="ltr"
                      className="inline-flex items-center gap-1 font-mono text-[var(--link-and-active)] hover:underline truncate max-w-full"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{item.sourceUrl}</span>
                    </a>

                    {item.status === 'approved' && (
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(
                            item.section === 'vulnerabilities'
                              ? '/vulnerabilities'
                              : '/maintenance'
                          )
                        }
                        className="cursor-pointer font-bold text-[var(--success)] hover:underline"
                      >
                        عرض في {SECTION_LABELS[item.section]} ←
                      </button>
                    )}
                  </div>

                  {item.notes && (
                    <p className="text-xs text-[var(--text-muted)]">{item.notes}</p>
                  )}

                  {item.status === 'rejected' && item.rejectReason && (
                    <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--danger)]">
                      سبب الرفض: {item.rejectReason}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
