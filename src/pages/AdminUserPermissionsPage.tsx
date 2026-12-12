import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, KeyRound, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import type { AuthSessionUser, PermissionMeta } from '../types';

export function AdminUserPermissionsPage({
  userId,
  onNavigate,
}: {
  userId: string;
  onNavigate: (path: string, options?: { replace?: boolean }) => void;
}) {
  const { user, loading: authLoading, hasPermission } = useAuth();
  const { showToast } = useToast();

  const [targetUser, setTargetUser] = useState<AuthSessionUser | null>(null);
  const [permissions, setPermissions] = useState<PermissionMeta[]>([]);
  const [grantedKeys, setGrantedKeys] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const canManage = hasPermission('permissions.manage');

  useEffect(() => {
    applySeoMetadata({
      title: 'صلاحيات الموظف – Soft Empire',
      description: 'تحديد ومنح وسحب صلاحيات الموظف بدقة.',
      path: `/admin/users/${encodeURIComponent(userId)}/permissions`,
    });
  }, [userId]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      onNavigate(
        `/login?next=${encodeURIComponent(
          `/admin/users/${encodeURIComponent(userId)}/permissions`
        )}`,
        {
          replace: true,
        }
      );
      return;
    }
    if (!canManage) {
      onNavigate('/no-access', { replace: true });
    }
  }, [authLoading, canManage, onNavigate, user, userId]);

  const loadPermissions = useCallback(async () => {
    if (!user || !canManage) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{
        user: AuthSessionUser;
        permissions: PermissionMeta[];
        grantedKeys: string[];
      }>(`/api/admin/users/${encodeURIComponent(userId)}/permissions`);
      setTargetUser(res.user);
      setPermissions(res.permissions || []);
      setGrantedKeys(new Set(res.grantedKeys || []));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل صلاحيات الموظف');
    } finally {
      setLoading(false);
    }
  }, [canManage, user, userId]);

  useEffect(() => {
    if (!authLoading && user && canManage) {
      void loadPermissions();
    }
  }, [authLoading, canManage, loadPermissions, user]);

  const handleToggle = async (permKey: string, nextGrant: boolean) => {
    if (busyKey || targetUser?.role !== 'staff') return;
    setBusyKey(permKey);
    try {
      await apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/permissions/toggle`, {
        method: 'POST',
        body: { key: permKey, grant: nextGrant },
      });
      setGrantedKeys((prev) => {
        const next = new Set(prev);
        if (nextGrant) next.add(permKey);
        else next.delete(permKey);
        return next;
      });
      showToast(
        nextGrant ? 'تم منح الصلاحية وتفعيلها فوراً.' : 'تم سحب الصلاحية.',
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر تعديل الصلاحية',
        'error'
      );
    } finally {
      setBusyKey(null);
    }
  };

  if (authLoading || !user || !canManage) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="glass-card h-72 rounded-3xl animate-pulse" />
      </div>
    );
  }

  const grouped = new Map<string, PermissionMeta[]>();
  for (const p of permissions) {
    const list = grouped.get(p.group_ar) || [];
    list.push(p);
    grouped.set(p.group_ar, list);
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('/admin/users')}
          className="cursor-pointer inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-700 bg-[#0D1324] px-4 py-2 text-xs font-bold text-slate-200 hover:border-[#2F6BFF]"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة لقائمة الموظفين</span>
        </button>
      </div>

      {loading ? (
        <div className="glass-card h-64 rounded-3xl animate-pulse" />
      ) : error || !targetUser ? (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-sm text-rose-200">
          {error || 'المستخدم غير موجود.'}
        </div>
      ) : (
        <>
          <div className="glass-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-sky-400/20">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-cyan-300" />
                <h1 className="text-xl sm:text-2xl font-extrabold text-white">
                  صلاحيات {targetUser.name}
                </h1>
              </div>
              <p className="font-mono text-xs text-slate-400" dir="ltr">
                {targetUser.email}
              </p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-4 py-2 text-xs font-bold text-cyan-200">
              <ShieldCheck className="h-4 w-4" />
              <span>
                {grantedKeys.size} / {permissions.length} صلاحية مفعلة
              </span>
            </div>
          </div>

          {targetUser.role !== 'staff' && (
            <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 text-xs font-semibold text-amber-200">
              {targetUser.role === 'admin'
                ? 'هذا الحساب بصلاحية مدير النظام (admin) ويمتلك جميع الصلاحيات تلقائياً.'
                : 'تعديل الصلاحيات الفردية متاح لحسابات الموظفين (staff) فقط.'}
            </div>
          )}

          <div className="space-y-5">
            {Array.from(grouped.entries()).map(([groupName, groupItems]) => (
              <section
                key={groupName}
                className="glass-card rounded-3xl p-5 sm:p-6 space-y-4 border border-sky-400/15"
              >
                <h2 className="text-base font-extrabold text-cyan-300 border-b border-slate-800/80 pb-2.5">
                  {groupName}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {groupItems.map((perm) => {
                    const checked = grantedKeys.has(perm.key);
                    const disabled =
                      targetUser.role !== 'staff' || busyKey === perm.key;
                    return (
                      <label
                        key={perm.key}
                        className={`flex items-start gap-3 rounded-2xl border p-4 transition-colors ${
                          checked
                            ? 'border-[#2F6BFF]/60 bg-[#2F6BFF]/10'
                            : 'border-slate-800/80 bg-[#0A0E1A]/75 hover:border-slate-700'
                        } ${disabled ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={disabled}
                          onChange={(e) =>
                            void handleToggle(perm.key, e.target.checked)
                          }
                          className="mt-1 h-4 w-4 rounded border-slate-600 bg-slate-900 text-[#2F6BFF] focus:ring-2 focus:ring-[#2F6BFF]"
                        />
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-white">
                              {perm.label_ar}
                            </span>
                            <span
                              dir="ltr"
                              className="font-mono text-[11px] text-slate-400"
                            >
                              {perm.key}
                            </span>
                          </div>
                          <p className="text-xs leading-5 text-slate-400">
                            {perm.description_ar}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
