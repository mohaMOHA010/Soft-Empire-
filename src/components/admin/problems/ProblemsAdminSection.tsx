import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  Pin,
  RefreshCw,
  Search,
  Trash2,
  Unlock,
  Wrench,
} from 'lucide-react';
import { useToast } from '../../../context/ToastContext';
import { apiRequest } from '../../../lib/api';
import type { ProblemItem } from '../../../types';
import { SharedDeleteModal } from '../shared/SharedDeleteModal';

const STATUS_LABELS: Record<string, string> = {
  open: 'مفتوح',
  locked: 'مقفول',
  deleted: 'محذوف',
};

export function ProblemsAdminSection() {
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<
    'all' | 'open' | 'locked' | 'deleted'
  >('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<ProblemItem[]>([]);
  const [counts, setCounts] = useState({
    all: 0,
    open: 0,
    locked: 0,
    deleted: 0,
  });
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProblemItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadProblems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        status: statusFilter,
        page: String(page),
        limit: '25',
      });
      if (debouncedQuery) params.set('q', debouncedQuery);

      const res = await apiRequest<{
        items: ProblemItem[];
        counts?: { all: number; open: number; locked: number; deleted: number };
        total: number;
        totalPages: number;
      }>(`/api/admin/problems?${params.toString()}`);

      setItems(res.items || []);
      if (res.counts) setCounts(res.counts);
      setTotal(Number(res.total || 0));
      setTotalPages(Number(res.totalPages || 0));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر تحميل مواضيع مشاكل وحلول.'
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, page, statusFilter]);

  useEffect(() => {
    void loadProblems();
  }, [loadProblems]);

  const handleTogglePin = async (item: ProblemItem) => {
    if (item.status === 'deleted') return;
    setBusyId(item.id);
    try {
      const res = await apiRequest<{ ok: boolean; pinned: boolean }>(
        `/api/admin/problems/${encodeURIComponent(item.id)}/pin`,
        {
          method: 'POST',
          body: { pinned: !item.pinned },
        }
      );
      showToast(
        res.pinned ? 'تم تثبيت الموضوع.' : 'تم إلغاء تثبيت الموضوع.',
        'success'
      );
      await loadProblems();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر تحديث التثبيت.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleLock = async (item: ProblemItem) => {
    if (item.status === 'deleted') return;
    const lockNext = item.status !== 'locked';
    setBusyId(item.id);
    try {
      const res = await apiRequest<{ ok: boolean; status: string }>(
        `/api/admin/problems/${encodeURIComponent(item.id)}/lock`,
        {
          method: 'POST',
          body: { locked: lockNext },
        }
      );
      showToast(
        res.status === 'locked'
          ? 'تم قفل الموضوع عن الردود الجديدة.'
          : 'تم إعادة فتح الموضوع.',
        'success'
      );
      await loadProblems();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر تحديث حالة القفل.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await apiRequest(`/api/admin/problems/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
      });
      showToast('تم حذف الموضوع نهائياً.', 'success');
      setDeleteTarget(null);
      await loadProblems();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'تعذر حذف الموضوع.'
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
            <Wrench className="h-5 w-5 text-[var(--link-and-active)]" />
            <span>إدارة قسم مشاكل وحلول</span>
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            تثبيت المواضيع المهمة أو قفل النقاشات أو حذف المواضيع المخالفة ({total})
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadProblems()}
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
              { id: 'open', label: `مفتوح (${counts.open})` },
              { id: 'locked', label: `مقفول (${counts.locked})` },
              { id: 'deleted', label: `محذوف (${counts.deleted})` },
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
            placeholder="بحث بالعنوان أو العضو أو الجهاز..."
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
          لا توجد مواضيع مطابقة.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {item.pinned && (
                      <span className="rounded-lg bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-bold text-[var(--link-and-active)]">
                        مثبّت
                      </span>
                    )}
                    <span
                      className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                        item.status === 'open'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : item.status === 'locked'
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            : 'bg-[var(--danger-bg)] text-[var(--danger)]'
                      }`}
                    >
                      {STATUS_LABELS[item.status] || item.status}
                    </span>
                    {item.deviceTag && (
                      <span className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink)]">
                        {item.deviceTag}
                      </span>
                    )}
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {item.repliesCount} رد
                    </span>
                  </div>

                  <h3 dir="auto" className="text-base font-extrabold text-[var(--ink)]">
                    {item.title}
                  </h3>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                    <span className="font-bold text-[var(--ink)]">
                      {item.authorName}
                    </span>
                    {item.authorUsername && (
                      <span dir="ltr" className="font-mono">
                        @{item.authorUsername}
                      </span>
                    )}
                    {item.authorEmail && (
                      <span dir="ltr">({item.authorEmail})</span>
                    )}
                    <span aria-hidden="true">·</span>
                    <span dir="ltr" className="font-mono">
                      {item.lastActivity.slice(0, 16).replace('T', ' ')}
                    </span>
                  </div>
                </div>

                {item.status !== 'deleted' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleTogglePin(item)}
                      className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] disabled:opacity-50"
                    >
                      <Pin className="h-3.5 w-3.5" />
                      <span>{item.pinned ? 'إلغاء التثبيت' : 'تثبيت'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleToggleLock(item)}
                      className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] disabled:opacity-50"
                    >
                      {item.status === 'locked' ? (
                        <>
                          <Unlock className="h-3.5 w-3.5" />
                          <span>فتح</span>
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5" />
                          <span>قفل</span>
                        </>
                      )}
                    </button>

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
                  </div>
                )}
              </div>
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
        title="حذف الموضوع"
        description="هل أنت متأكد من حذف هذا الموضوع؟ سيتم إخفاؤه نهائياً عن الزوار وتوثيق الحذف في سجل التدقيق."
        itemName={deleteTarget?.title || ''}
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
