import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, ScrollText } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import type { AuditLogItem } from '../types';

const AUDIT_PAGE_LIMIT = 12;

export function AdminAuditPage({
  onNavigate,
}: {
  onNavigate: (path: string, options?: { replace?: boolean }) => void;
}) {
  const { user, loading: authLoading, hasPermission, hasAnyPermission } = useAuth();

  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [page, setPage] = useState<number>(1);
  const [total, setTotal] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const canViewAudit = hasPermission('audit.view');
  const canAccessAdminPanel =
    user?.role === 'admin' ||
    hasAnyPermission(
      'orders.view',
      'boardviews.manage',
      'videos.manage',
      'maintenance.manage',
      'services.manage',
      'courses.manage',
      'servers.manage',
      'users.manage',
      'audit.view'
    );

  useEffect(() => {
    applySeoMetadata({
      title: 'سجل المراجعة (Audit Log) – Soft Empire',
      description: 'متابعة سجل الإجراءات الإدارية وعمليات الدخول والتعديلات.',
      path: '/admin/audit',
    });
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      onNavigate('/login?next=%2Fadmin%2Faudit', { replace: true });
      return;
    }
    if (!canViewAudit) {
      onNavigate('/no-access', { replace: true });
    }
  }, [authLoading, canViewAudit, onNavigate, user]);

  const loadAudit = useCallback(async () => {
    if (!user || !canViewAudit) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(AUDIT_PAGE_LIMIT),
      });
      if (actionFilter && actionFilter !== 'all') {
        params.set('action', actionFilter);
      }
      const res = await apiRequest<{
        logs: AuditLogItem[];
        actions: string[];
        total?: number;
        totalPages?: number;
      }>(`/api/admin/audit?${params.toString()}`);
      setLogs(res.logs || []);
      setActions(res.actions || []);
      setTotal(Number(res.total ?? res.logs?.length ?? 0));
      setTotalPages(Number(res.totalPages ?? 0));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل سجل المراجعة');
    } finally {
      setLoading(false);
    }
  }, [actionFilter, canViewAudit, page, user]);

  useEffect(() => {
    if (!authLoading && user && canViewAudit) {
      void loadAudit();
    }
  }, [authLoading, canViewAudit, loadAudit, user]);

  if (authLoading || !user || !canViewAudit) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="glass-card h-72 rounded-3xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
            <ScrollText className="h-4 w-4" />
            <span>الأمان والمراقبة</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            سجل المراجعة ({total.toLocaleString('en-US')})
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="audit-action-filter" className="sr-only">
            تصفية حسب نوع الإجراء
          </label>
          <select
            id="audit-action-filter"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            className="min-h-[40px] rounded-xl border border-sky-400/20 bg-[#0D1324] px-3 py-2 text-xs font-semibold text-white focus:border-[#2F6BFF] focus:outline-none"
          >
            <option value="all">كل الإجراءات</option>
            {actions.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void loadAudit()}
            className="cursor-pointer inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0D1324] px-3.5 py-2 text-xs font-bold text-cyan-300 hover:border-cyan-400/50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>

          {canAccessAdminPanel && (
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="cursor-pointer min-h-[40px] rounded-xl border border-slate-700 bg-[#0D1324] px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-[#2F6BFF]"
            >
              لوحة الإدارة
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-16 rounded-2xl border border-[#1e293b] bg-slate-900/40 animate-pulse"
            />
          ))}
        </div>
      ) : logs.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
          لا توجد سجلات مطابقة في هذا التصنيف.
        </div>
      ) : (
        <div className="space-y-3">
          {logs.map((row) => (
            <div
              key={row.id}
              className="glass-card rounded-2xl p-4 border border-sky-400/15 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    dir="ltr"
                    className="rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-xs font-bold text-cyan-200"
                  >
                    {row.action}
                  </span>
                  <span dir="ltr" className="font-mono text-xs font-bold text-white">
                    {row.actor_email}
                  </span>
                  <span className="text-xs text-slate-400">
                    ← {row.target_type} ({row.target_id})
                  </span>
                </div>
                {row.details && row.details !== '{}' && (
                  <p
                    dir="ltr"
                    className="font-mono text-[11px] text-slate-400 break-all"
                  >
                    {row.details}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 shrink-0">
                <span dir="ltr" className="font-mono">
                  {row.ip}
                </span>
                <span>·</span>
                <span>
                  {new Date(row.created_at).toLocaleString('ar-EG', {
                    dateStyle: 'short',
                    timeStyle: 'medium',
                  })}
                </span>
              </div>
            </div>
          ))}

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border border-[#1e293b] bg-[#0D1324] px-4 py-2 text-xs font-bold text-slate-200 hover:border-cyan-400/50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
                <span>السابق</span>
              </button>

              <span className="px-3 font-mono text-xs font-bold tabular-nums text-cyan-300">
                {page} / {totalPages}
              </span>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border border-[#1e293b] bg-[#0D1324] px-4 py-2 text-xs font-bold text-slate-200 hover:border-cyan-400/50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span>التالي</span>
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
