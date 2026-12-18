import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  RefreshCw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useToast } from '../../../context/ToastContext';
import { apiRequest } from '../../../lib/api';
import { getVideoPlatformLabel } from '../../../lib/youtube';
import type { SubmissionSection, UserSubmissionItem } from '../../../types';
import { VideoSourcePlayer } from '../../video/VideoSourcePlayer';
import { SharedEditModal } from '../shared/SharedEditModal';

const SECTION_LABELS: Record<SubmissionSection, string> = {
  vulnerabilities: 'مكتبة الثغرات',
  maintenance: 'أعطال الصيانة',
};

const STATUS_LABELS: Record<string, string> = {
  pending: 'قيد المراجعة',
  approved: 'تم النشر',
  rejected: 'مرفوض',
};

export function SubmissionsAdminSection() {
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<
    'pending' | 'approved' | 'rejected' | 'all'
  >('pending');
  const [items, setItems] = useState<UserSubmissionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [previewId, setPreviewId] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  // Reject modal state
  const [rejectTarget, setRejectTarget] = useState<UserSubmissionItem | null>(
    null
  );
  const [rejectReason, setRejectReason] = useState('');
  const [rejectSaving, setRejectSaving] = useState(false);
  const [rejectError, setRejectError] = useState<string | null>(null);

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState<UserSubmissionItem | null>(
    null
  );
  const [keepPublished, setKeepPublished] = useState(true);
  const [deleteNote, setDeleteNote] = useState('');
  const [deleteSaving, setDeleteSaving] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        status: statusFilter,
        page: String(page),
        limit: '15',
      });
      const res = await apiRequest<{
        items: UserSubmissionItem[];
        total: number;
        totalPages: number;
      }>(`/api/admin/submissions?${params.toString()}`);
      setItems(res.items || []);
      setTotal(Number(res.total || 0));
      setTotalPages(Number(res.totalPages || 0));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر تحميل قائمة التقديمات'
      );
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void loadSubmissions();
  }, [loadSubmissions]);

  const handleApprove = async (item: UserSubmissionItem) => {
    if (approvingId) return;
    setApprovingId(item.id);
    try {
      await apiRequest(`/api/admin/submissions/${encodeURIComponent(item.id)}/approve`, {
        method: 'POST',
        body: {},
      });
      showToast('تم اعتماد التقديم ونشره بنجاح.', 'success');
      await loadSubmissions();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر اعتماد التقديم',
        'error'
      );
    } finally {
      setApprovingId(null);
    }
  };

  const handleOpenRejectModal = (item: UserSubmissionItem) => {
    setRejectTarget(item);
    setRejectReason('');
    setRejectError(null);
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || rejectSaving) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < 3) {
      setRejectError('يرجى كتابة سبب الرفض (3 أحرف على الأقل).');
      return;
    }

    setRejectSaving(true);
    setRejectError(null);
    try {
      await apiRequest(
        `/api/admin/submissions/${encodeURIComponent(rejectTarget.id)}/reject`,
        {
          method: 'POST',
          body: { reason: trimmed },
        }
      );
      showToast('تم رفض التقديم وتسجيل السبب.', 'success');
      setRejectTarget(null);
      await loadSubmissions();
    } catch (err) {
      setRejectError(
        err instanceof Error ? err.message : 'تعذر رفض التقديم'
      );
    } finally {
      setRejectSaving(false);
    }
  };

  const handleOpenDeleteModal = (item: UserSubmissionItem) => {
    setDeleteTarget(item);
    setKeepPublished(true);
    setDeleteNote('');
    setDeleteError(null);
  };

  const handleDeleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget || deleteSaving) return;

    setDeleteSaving(true);
    setDeleteError(null);
    try {
      const res = await apiRequest<{
        ok: boolean;
        publishedDeleted?: boolean;
      }>(`/api/admin/submissions/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
        body: {
          keepPublished:
            deleteTarget.status === 'approved' && Boolean(deleteTarget.publishedId)
              ? keepPublished
              : true,
          note: deleteNote.trim(),
        },
      });
      showToast(
        res.publishedDeleted
          ? 'تم حذف التقديم والفيديو المنشور بنجاح.'
          : 'تم حذف التقديم بنجاح.',
        'success'
      );
      setDeleteTarget(null);
      await loadSubmissions();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'تعذر حذف التقديم'
      );
    } finally {
      setDeleteSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'pending', label: 'قيد المراجعة' },
              { id: 'approved', label: 'تم النشر' },
              { id: 'rejected', label: 'مرفوض' },
              { id: 'all', label: 'الكل' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setStatusFilter(f.id);
                setPage(1);
              }}
              className={`cursor-pointer min-h-[38px] rounded-xl px-4 py-1.5 text-xs font-bold transition-colors ${
                statusFilter === f.id
                  ? 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
                  : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-[var(--text-muted)]">
            الإجمالي: {total}
          </span>
          <button
            type="button"
            onClick={() => void loadSubmissions()}
            className="cursor-pointer inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-bold text-[var(--link-and-active)] hover:border-[var(--brand)]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-sm text-[var(--danger)]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="glass-card h-32 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-[var(--text-muted)]">
          لا توجد تقديمات في هذا التصنيف حالياً.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const isPreviewOpen = previewId === item.id;
            return (
              <div
                key={item.id}
                className="glass-card rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] px-2.5 py-0.5 text-xs font-bold text-[var(--info)]">
                        {SECTION_LABELS[item.section]}
                      </span>
                      <span className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-0.5 text-xs font-bold text-[var(--link-and-active)]">
                        {getVideoPlatformLabel(item.source)}
                      </span>
                      <span
                        className={`rounded-lg border px-2.5 py-0.5 text-xs font-bold ${
                          item.status === 'approved'
                            ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]'
                            : item.status === 'rejected'
                              ? 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]'
                              : 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]'
                        }`}
                      >
                        {STATUS_LABELS[item.status] || item.status}
                      </span>
                    </div>

                    <h3 className="text-base font-extrabold text-[var(--ink)]">
                      {item.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                      <span>
                        بواسطة:{' '}
                        <strong className="text-[var(--ink)]">
                          {item.submitterDeleted
                            ? 'مستخدم محذوف'
                            : item.submitterName || item.submitterEmail || 'مستخدم'}
                        </strong>
                        {!item.submitterDeleted && item.submitterUsername
                          ? ` (@${item.submitterUsername})`
                          : ''}
                      </span>
                      <span>·</span>
                      <span>
                        {new Date(item.createdAt).toLocaleString('ar-EG', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>

                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      dir="ltr"
                      className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--link-and-active)] hover:underline break-all"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      <span>{item.sourceUrl}</span>
                    </a>

                    {item.notes && (
                      <p className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs text-[var(--text-muted)]">
                        {item.notes}
                      </p>
                    )}

                    {item.status === 'rejected' && item.rejectReason && (
                      <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2 text-xs font-bold text-[var(--danger)]">
                        سبب الرفض: {item.rejectReason}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewId((prev) => (prev === item.id ? null : item.id))
                      }
                      className="cursor-pointer inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)]"
                    >
                      <Eye className="h-3.5 w-3.5 text-[var(--link-and-active)]" />
                      <span>{isPreviewOpen ? 'إخفاء المعاينة' : 'معاينة الفيديو'}</span>
                    </button>

                    {item.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          disabled={approvingId === item.id}
                          onClick={() => void handleApprove(item)}
                          className="cursor-pointer inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--success)] px-4 py-2 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:opacity-90 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>
                            {approvingId === item.id ? 'جاري النشر...' : 'اعتماد ونشر'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenRejectModal(item)}
                          className="cursor-pointer inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-2 text-xs font-bold text-[var(--danger)] hover:opacity-90"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>رفض</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => handleOpenDeleteModal(item)}
                      className="cursor-pointer inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2 text-xs font-bold text-[var(--danger)] hover:opacity-90"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                </div>

                {isPreviewOpen && (
                  <div className="pt-2 border-t border-[var(--divider)]">
                    <VideoSourcePlayer
                      source={item.source}
                      sourceId={item.sourceId}
                      sourceUrl={item.sourceUrl}
                      youtubeId={item.source === 'youtube' ? item.sourceId : null}
                      title={item.title}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
            <span>السابق</span>
          </button>

          <span className="px-3 font-mono text-xs font-bold tabular-nums text-[var(--link-and-active)]">
            {page} / {totalPages}
          </span>

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span>التالي</span>
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Reject Reason Modal */}
      <SharedEditModal
        open={Boolean(rejectTarget)}
        title="رفض التقديم"
        subtitle={rejectTarget ? rejectTarget.title : undefined}
        onClose={() => {
          if (!rejectSaving) setRejectTarget(null);
        }}
        onSubmit={handleRejectSubmit}
        submitLabel="تأكيد الرفض"
        isValid={rejectReason.trim().length >= 3}
        saving={rejectSaving}
        error={rejectError}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-1.5">
          <label
            htmlFor="reject-reason-input"
            className="block text-xs font-bold text-[var(--ink)]"
          >
            سبب الرفض (سيظهر لصاحب التقديم)
          </label>
          <textarea
            id="reject-reason-input"
            rows={3}
            required
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="مثال: الفيديو مكرر أو لا يتعلق بالقسم المختار..."
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
          />
          {rejectReason.trim().length > 0 && rejectReason.trim().length < 3 && (
            <p className="text-xs font-bold text-[var(--danger)]">
              يرجى كتابة 3 أحرف على الأقل.
            </p>
          )}
        </div>
      </SharedEditModal>

      {/* Delete Submission Modal */}
      <SharedEditModal
        open={Boolean(deleteTarget)}
        title="حذف التقديم"
        subtitle={deleteTarget ? deleteTarget.title : undefined}
        onClose={() => {
          if (!deleteSaving) setDeleteTarget(null);
        }}
        onSubmit={handleDeleteSubmit}
        submitLabel={
          deleteTarget?.status === 'approved' &&
          deleteTarget.publishedId &&
          !keepPublished
            ? 'حذف التقديم والفيديو المنشور'
            : 'تأكيد حذف التقديم'
        }
        isValid={Boolean(deleteTarget)}
        saving={deleteSaving}
        error={deleteError}
        maxWidthClass="max-w-lg"
      >
        {deleteTarget?.status === 'approved' && deleteTarget.publishedId ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3.5 py-2.5 text-xs font-bold text-[var(--warning)]">
              هذا التقديم تم نشره بالفعل في قسم {SECTION_LABELS[deleteTarget.section]} برقم تعريفي:{' '}
              <span dir="ltr" className="font-mono underline">
                {deleteTarget.publishedId}
              </span>
            </div>

            <div className="space-y-2">
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 hover:border-[var(--brand)]">
                <input
                  type="radio"
                  name="delete-submission-mode"
                  checked={keepPublished === true}
                  onChange={() => setKeepPublished(true)}
                  className="mt-1 accent-[var(--brand)]"
                />
                <div className="space-y-0.5 text-xs">
                  <div className="font-extrabold text-[var(--ink)]">
                    سيب الفيديو المنشور وامسح التقديم بس
                  </div>
                  <div className="text-[var(--text-muted)]">
                    يختفي التقديم من قائمة المراجعة ويبقى الفيديو ({deleteTarget.publishedId}) منشوراً في الموقع.
                  </div>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3">
                <input
                  type="radio"
                  name="delete-submission-mode"
                  checked={keepPublished === false}
                  onChange={() => setKeepPublished(false)}
                  className="mt-1 accent-[var(--danger)]"
                />
                <div className="space-y-0.5 text-xs">
                  <div className="font-extrabold text-[var(--danger)]">
                    احذف الفيديو المنشور كمان
                  </div>
                  <div className="text-[var(--text-muted)]">
                    سيتم حذف الفيديو المنشور (
                    <span dir="ltr" className="font-mono font-bold text-[var(--danger)]">
                      {deleteTarget.publishedId}
                    </span>
                    ) نهائياً من {SECTION_LABELS[deleteTarget.section]} بالإضافة إلى حذف التقديم.
                  </div>
                </div>
              </label>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
            سيتم حذف سجل التقديم من قائمة المراجعة وتوثيق العملية في سجل التدقيق دون التأثير على أي محتوى منشور.
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="delete-submission-note"
            className="block text-xs font-bold text-[var(--ink)]"
          >
            ملاحظة الحذف (اختياري — تُحفظ في السجل)
          </label>
          <textarea
            id="delete-submission-note"
            rows={2}
            value={deleteNote}
            onChange={(e) => setDeleteNote(e.target.value)}
            placeholder="مثال: تقديم مكرر أو بناءً على طلب العضو..."
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>
      </SharedEditModal>
    </div>
  );
}
