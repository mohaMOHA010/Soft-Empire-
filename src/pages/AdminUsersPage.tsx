import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { applySeoMetadata } from '../lib/seo';
import { UsersAdminSection } from '../components/admin/users/UsersAdminSection';

export function AdminUsersPage({
  onNavigate,
}: {
  onNavigate: (path: string, options?: { replace?: boolean }) => void;
}) {
  const { user, loading: authLoading, hasPermission, hasAnyPermission } = useAuth();

  const canAccessPage =
    user?.role === 'admin' ||
    hasAnyPermission(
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
      'support.manage',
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
          <p className="text-xs font-bold text-[var(--link-and-active)]">
            إدارة الحسابات والصلاحيات
          </p>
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
        </div>
      </div>

      <UsersAdminSection onNavigate={onNavigate} />
    </div>
  );
}
