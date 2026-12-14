import { useEffect } from 'react';
import { Home, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { applySeoMetadata } from '../lib/seo';

export function NoAccessPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const { user } = useAuth();

  useEffect(() => {
    applySeoMetadata({
      title: 'غير مصرح بالوصول – Soft Empire',
      description: 'ليس لديك صلاحية للوصول إلى هذه الصفحة.',
      path: '/no-access',
    });
  }, []);

  const fallbackPath =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'staff'
        ? '/dashboard'
        : user?.role === 'user'
          ? '/account'
          : null;

  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <div className="glass-card rounded-3xl p-8 space-y-5 border border-[var(--danger-border)]">
        <ShieldAlert className="mx-auto h-12 w-12 text-[var(--danger)]" />
        <h1 className="text-2xl font-extrabold text-[var(--ink)]">
          مالكش صلاحية للصفحة دي
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          الحساب الحالي لا يمتلك الصلاحية المطلوبة لفتح هذا القسم.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="cursor-pointer inline-flex w-full sm:w-auto min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-6 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
          >
            <Home className="h-4 w-4" />
            <span>العودة للرئيسية</span>
          </button>

          {fallbackPath && (
            <button
              type="button"
              onClick={() => onNavigate(fallbackPath)}
              className="cursor-pointer inline-flex w-full sm:w-auto min-h-[44px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-6 py-2.5 text-sm font-bold text-[var(--ink)] hover:border-[var(--brand)]"
            >
              الانتقال لحسابي
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
