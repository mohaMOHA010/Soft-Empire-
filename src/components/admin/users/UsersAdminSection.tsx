import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  KeyRound,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  UserX,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { ApiError, apiRequest, resolveApiUrl } from '../../../lib/api';
import type { AdminUserListItem, ModerationFlag } from '../../../types';
import { SharedEditModal } from '../shared/SharedEditModal';

const ROLE_AR: Record<string, string> = {
  admin: 'مدير',
  staff: 'موظف',
  user: 'مستخدم',
};

const STATUS_AR: Record<string, string> = {
  active: 'نشط',
  invited: 'مدعو',
  disabled: 'معطل',
};

const MODERATION_AR: Record<ModerationFlag, string> = {
  ok: 'سليم',
  watch: 'تحت المراقبة',
  muted: 'مكتوم',
};

type SortKey =
  | 'created_at'
  | 'last_login_at'
  | 'submission_count'
  | 'name'
  | 'username';

export function UsersAdminSection({
  onNavigate,
}: {
  onNavigate: (path: string, options?: { replace?: boolean }) => void;
}) {
  const { user, hasPermission } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<AdminUserListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [queryInput, setQueryInput] = useState('');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey | ''>('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  // Invite modal/drawer state
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [invitePending, setInvitePending] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [createdInviteUrl, setCreatedInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [togglingUserId, setTogglingUserId] = useState<string | number | null>(
    null
  );
  const [exportingMode, setExportingMode] = useState<'all' | 'contacts' | null>(
    null
  );

  // Moderation edit modal
  const [moderationTarget, setModerationTarget] =
    useState<AdminUserListItem | null>(null);
  const [moderationFlag, setModerationFlag] = useState<ModerationFlag>('ok');
  const [moderationReason, setModerationReason] = useState('');
  const [moderationSaving, setModerationSaving] = useState(false);
  const [moderationError, setModerationError] = useState<string | null>(null);

  // Permanent delete modal
  const [deleteTarget, setDeleteTarget] = useState<AdminUserListItem | null>(
    null
  );
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [deleteSaving, setDeleteSaving] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isAdmin = user?.role === 'admin';
  const canViewUsers =
    isAdmin ||
    hasPermission('users.view') ||
    hasPermission('users.manage') ||
    hasPermission('users.invite');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(queryInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  const loadUsers = useCallback(async () => {
    if (!user || !canViewUsers) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '25');
      if (query) params.set('query', query);
      if (sortBy) {
        params.set('sort', sortBy);
        params.set('dir', sortDir);
      }
      const res = await apiRequest<{
        users: AdminUserListItem[];
        total?: number;
        page?: number;
        totalPages?: number;
      }>(`/api/admin/users?${params.toString()}`);
      setUsers(res.users || []);
      setTotal(Number(res.total ?? (res.users?.length || 0)));
      setTotalPages(Number(res.totalPages ?? 1));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر تحميل قائمة المستخدمين'
      );
    } finally {
      setLoading(false);
    }
  }, [canViewUsers, page, query, sortBy, sortDir, user]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleSort = (column: SortKey) => {
    if (sortBy === column) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortDir('desc');
    }
    setPage(1);
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (invitePending) return;
    setInviteError(null);
    setCreatedInviteUrl(null);
    setInvitePending(true);
    try {
      const res = await apiRequest<{
        ok: boolean;
        invitePath: string;
      }>('/api/admin/users/invite', {
        method: 'POST',
        body: {
          email: inviteEmail.trim().toLowerCase(),
          name: inviteName.trim(),
        },
      });
      const fullUrl = `${window.location.origin}${res.invitePath}`;
      setCreatedInviteUrl(fullUrl);
      setInviteEmail('');
      setInviteName('');
      showToast('تم إنشاء دعوة الموظف بنجاح.', 'success');
      await loadUsers();
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'تعذر إنشاء الدعوة');
    } finally {
      setInvitePending(false);
    }
  };

  const handleToggleStatus = async (target: AdminUserListItem) => {
    if (togglingUserId !== null) return;
    setTogglingUserId(target.id);
    const encodedId = encodeURIComponent(String(target.id));
    const endpoint =
      target.status === 'disabled'
        ? `/api/admin/users/${encodedId}/enable`
        : `/api/admin/users/${encodedId}/disable`;
    try {
      await apiRequest(endpoint, { method: 'POST', body: {} });
      showToast(
        target.status === 'disabled'
          ? 'تم إعادة تفعيل الحساب بنجاح.'
          : 'تم تعطيل الحساب وإنهاء جلساته فوراً.',
        'success'
      );
      await loadUsers();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر تغيير حالة الحساب',
        'error'
      );
    } finally {
      setTogglingUserId(null);
    }
  };

  const handleOpenModerationModal = (target: AdminUserListItem) => {
    setModerationTarget(target);
    setModerationFlag(target.moderation_flag || 'ok');
    setModerationReason('');
    setModerationError(null);
  };

  const handleModerationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moderationTarget || moderationSaving) return;
    setModerationSaving(true);
    setModerationError(null);
    try {
      const encodedId = encodeURIComponent(String(moderationTarget.id));
      await apiRequest(`/api/admin/users/${encodedId}/moderation`, {
        method: 'POST',
        body: {
          moderation_flag: moderationFlag,
          reason: moderationReason.trim(),
        },
      });
      setUsers((prev) =>
        prev.map((u) =>
          String(u.id) === String(moderationTarget.id)
            ? { ...u, moderation_flag: moderationFlag }
            : u
        )
      );
      showToast('تم تحديث حالة الإشراف للمستخدم بنجاح.', 'success');
      setModerationTarget(null);
    } catch (err) {
      setModerationError(
        err instanceof Error ? err.message : 'تعذر تحديث حالة الإشراف'
      );
    } finally {
      setModerationSaving(false);
    }
  };

  const handleOpenDeleteModal = (target: AdminUserListItem) => {
    setDeleteTarget(target);
    setDeleteConfirmInput('');
    setDeleteError(null);
  };

  const normalizedDeleteConfirm = deleteConfirmInput.trim().startsWith('@')
    ? deleteConfirmInput.trim().slice(1)
    : deleteConfirmInput.trim();
  const isDeleteConfirmValid = Boolean(
    deleteTarget?.username &&
      normalizedDeleteConfirm === deleteTarget.username
  );

  const handleDeleteUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget || deleteSaving || !isDeleteConfirmValid) return;
    setDeleteSaving(true);
    setDeleteError(null);
    try {
      const encodedId = encodeURIComponent(String(deleteTarget.id));
      await apiRequest(`/api/admin/users/${encodedId}`, {
        method: 'DELETE',
        body: { confirm: normalizedDeleteConfirm },
      });
      showToast('تم حذف الحساب نهائياً.', 'success');
      setDeleteTarget(null);
      await loadUsers();
    } catch (err) {
      if (err instanceof ApiError && err.data) {
        const blockedBy = Array.isArray(err.data.blockedBy)
          ? (err.data.blockedBy as string[]).filter(Boolean)
          : [];
        const detail =
          typeof err.data.detail === 'string' && err.data.detail.trim()
            ? err.data.detail.trim()
            : '';
        const parts = [err.message];
        if (blockedBy.length > 0) {
          parts.push(`المراجع المرتبطة: ${blockedBy.join('، ')}`);
        } else if (detail) {
          parts.push(detail);
        }
        setDeleteError(parts.join(' — '));
      } else {
        setDeleteError(
          err instanceof Error ? err.message : 'تعذر حذف الحساب نهائياً'
        );
      }
    } finally {
      setDeleteSaving(false);
    }
  };

  const handleExportCsv = async (fields: 'all' | 'contacts') => {
    if (!isAdmin || exportingMode) return;
    setExportingMode(fields);
    try {
      const response = await fetch(
        resolveApiUrl(`/api/admin/export/users?fields=${fields}`),
        { credentials: 'include' }
      );
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || 'تعذر تصدير ملف CSV');
      }
      const blob = await response.blob();
      const today = new Date().toISOString().slice(0, 10);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `soft-empire-users-${today}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast('تم تحميل ملف المستخدمين بنجاح.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر تصدير بيانات المستخدمين',
        'error'
      );
    } finally {
      setExportingMode(null);
    }
  };

  const handleCopyInvite = async () => {
    if (!createdInviteUrl) return;
    try {
      await navigator.clipboard.writeText(createdInviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar: Search, Refresh, Invite, Admin CSV Export */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
          <input
            type="search"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="بحث بالاسم أو اسم المستخدم أو البريد أو الهاتف..."
            aria-label="بحث في المستخدمين"
            className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface)] pr-10 pl-4 py-2 text-xs sm:text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-[var(--text-muted)] px-1">
            الإجمالي: {total.toLocaleString('en-US')}
          </span>

          <button
            type="button"
            onClick={() => void loadUsers()}
            className="cursor-pointer inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--link-and-active)] hover:border-[var(--brand)]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                disabled={exportingMode !== null}
                onClick={() => void handleExportCsv('all')}
                className="cursor-pointer inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5 text-[var(--link-and-active)]" />
                <span>
                  {exportingMode === 'all' ? 'جاري التصدير...' : 'تصدير الكل CSV'}
                </span>
              </button>
              <button
                type="button"
                disabled={exportingMode !== null}
                onClick={() => void handleExportCsv('contacts')}
                className="cursor-pointer inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5 text-[var(--success)]" />
                <span>
                  {exportingMode === 'contacts'
                    ? 'جاري التصدير...'
                    : 'تصدير بيانات التواصل'}
                </span>
              </button>
            </>
          )}

          {(isAdmin || hasPermission('users.invite')) && (
            <button
              type="button"
              onClick={() => {
                setInviteOpen((prev) => !prev);
                setInviteError(null);
              }}
              className="cursor-pointer inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
            >
              <UserPlus className="h-4 w-4" />
              <span>دعوة موظف</span>
            </button>
          )}
        </div>
      </div>

      {/* Invite Staff Drawer / Card */}
      {inviteOpen && (isAdmin || hasPermission('users.invite')) && (
        <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-extrabold text-[var(--ink)]">
            إنشاء دعوة موظف جديد
          </h2>

          <form
            onSubmit={handleInviteSubmit}
            className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-5 space-y-1">
              <label
                htmlFor="staff-invite-email"
                className="block text-xs font-semibold text-[var(--text-muted)]"
              >
                البريد الإلكتروني للموظف
              </label>
              <input
                id="staff-invite-email"
                type="email"
                dir="ltr"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="staff@soft-empire.com"
                className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-4 space-y-1">
              <label
                htmlFor="staff-invite-name"
                className="block text-xs font-semibold text-[var(--text-muted)]"
              >
                اسم الموظف
              </label>
              <input
                id="staff-invite-name"
                type="text"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="مثال: أحمد محمد"
                className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={invitePending}
                className="cursor-pointer w-full min-h-[42px] rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:opacity-60"
              >
                {invitePending ? 'جاري الإنشاء...' : 'إرسال وإنشاء الرابط'}
              </button>
            </div>
          </form>

          {inviteError && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs text-[var(--danger)]"
            >
              {inviteError}
            </div>
          )}

          {createdInviteUrl && (
            <div className="rounded-2xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4 space-y-2">
              <div className="text-xs font-bold text-[var(--success)]">
                انسخ رابط الدعوة الآن وأرسله للموظف (يظهر مرة واحدة فقط):
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  readOnly
                  dir="ltr"
                  value={createdInviteUrl}
                  aria-label="رابط دعوة الموظف"
                  className="flex-1 min-h-[40px] rounded-xl border border-[var(--success-border)] bg-[var(--surface)] px-3 py-2 font-mono text-xs text-[var(--ink)]"
                />
                <button
                  type="button"
                  onClick={() => void handleCopyInvite()}
                  className="cursor-pointer inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[var(--success)] px-4 py-2 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:opacity-90"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copied ? 'تم النسخ' : 'نسخ الرابط'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-sm text-[var(--danger)]">
          {error}
        </div>
      )}

      {/* Users Sortable Table */}
      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs sm:text-sm">
            <thead className="border-b border-[var(--divider)] bg-[var(--surface-muted)] text-xs text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3 font-bold">
                  <button
                    type="button"
                    onClick={() => handleSort('name')}
                    className="cursor-pointer inline-flex items-center gap-1 hover:text-[var(--ink)]"
                  >
                    <span>الاسم / الحساب</span>
                    <ArrowUpDown className="h-3.5 w-3.5" />
                  </button>
                </th>
                <th className="px-4 py-3 font-bold">
                  <button
                    type="button"
                    onClick={() => handleSort('username')}
                    className="cursor-pointer inline-flex items-center gap-1 hover:text-[var(--ink)]"
                  >
                    <span>اسم المستخدم والهاتف</span>
                    <ArrowUpDown className="h-3.5 w-3.5" />
                  </button>
                </th>
                <th className="px-4 py-3 font-bold">الدور والحالة</th>
                <th className="px-4 py-3 font-bold">
                  <button
                    type="button"
                    onClick={() => handleSort('submission_count')}
                    className="cursor-pointer inline-flex items-center gap-1 hover:text-[var(--ink)]"
                  >
                    <span>التقديمات</span>
                    <ArrowUpDown className="h-3.5 w-3.5" />
                  </button>
                </th>
                <th className="px-4 py-3 font-bold">
                  <button
                    type="button"
                    onClick={() => handleSort('last_login_at')}
                    className="cursor-pointer inline-flex items-center gap-1 hover:text-[var(--ink)]"
                  >
                    <span>آخر دخول</span>
                    <ArrowUpDown className="h-3.5 w-3.5" />
                  </button>
                </th>
                <th className="px-4 py-3 font-bold">
                  <button
                    type="button"
                    onClick={() => handleSort('created_at')}
                    className="cursor-pointer inline-flex items-center gap-1 hover:text-[var(--ink)]"
                  >
                    <span>تاريخ التسجيل</span>
                    <ArrowUpDown className="h-3.5 w-3.5" />
                  </button>
                </th>
                <th className="px-4 py-3 font-bold text-left">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--divider)]">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx}>
                    <td colSpan={7} className="px-4 py-4">
                      <div className="h-8 rounded-xl bg-[var(--surface-muted)] animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-sm text-[var(--text-muted)]"
                  >
                    لا توجد حسابات مطابقة لنتيجة البحث.
                  </td>
                </tr>
              ) : (
                users.map((item) => {
                  const flag = item.moderation_flag || 'ok';
                  return (
                    <tr
                      key={String(item.id)}
                      className="hover:bg-[var(--surface-muted)]/60 transition-colors"
                    >
                      <td className="px-4 py-3.5 align-top">
                        <div className="font-bold text-[var(--ink)]">
                          {item.name}
                        </div>
                        <div
                          dir="ltr"
                          className="font-mono text-xs text-[var(--text-muted)]"
                        >
                          {item.email}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div
                          dir="ltr"
                          className="font-mono text-xs font-semibold text-[var(--link-and-active)]"
                        >
                          {item.username ? `@${item.username}` : '—'}
                        </div>
                        <div
                          dir="ltr"
                          className="font-mono text-xs text-[var(--text-muted)]"
                        >
                          {item.phone || '—'}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--info)]">
                            {ROLE_AR[item.role] || item.role}
                          </span>
                          <span
                            className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                              item.status === 'active'
                                ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]'
                                : item.status === 'invited'
                                  ? 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]'
                                  : 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]'
                            }`}
                          >
                            {STATUS_AR[item.status] || item.status}
                          </span>
                          {flag !== 'ok' && (
                            <span
                              className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                                flag === 'muted'
                                  ? 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]'
                                  : 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]'
                              }`}
                            >
                              {MODERATION_AR[flag]}
                            </span>
                          )}
                        </div>
                        {item.role === 'staff' && (
                          <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                            الصلاحيات: {item.permissionsCount} /{' '}
                            {item.totalPermissionsAvailable}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top font-mono font-bold tabular-nums text-[var(--ink)]">
                        {Number(item.submission_count || 0)}
                      </td>

                      <td className="px-4 py-3.5 align-top text-xs text-[var(--text-muted)]">
                        {item.lastLoginAt
                          ? new Date(item.lastLoginAt).toLocaleString('ar-EG', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })
                          : 'لم يدخل بعد'}
                      </td>

                      <td className="px-4 py-3.5 align-top text-xs text-[var(--text-muted)]">
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleDateString('ar-EG', {
                              dateStyle: 'short',
                            })
                          : '—'}
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {item.role === 'staff' &&
                            (isAdmin || hasPermission('permissions.manage')) && (
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigate(
                                    `/admin/users/${encodeURIComponent(
                                      String(item.id)
                                    )}/permissions`
                                  )
                                }
                                className="cursor-pointer inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--info)] hover:opacity-90"
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                                <span>الصلاحيات</span>
                              </button>
                            )}

                          {(isAdmin || hasPermission('users.manage')) &&
                            String(item.id) !== String(user?.id) && (
                              <button
                                type="button"
                                onClick={() => handleOpenModerationModal(item)}
                                className="cursor-pointer inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink)] hover:border-[var(--brand)]"
                              >
                                <ShieldAlert className="h-3.5 w-3.5 text-[var(--warning)]" />
                                <span>الإشراف</span>
                              </button>
                            )}

                          {(isAdmin || hasPermission('users.manage')) &&
                            String(item.id) !== String(user?.id) &&
                            item.status !== 'invited' && (
                              <button
                                type="button"
                                disabled={
                                  String(togglingUserId ?? '') === String(item.id)
                                }
                                onClick={() => void handleToggleStatus(item)}
                                className={`cursor-pointer inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold disabled:opacity-50 ${
                                  item.status === 'disabled'
                                    ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)] hover:opacity-90'
                                    : 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)] hover:opacity-90'
                                }`}
                              >
                                {item.status === 'disabled' ? (
                                  <>
                                    <ShieldCheck className="h-3.5 w-3.5" />
                                    <span>تفعيل</span>
                                  </>
                                ) : (
                                  <>
                                    <UserX className="h-3.5 w-3.5" />
                                    <span>تعطيل</span>
                                  </>
                                )}
                              </button>
                            )}

                          {isAdmin &&
                            hasPermission('users.manage') &&
                            String(item.id) !== String(user?.id) && (
                              <button
                                type="button"
                                onClick={() => handleOpenDeleteModal(item)}
                                className="cursor-pointer inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--danger)] hover:opacity-90"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>حذف نهائي</span>
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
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

      {/* Moderation Edit Modal */}
      <SharedEditModal
        open={Boolean(moderationTarget)}
        title={`حالة الإشراف: ${moderationTarget?.name || ''}`}
        subtitle={
          moderationTarget
            ? `التحكم في صلاحية النشر والتعليق للحساب (${moderationTarget.email})`
            : undefined
        }
        onClose={() => {
          if (!moderationSaving) setModerationTarget(null);
        }}
        onSubmit={handleModerationSubmit}
        submitLabel="حفظ الحالة"
        isValid={['ok', 'watch', 'muted'].includes(moderationFlag)}
        saving={moderationSaving}
        error={moderationError}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-1.5">
          <label
            htmlFor="moderation-flag-select"
            className="block text-xs font-bold text-[var(--ink)]"
          >
            حالة الإشراف
          </label>
          <select
            id="moderation-flag-select"
            value={moderationFlag}
            onChange={(e) => setModerationFlag(e.target.value as ModerationFlag)}
            className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          >
            <option value="ok">سليم — مسموح بالتعليق وتقديم الروابط</option>
            <option value="watch">تحت المراقبة — متابعة نشاط الحساب</option>
            <option value="muted">مكتوم — منع التعليق وتقديم الروابط والمشاكل</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="moderation-reason-input"
            className="block text-xs font-bold text-[var(--ink)]"
          >
            سبب التغيير (اختياري — يُسجّل في سجل المراجعة)
          </label>
          <textarea
            id="moderation-reason-input"
            rows={2}
            value={moderationReason}
            onChange={(e) => setModerationReason(e.target.value)}
            placeholder="مثال: تكرار روابط مخالفة..."
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>
      </SharedEditModal>

      {/* Permanent User Delete Modal */}
      <SharedEditModal
        open={Boolean(deleteTarget)}
        title={`حذف الحساب نهائياً: ${deleteTarget?.name || ''}`}
        subtitle={deleteTarget ? deleteTarget.email : undefined}
        onClose={() => {
          if (!deleteSaving) setDeleteTarget(null);
        }}
        onSubmit={handleDeleteUserSubmit}
        submitLabel="حذف نهائي"
        isValid={isDeleteConfirmValid}
        saving={deleteSaving}
        error={deleteError}
        maxWidthClass="max-w-md"
      >
        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5 text-xs leading-relaxed font-bold text-[var(--danger)]">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <p>
            الحساب وجلساته هيتمسحوا نهائيًا. تعليقاته ومواضيعه تفضل ظاهرة باسم مستخدم محذوف. سجل المراجعة يحتفظ بالإيميل.
          </p>
        </div>

        {deleteTarget?.username ? (
          <div className="space-y-1.5">
            <label
              htmlFor="delete-user-confirm-input"
              className="block text-xs font-bold text-[var(--ink)]"
            >
              اكتب{' '}
              <span dir="ltr" className="font-mono text-[var(--danger)]">
                @{deleteTarget.username}
              </span>{' '}
              للتأكيد
            </label>
            <input
              id="delete-user-confirm-input"
              type="text"
              dir="ltr"
              autoComplete="off"
              value={deleteConfirmInput}
              onChange={(e) => setDeleteConfirmInput(e.target.value)}
              placeholder={`@${deleteTarget.username}`}
              className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 font-mono text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--danger)] focus:outline-none"
            />
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] p-3 text-xs font-bold text-[var(--warning)]">
            هذا الحساب لا يملك اسم مستخدم (@username) للتأكيد بالحرف — يمكنك استخدام خيار التعطيل بدلاً من الحذف النهائي.
          </div>
        )}
      </SharedEditModal>
    </div>
  );
}
