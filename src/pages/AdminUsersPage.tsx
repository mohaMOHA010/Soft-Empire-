import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import type { AdminUserListItem } from '../types';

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

export function AdminUsersPage({
  onNavigate,
}: {
  onNavigate: (path: string, options?: { replace?: boolean }) => void;
}) {
  const { user, loading: authLoading, hasPermission, hasAnyPermission } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<AdminUserListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Invite modal/drawer state
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [invitePending, setInvitePending] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [createdInviteUrl, setCreatedInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [togglingUserId, setTogglingUserId] = useState<string | number | null>(null);

  const canAccessPage = hasAnyPermission(
    'users.view',
    'users.invite',
    'users.manage',
    'permissions.manage'
  );
  const canAccessAdminPanel =
    user?.role === 'admin' ||
    hasAnyPermission(
      'orders.view',
      'boardviews.manage',
      'videos.manage',
      'maintenance.manage',
      'site_videos.manage',
      'isp_videos.manage',
      'services.manage',
      'courses.manage',
      'servers.manage',
      'users.manage',
      'audit.view'
    );

  useEffect(() => {
    applySeoMetadata({
      title: 'إدارة الموظفين والمستخدمين – Soft Empire',
      description: 'قائمة المستخدمين ودعوة الموظفين وإدارة الصلاحيات.',
      path: '/admin/users',
    });
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      onNavigate('/login?next=%2Fadmin%2Fusers', { replace: true });
      return;
    }
    if (!canAccessPage) {
      onNavigate('/no-access', { replace: true });
    }
  }, [authLoading, canAccessPage, onNavigate, user]);

  const loadUsers = useCallback(async () => {
    if (!user || !canAccessPage) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ users: AdminUserListItem[] }>('/api/admin/users');
      setUsers(res.users || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل قائمة المستخدمين');
    } finally {
      setLoading(false);
    }
  }, [canAccessPage, user]);

  useEffect(() => {
    if (!authLoading && user && canAccessPage) {
      void loadUsers();
    }
  }, [authLoading, canAccessPage, loadUsers, user]);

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

  if (authLoading || !user || !canAccessPage) {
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
          <p className="text-xs font-bold text-[var(--link-and-active)]">إدارة الحسابات والصلاحيات</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--ink)]">
            الموظفون والمستخدمون
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canAccessAdminPanel && (
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="cursor-pointer min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)]"
            >
              لوحة الإدارة
            </button>
          )}
          {hasPermission('audit.view') && (
            <button
              type="button"
              onClick={() => onNavigate('/admin/audit')}
              className="cursor-pointer min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)]"
            >
              سجل المراجعة
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadUsers()}
            className="cursor-pointer inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--link-and-active)] hover:border-[var(--brand)]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
          {hasPermission('users.invite') && (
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
      {inviteOpen && hasPermission('users.invite') && (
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
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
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

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 rounded-2xl border border-[var(--border)] bg-[var(--surface)] animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {users.map((item) => (
            <div
              key={item.id}
              className="glass-card rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-extrabold text-[var(--ink)]">
                    {item.name}
                  </span>
                  <span className="rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] px-2.5 py-0.5 text-xs font-bold text-[var(--info)]">
                    {ROLE_AR[item.role] || item.role}
                  </span>
                  <span
                    className={`rounded-lg border px-2.5 py-0.5 text-xs font-bold ${
                      item.status === 'active'
                        ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]'
                        : item.status === 'invited'
                          ? 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]'
                          : 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]'
                    }`}
                  >
                    {STATUS_AR[item.status] || item.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                  <span dir="ltr" className="font-mono text-[var(--ink)]">
                    {item.email}
                  </span>
                  <span>·</span>
                  <span>
                    الصلاحيات:{' '}
                    <strong className="font-mono text-[var(--link-and-active)]">
                      {item.permissionsCount} / {item.totalPermissionsAvailable}
                    </strong>
                  </span>
                  <span>·</span>
                  <span>
                    آخر دخول:{' '}
                    {item.lastLoginAt
                      ? new Date(item.lastLoginAt).toLocaleString('ar-EG', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })
                      : 'لم يدخل بعد'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {item.role === 'staff' && hasPermission('permissions.manage') && (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        `/admin/users/${encodeURIComponent(String(item.id))}/permissions`
                      )
                    }
                    className="cursor-pointer inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--info-border)] bg-[var(--info-bg)] px-3.5 py-1.5 text-xs font-bold text-[var(--info)] hover:opacity-90"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>الصلاحيات</span>
                  </button>
                )}

                {hasPermission('users.manage') &&
                  String(item.id) !== String(user.id) &&
                  item.status !== 'invited' && (
                    <button
                      type="button"
                      disabled={String(togglingUserId ?? '') === String(item.id)}
                      onClick={() => void handleToggleStatus(item)}
                      className={`cursor-pointer inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-bold disabled:opacity-50 ${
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
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
