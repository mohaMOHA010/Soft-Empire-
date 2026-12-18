import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  LogIn,
  MessageSquare,
  Send,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiRequest, resolveApiUrl } from '../../lib/api';
import type { CommentVideoSource, VideoCommentItem } from '../../types';

interface VideoCommentsSectionProps {
  videoSource: CommentVideoSource;
  videoId: string;
  onNavigate: (path: string) => void;
  compact?: boolean;
}

function formatCommentDate(iso: string): string {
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

export function VideoCommentsSection({
  videoSource,
  videoId,
  onNavigate,
  compact = false,
}: VideoCommentsSectionProps) {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [comments, setComments] = useState<VideoCommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const fetchComments = useCallback(
    async (signal?: AbortSignal) => {
      if (!videoSource || !videoId) return;
      setLoading(true);
      setLoadError(null);
      try {
        const params = new URLSearchParams({
          videoSource,
          videoId,
        });
        const res = await fetch(
          resolveApiUrl(`/api/comments?${params.toString()}`),
          {
            method: 'GET',
            credentials: 'include',
            signal,
          }
        );
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(
            (data as { error?: string })?.error || 'تعذر تحميل التعليقات.'
          );
        }
        const data = (await res.json()) as { comments?: VideoCommentItem[] };
        setComments(Array.isArray(data.comments) ? data.comments : []);
      } catch (err) {
        if (signal?.aborted) return;
        setLoadError(
          err instanceof Error ? err.message : 'تعذر تحميل التعليقات.'
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [videoId, videoSource]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchComments(controller.signal);
    return () => controller.abort();
  }, [fetchComments]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed) {
      setSubmitError('يرجى كتابة نص التعليق قبل الإرسال.');
      return;
    }
    if (trimmed.length > 2000) {
      setSubmitError('الحد الأقصى للتعليق هو 2000 حرف.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await apiRequest<{ ok: boolean; comment: VideoCommentItem }>(
        '/api/comments',
        {
          method: 'POST',
          body: {
            videoSource,
            videoId,
            body: trimmed,
          },
        }
      );
      if (res.comment) {
        setComments((prev) => [res.comment, ...prev]);
      } else {
        await fetchComments();
      }
      setBody('');
      showToast('تم إضافة تعليقك بنجاح.', 'success');
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'تعذر إرسال التعليق.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoToLogin = () => {
    const currentNext =
      typeof window !== 'undefined'
        ? `${window.location.pathname}${window.location.search}`
        : '/';
    onNavigate(`/login?next=${encodeURIComponent(currentNext)}`);
  };

  const isMuted = user?.moderation_flag === 'muted';
  const charCount = body.trim().length;

  return (
    <section
      aria-label="التعليقات والمناقشة"
      className={
        compact
          ? 'space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4'
          : 'space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7 shadow-[var(--shadow)]'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--divider)] pb-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-[var(--link-and-active)]" />
          <h2 className="text-base font-extrabold text-[var(--ink)] sm:text-lg">
            التعليقات ({comments.length})
          </h2>
        </div>
        <span className="text-xs text-[var(--text-muted)]">
          التعليقات تظهر فورًا. الإدارة بتحذف أي إساءة.
        </span>
      </div>

      {/* Add Comment Area */}
      {authLoading ? (
        <div className="h-20 animate-pulse rounded-xl bg-[var(--surface-muted)]" />
      ) : !user ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3.5">
          <p className="text-xs font-semibold text-[var(--text-muted)] sm:text-sm">
            سجّل الدخول بحسابك للمشاركة في التعليقات وتبادل الحلول.
          </p>
          <button
            type="button"
            onClick={handleGoToLogin}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
          >
            <LogIn className="h-4 w-4" />
            <span>تسجيل الدخول للتعليق</span>
          </button>
        </div>
      ) : isMuted ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs font-bold text-[var(--danger)] sm:text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>حسابك مكتوم حالياً ولا يمكنه إضافة تعليقات جديدة.</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[var(--ink)]">
              أضف تعليقاً باسم{' '}
              <span className="text-[var(--link-and-active)]">
                {user.username ? `@${user.username}` : user.name}
              </span>
            </label>
            <textarea
              rows={compact ? 2 : 3}
              maxLength={2000}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                if (submitError) setSubmitError(null);
              }}
              placeholder="اكتب استفسارك أو تجربتك مع هذا الشرح..."
              dir="auto"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
              <span>الحد الأقصى 2000 حرف · فاصل 20 ثانية بين التعليقات</span>
              <span dir="ltr" className="font-mono tabular-nums">
                {charCount} / 2000
              </span>
            </div>
          </div>

          {submitError && (
            <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-2.5 text-xs font-bold text-[var(--danger)]">
              {submitError}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || charCount < 1}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{submitting ? 'جارٍ الإرسال...' : 'إرسال التعليق'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Comments Feed */}
      {loading ? (
        <div className="space-y-3">
          <div className="h-16 animate-pulse rounded-xl bg-[var(--surface-muted)]" />
          <div className="h-16 animate-pulse rounded-xl bg-[var(--surface-muted)]" />
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs font-bold text-[var(--danger)]">
          {loadError}
        </div>
      ) : comments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-4 py-6 text-center text-xs font-semibold text-[var(--text-muted)]">
          لا توجد تعليقات بعد. كن أول من يشارك سؤاله أو تجربته!
        </div>
      ) : (
        <ul className="space-y-3">
          {comments.map((comment) => (
            <li
              key={comment.id}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 sm:p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-bold text-[var(--ink)]">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--link-and-active)]">
                    <UserIcon className="h-3.5 w-3.5" />
                  </span>
                  <span>{comment.authorName}</span>
                  {comment.authorUsername && (
                    <span
                      dir="ltr"
                      className="font-mono text-[11px] font-semibold text-[var(--text-muted)]"
                    >
                      @{comment.authorUsername}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {formatCommentDate(comment.createdAt)}
                </span>
              </div>
              <p
                dir="auto"
                className="whitespace-pre-line break-words text-sm leading-relaxed text-[var(--ink)]"
              >
                {comment.body}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
