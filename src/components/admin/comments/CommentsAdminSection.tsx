import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  MessageSquare,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useToast } from '../../../context/ToastContext';
import { apiRequest } from '../../../lib/api';
import type { VideoCommentItem } from '../../../types';
import { SharedDeleteModal } from '../shared/SharedDeleteModal';

const STATUS_LABELS: Record<string, string> = {
  visible: 'ظاهر',
  hidden: 'مخفي',
  deleted: 'محذوف',
};

const SOURCE_LABELS: Record<string, string> = {
  youtube: 'يوتيوب',
  tiktok: 'تيك توك',
  facebook: 'فيسبوك',
  mp4: 'فيديو مباشر',
};

export function CommentsAdminSection() {
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<
    'all' | 'visible' | 'hidden' | 'deleted'
  >('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<VideoCommentItem[]>([]);
  const [counts, setCounts] = useState({
    all: 0,
    visible: 0,
    hidden: 0,
    deleted: 0,
  });
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VideoCommentItem | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadComments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        status: statusFilter,
        page: String(page),
        limit: '25',
      });
      if (debouncedQuery) {
        params.set('q', debouncedQuery);
      }
      const res = await apiRequest<{
        items: VideoCommentItem[];
        counts?: { all: number; visible: number; hidden: number; deleted: number };
        total: number;
        totalPages: number;
      }>(`/api/admin/comments?${params.toString()}`);

      setItems(res.items || []);
      if (res.counts) setCounts(res.counts);
      setTotal(Number(res.total || 0));
      setTotalPages(Number(res.totalPages || 0));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر تحميل قائمة التعليقات.'
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, page, statusFilter]);

  useEffect(() => {
    void loadComments();
  }, [loadComments]);

  const handleToggleHide = async (item: VideoCommentItem) => {
    if (item.status === 'deleted') return;
    const hideNext = item.status === 'visible';
    setTogglingId(item.id);
    try {
      const res = await apiRequest<{
        ok: boolean;
        id: string;
        status: 'visible' | 'hidden';
      }>(`/api/admin/comments/${encodeURIComponent(item.id)}/hide`, {
        method: 'POST',
        body: { hidden: hideNext },
      });
      showToast(
        res.status === 'hidden'
          ? 'تم إخفاء التعليق بنجاح.'
          : 'تم إظهار التعليق بنجاح.',
        'success'
      );
      await loadComments();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر تحديث حالة التعليق.',
        'error'
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await apiRequest(`/api/admin/comments/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
      });
      showToast('تم حذف التعليق نهائياً.', 'success');
      setDeleteTarget(null);
      await loadComments();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'تعذر حذف التعليق.'
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-extrabold text-[var(--ink)] flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-[var(--link-and-active)]" />
            <span>إدارة تعليقات الفيديوهات</span>
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            مراقبة تعليقات المستخدمين وإخفاء أو حذف التعليقات المخالفة ({total})
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadComments()}
          disabled={loading}
          className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>تحديث</span>
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: `الكل (${counts.all})` },
              { id: 'visible', label: `ظاهرة (${counts.visible})` },
              { id: 'hidden', label: `مخفية (${counts.hidden})` },
              { id: 'deleted', label: `محذوفة (${counts.deleted})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStatusFilter(tab.id);
                setPage(1);
              }}
              className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                statusFilter === tab.id
                  ? 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
                  : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="بحث في النص أو العضو أو معرف الفيديو..."
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2 pl-3 pr-9 text-xs text-[var(--ink)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm text-[var(--danger)]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center text-sm font-semibold text-[var(--text-muted)]">
          لا توجد تعليقات مطابقة للتصفية الحالية.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-extrabold text-[var(--ink)]">
                      {item.authorName}
                    </span>
                    {item.authorUsername && (
                      <span
                        dir="ltr"
                        className="font-mono text-[var(--link-and-active)]"
                      >
                        @{item.authorUsername}
                      </span>
                    )}
                    {item.authorEmail && (
                      <span dir="ltr" className="text-[var(--text-muted)]">
                        ({item.authorEmail})
                      </span>
                    )}
                    <span
                      className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                        item.status === 'visible'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : item.status === 'hidden'
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            : 'bg-[var(--danger-bg)] text-[var(--danger)]'
                      }`}
                    >
                      {STATUS_LABELS[item.status] || item.status}
                    </span>
                    {item.authorModerationFlag === 'muted' && (
                      <span className="rounded-lg bg-[var(--danger-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--danger)]">
                        حساب مكتوم
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                    <span>
                      المصدر: {SOURCE_LABELS[item.videoSource] || item.videoSource}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span dir="ltr" className="font-mono">
                      {item.videoId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span dir="ltr" className="font-mono">
                      {item.createdAt.slice(0, 16).replace('T', ' ')}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {item.status !== 'deleted' && (
                    <button
                      type="button"
                      disabled={togglingId === item.id}
                      onClick={() => void handleToggleHide(item)}
                      className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] disabled:opacity-50"
                    >
                      {item.status === 'visible' ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>إخفاء</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          <span>إظهار</span>
                        </>
                      )}
                    </button>
                  )}

                  {item.status !== 'deleted' && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(item);
                      }}
                      className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-1.5 text-xs font-bold text-[var(--danger)] hover:opacity-90"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
                    </button>
                  )}
                </div>
              </div>

              <p
                dir="auto"
                className="rounded-xl border border-[var(--divider)] bg-[var(--surface-muted)] px-3.5 py-2.5 whitespace-pre-line break-words text-sm text-[var(--ink)]"
              >
                {item.body}
              </p>
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="cursor-pointer inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
            <span>السابق</span>
          </button>
          <span className="font-mono text-xs font-bold text-[var(--link-and-active)]">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="cursor-pointer inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] disabled:opacity-40"
          >
            <span>التالي</span>
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
      )}

      <SharedDeleteModal
        open={Boolean(deleteTarget)}
        title="حذف التعليق"
        description="هل أنت متأكد من حذف هذا التعليق؟ سيتم إخفاؤه نهائياً عن الزوار وتوثيق الإجراء في سجل التدقيق."
        itemName={
          deleteTarget
            ? `${deleteTarget.authorName}: ${deleteTarget.body.slice(0, 120)}`
            : ''
        }
        deleting={deleting}
        error={deleteError}
        onCancel={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
