import { useEffect } from 'react';
import { LogOut, Mail, Shield, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { applySeoMetadata } from '../lib/seo';

const ROLE_LABELS: Record<string, string> = {
  admin: 'مدير النظام',
  staff: 'موظف',
  user: 'حساب مستخدم',
};

export function AccountPage({
  onNavigate,
}: {
  onNavigate: (path: string, options?: { replace?: boolean }) => void;
}) {
  const { user, firebaseUser, loading, logout, hasAnyPermission } = useAuth();
  const canAccessAdminPanel =
    user?.role === 'admin' ||
    (user?.role === 'staff' &&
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
      ));

  useEffect(() => {
    applySeoMetadata({
      title: 'حسابي – Soft Empire',
      description: 'تفاصيل الحساب الشخصي في Soft Empire.',
      path: '/account',
    });
  }, []);

  useEffect(() => {
    if (!loading && !user && !firebaseUser) {
      onNavigate('/login?next=%2Faccount', { replace: true });
    }
  }, [firebaseUser, loading, onNavigate, user]);

  if (loading || (!user && !firebaseUser)) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="glass-card h-64 rounded-3xl animate-pulse" />
      </div>
    );
  }

  const displayName = user?.name || firebaseUser?.displayName || user?.email || '';
  const displayEmail = user?.email || firebaseUser?.email || '';
  const roleLabel = ROLE_LABELS[user?.role || 'user'] || 'مستخدم';

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:py-14 space-y-6">
      <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6 border border-sky-400/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
          <div className="flex items-center gap-4">
            <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#2F6BFF]/20 text-cyan-300 border border-[#2F6BFF]/35">
              <UserIcon className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white">
                {displayName}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1">
                <span className="inline-flex items-center gap-1" dir="ltr">
                  <Mail className="h-3.5 w-3.5 text-cyan-300" />
                  {displayEmail}
                </span>
              </div>
            </div>
          </div>

          <span className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-bold text-cyan-200">
            <Shield className="h-3.5 w-3.5" />
            <span>{roleLabel}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="rounded-2xl border border-slate-800/80 bg-[#0A0E1A]/75 p-4 space-y-1">
            <div className="text-xs text-slate-400">حالة الحساب</div>
            <div className="font-bold text-emerald-300">نشط</div>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-[#0A0E1A]/75 p-4 space-y-1">
            <div className="text-xs text-slate-400">آخر تسجيل دخول</div>
            <div className="font-bold text-white" dir="ltr">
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
                className="cursor-pointer min-h-[42px] rounded-xl bg-[#2F6BFF] px-5 py-2 text-xs font-bold text-white hover:bg-[#2558DB]"
              >
                لوحة الإدارة
              </button>
            )}
            {user?.role === 'staff' && (
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="cursor-pointer min-h-[42px] rounded-xl bg-[#2F6BFF] px-5 py-2 text-xs font-bold text-white hover:bg-[#2558DB]"
              >
                لوحة العمل
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('/services')}
              className="cursor-pointer min-h-[42px] rounded-xl border border-sky-400/25 bg-[#0D1324] px-5 py-2 text-xs font-bold text-slate-200 hover:text-white"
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
            className="cursor-pointer inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/20"
          >
            <LogOut className="h-4 w-4" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </div>
    </div>
  );
}
