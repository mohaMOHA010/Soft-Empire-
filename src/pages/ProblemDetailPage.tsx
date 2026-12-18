import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Lock,
  LogIn,
  MessageCircle,
  Pin,
  Send,
  Smartphone,
  User as UserIcon,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { requireAuth } from '../lib/accessGate';
import { apiRequest, resolveApiUrl } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import type { ProblemItem, ProblemReplyItem } from '../types';

function formatDateTime(iso: string): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

export function ProblemDetailPage({
  slug,
  onNavigate,
}: {
  slug: string;
  onNavigate: (path: string) => void;
}) {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [problem, setProblem] = useState<ProblemItem | null>(null);
  const [replies, setReplies] = useState<ProblemReplyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [replyBody, setReplyBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  const loadThread = useCallback(
    async (signal?: AbortSignal) => {
      if (authLoading) return;
      if (!requireAuth('problemsSection', Boolean(user), onNavigate)) {
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          resolveApiUrl(`/api/problems/${encodeURIComponent(slug)}`),
          {
            method: 'GET',
            credentials: 'include',
            signal,
          }
        );
        if (res.status === 401) {
          onNavigate(
            `/login?next=${encodeURIComponent(`/problems/${encodeURIComponent(slug)}`)}`
          );
          return;
        }
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(
            (data as { error?: string })?.error || 'الموضوع غير موجود.'
          );
        }
        const data = (await res.json()) as {
          problem?: ProblemItem;
          replies?: ProblemReplyItem[];
        };
        setProblem(data.problem || null);
        setReplies(Array.isArray(data.replies) ? data.replies : []);
      } catch (err) {
        if (signal?.aborted) return;
        setProblem(null);
        setError(
          err instanceof Error ? err.message : 'تعذر تحميل تفاصيل المشكلة.'
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [authLoading, onNavigate, slug, user]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadThread(controller.signal);
    return () => controller.abort();
  }, [loadThread]);

  useEffect(() => {
    if (!problem) return;
    applySeoMetadata({
      title: `${problem.title} – مشاكل وحلول | Soft Empire`,
      description: problem.body.slice(0, 155),
      path: `/problems/${encodeURIComponent(problem.slug)}`,
    });
  }, [problem]);

  const handleReplySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!problem) return;
    const trimmed = replyBody.trim();
    if (trimmed.length < 2) {
      setReplyError('الرد يجب أن يكون حرفين على الأقل.');
      return;
    }

    setSubmitting(true);
    setReplyError(null);
    try {
      const res = await apiRequest<{ ok: boolean; reply: ProblemReplyItem }>(
        `/api/problems/${encodeURIComponent(problem.slug)}/replies`,
        {
          method: 'POST',
          body: { body: trimmed },
        }
      );
      if (res.reply) {
        setReplies((prev) => [...prev, res.reply]);
      } else {
        await loadThread();
      }
      setReplyBody('');
      showToast('تم إضافة ردك بنجاح.', 'success');
    } catch (err) {
      setReplyError(err instanceof Error ? err.message : 'تعذر إرسال الرد.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-10 w-44 animate-pulse rounded-xl bg-[var(--surface-muted)]" />
        <div className="h-52 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
        <div className="h-40 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]" />
      </div>
    );
  }

  if (error || !problem) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="space-y-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 shadow-[var(--shadow)]">
          <Wrench className="mx-auto h-11 w-11 text-[var(--link-and-active)]" />
          <h1 className="text-2xl font-extrabold text-[var(--ink)]">
            {error || 'الموضوع غير موجود'}
          </h1>
          <button
            type="button"
            onClick={() => onNavigate('/problems')}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-6 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
          >
            <ArrowRight className="h-4 w-4" />
            <span>العودة لقسم مشاكل وحلول</span>
          </button>
        </div>
      </div>
    );
  }

  const isLocked = problem.status === 'locked';
  const isMuted = user?.moderation_flag === 'muted';

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 pb-24 pt-6 sm:px-6 sm:pt-8 lg:px-8">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="مسار التنقل"
          className="flex items-center gap-2 text-xs text-[var(--text-muted)]"
        >
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="cursor-pointer hover:text-[var(--ink)]"
          >
            الرئيسية
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => onNavigate('/problems')}
            className="cursor-pointer hover:text-[var(--link-and-active)]"
          >
            مشاكل وحلول
          </button>
          <span aria-hidden="true">/</span>
          <span
            dir="auto"
            className="line-clamp-1 font-semibold text-[var(--link-and-active)]"
          >
            {problem.title}
          </span>
        </nav>

        <button
          type="button"
          onClick={() => onNavigate('/problems')}
          className="cursor-pointer inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)]"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          <span>كل المواضيع</span>
        </button>
      </div>

      {/* Problem Body */}
      <article className="space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 shadow-[var(--shadow)]">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {problem.pinned && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-muted)] px-2.5 py-1 font-bold text-[var(--link-and-active)]">
              <Pin className="h-3.5 w-3.5" />
              <span>مثبّت</span>
            </span>
          )}
          {isLocked && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 font-bold text-amber-600 dark:text-amber-400">
              <Lock className="h-3.5 w-3.5" />
              <span>الموضوع مقفول</span>
            </span>
          )}
          {problem.deviceTag && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 font-bold text-[var(--ink)]">
              <Smartphone className="h-3.5 w-3.5 text-[var(--link-and-active)]" />
              <span dir="auto">{problem.deviceTag}</span>
            </span>
          )}
        </div>

        <h1
          dir="auto"
          className="text-2xl font-extrabold leading-tight text-[var(--ink)] sm:text-3xl [text-wrap:balance]"
        >
          {problem.title}
        </h1>

        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--divider)] pb-4 text-xs text-[var(--text-muted)]">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--link-and-active)]">
            <UserIcon className="h-3.5 w-3.5" />
          </span>
          <span className="font-bold text-[var(--ink)]">
            {problem.authorName}
          </span>
          {problem.authorUsername && (
            <span dir="ltr" className="font-mono">
              @{problem.authorUsername}
            </span>
          )}
          <span aria-hidden="true">·</span>
          <span>{formatDateTime(problem.createdAt)}</span>
        </div>

        <div
          dir="auto"
          className="whitespace-pre-line break-words text-sm leading-8 text-[var(--ink)] sm:text-base"
        >
          {problem.body}
        </div>
      </article>

      {/* Replies List */}
      <section className="space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 shadow-[var(--shadow)]">
        <div className="flex items-center gap-2 border-b border-[var(--divider)] pb-3">
          <MessageCircle className="h-5 w-5 text-[var(--link-and-active)]" />
          <h2 className="text-lg font-extrabold text-[var(--ink)]">
            الحلول والردود ({replies.length})
          </h2>
        </div>

        {replies.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-4 py-6 text-center text-xs font-semibold text-[var(--text-muted)]">
            لا توجد ردود بعد. شارك خبرتك لمساعدة صاحب المشكلة.
          </div>
        ) : (
          <ul className="space-y-3">
            {replies.map((reply) => (
              <li
                key={reply.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 sm:p-5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-bold text-[var(--ink)]">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--link-and-active)]">
                      <UserIcon className="h-3.5 w-3.5" />
                    </span>
                    <span>{reply.authorName}</span>
                    {reply.authorUsername && (
                      <span
                        dir="ltr"
                        className="font-mono text-[11px] text-[var(--text-muted)]"
                      >
                        @{reply.authorUsername}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {formatDateTime(reply.createdAt)}
                  </span>
                </div>
                <p
                  dir="auto"
                  className="whitespace-pre-line break-words text-sm leading-relaxed text-[var(--ink)]"
                >
                  {reply.body}
                </p>
              </li>
            ))}
          </ul>
        )}

        {/* Reply Composer */}
        <div className="border-t border-[var(--divider)] pt-4">
          {isLocked ? (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 text-xs font-bold text-[var(--text-muted)]">
              <Lock className="h-4 w-4 text-amber-500 shrink-0" />
              <span>تم قفل هذا الموضوع من قبل الإدارة ولا يمكن إضافة ردود جديدة.</span>
            </div>
          ) : !user ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3.5">
              <span className="text-xs font-semibold text-[var(--text-muted)] sm:text-sm">
                سجّل الدخول لإضافة رد أو اقتراح حل لهذه المشكلة.
              </span>
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    `/login?next=${encodeURIComponent(`/problems/${encodeURIComponent(problem.slug)}`)}`
                  )
                }
                className="cursor-pointer inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
              >
                <LogIn className="h-4 w-4" />
                <span>تسجيل الدخول للرد</span>
              </button>
            </div>
          ) : isMuted ? (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs font-bold text-[var(--danger)]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>حسابك مكتوم حالياً ولا يمكنه إضافة ردود جديدة.</span>
            </div>
          ) : (
            <form onSubmit={handleReplySubmit} className="space-y-3">
              <label className="block text-xs font-bold text-[var(--ink)]">
                أضف رداً أو حلاً مقترحاً
              </label>
              <textarea
                rows={4}
                maxLength={10000}
                value={replyBody}
                onChange={(e) => {
                  setReplyBody(e.target.value);
                  if (replyError) setReplyError(null);
                }}
                placeholder="اكتب خطوات الحل أو استفسارك الفني..."
                dir="auto"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              />
              {replyError && (
                <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-2.5 text-xs font-bold text-[var(--danger)]">
                  {replyError}
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting || replyBody.trim().length < 2}
                  className="cursor-pointer inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span>{submitting ? 'جارٍ الإرسال...' : 'إرسال الرد'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}

export default ProblemDetailPage;
