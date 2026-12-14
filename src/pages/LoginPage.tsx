import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Lock,
  LogIn,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import type { AuthSessionUser, AuthStatusResponse } from '../types';

export function sanitizeNextPath(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return null;
  }
  return trimmed;
}

function getDefaultHomeForUser(user: AuthSessionUser): string {
  if (user.role === 'admin') return '/admin';
  if (user.role === 'staff') return '/dashboard';
  return '/account';
}

export function LoginPage({
  nextPath,
  inviteToken,
  onNavigate,
}: {
  nextPath?: string;
  inviteToken?: string;
  onNavigate: (path: string, options?: { replace?: boolean }) => void;
}) {
  const { user, loading: authLoading, refreshSession } = useAuth();

  const [statusLoading, setStatusLoading] = useState(true);
  const [status, setStatus] = useState<AuthStatusResponse>({
    dbConfigured: true,
    pendingAdminActivation: false,
    setupTokenConfigured: false,
  });

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginPending, setLoginPending] = useState(false);

  // First Admin activation state
  const [activationOpen, setActivationOpen] = useState(false);
  const [adminEmail, setAdminEmail] = useState('admin@soft-empire.com');
  const [setupToken, setSetupToken] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [activationError, setActivationError] = useState<string | null>(null);
  const [activationSuccess, setActivationSuccess] = useState<string | null>(null);
  const [activationPending, setActivationPending] = useState(false);

  // Staff Invite acceptance state
  const [inviteLoading, setInviteLoading] = useState(Boolean(inviteToken));
  const [inviteInfo, setInviteInfo] = useState<{
    valid: boolean;
    email?: string;
    name?: string;
    role?: string;
    error?: string;
  } | null>(null);
  const [inviteName, setInviteName] = useState('');
  const [invitePassword, setInvitePassword] = useState('');
  const [inviteConfirmPassword, setInviteConfirmPassword] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [invitePending, setInvitePending] = useState(false);

  useEffect(() => {
    applySeoMetadata({
      title: 'تسجيل الدخول – Soft Empire',
      description: 'تسجيل الدخول لحسابك أو لوحة الإدارة والموظفين في Soft Empire.',
      path: '/login',
    });
  }, []);

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      try {
        const res = await apiRequest<AuthStatusResponse>('/api/auth/status');
        if (active) {
          setStatus(res);
          if (res.pendingAdminActivation) {
            setActivationOpen(true);
          }
        }
      } catch {
        // leave default
      } finally {
        if (active) setStatusLoading(false);
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!inviteToken) {
      setInviteLoading(false);
      setInviteInfo(null);
      return;
    }
    let active = true;
    setInviteLoading(true);
    const loadInvite = async () => {
      try {
        const res = await apiRequest<{
          valid: boolean;
          email?: string;
          name?: string;
          role?: string;
          error?: string;
        }>(`/api/auth/invite-info?token=${encodeURIComponent(inviteToken)}`);
        if (active) {
          setInviteInfo(res);
          if (res.name) setInviteName(res.name);
        }
      } catch (err) {
        if (active) {
          setInviteInfo({
            valid: false,
            error:
              err instanceof Error ? err.message : 'رابط الدعوة غير صالح أو منتهي.',
          });
        }
      } finally {
        if (active) setInviteLoading(false);
      }
    };
    void loadInvite();
    return () => {
      active = false;
    };
  }, [inviteToken]);

  useEffect(() => {
    if (!authLoading && user && !inviteToken) {
      const safeNext = sanitizeNextPath(nextPath);
      onNavigate(safeNext || getDefaultHomeForUser(user), { replace: true });
    }
  }, [authLoading, inviteToken, nextPath, onNavigate, user]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loginPending) return;
    setLoginError(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      setLoginError('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      return;
    }

    setLoginPending(true);
    try {
      const res = await apiRequest<{
        user: AuthSessionUser;
        permissions: string[];
      }>('/api/auth/login', {
        method: 'POST',
        body: { email: trimmedEmail, password },
      });
      await refreshSession();
      const safeNext = sanitizeNextPath(nextPath);
      onNavigate(safeNext || getDefaultHomeForUser(res.user), { replace: true });
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : 'الإيميل أو الباسورد غير صح'
      );
    } finally {
      setLoginPending(false);
    }
  };

  const handleAdminActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activationPending) return;
    setActivationError(null);
    setActivationSuccess(null);

    if (adminPassword.length < 10) {
      setActivationError('كلمة المرور لازم تكون 10 حروف على الأقل.');
      return;
    }
    if (adminPassword !== adminConfirmPassword) {
      setActivationError('كلمتا المرور غير متطابقتين.');
      return;
    }

    setActivationPending(true);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>(
        '/api/auth/activate-admin',
        {
          method: 'POST',
          body: {
            email: adminEmail.trim().toLowerCase(),
            setupToken: setupToken.trim(),
            password: adminPassword,
            confirmPassword: adminConfirmPassword,
          },
        }
      );
      setActivationSuccess(
        res.message || 'تم تفعيل حساب المدير الأول بنجاح. يمكنك تسجيل الدخول الآن.'
      );
      setStatus((prev) => ({ ...prev, pendingAdminActivation: false }));
      setActivationOpen(false);
      setEmail(adminEmail.trim().toLowerCase());
      setPassword('');
      setSetupToken('');
      setAdminPassword('');
      setAdminConfirmPassword('');
    } catch (err) {
      setActivationError(
        err instanceof Error ? err.message : 'تعذر تفعيل حساب المدير الأول.'
      );
    } finally {
      setActivationPending(false);
    }
  };

  const handleAcceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (invitePending || !inviteToken) return;
    setInviteError(null);

    if (invitePassword.length < 10) {
      setInviteError('كلمة المرور لازم تكون 10 حروف على الأقل.');
      return;
    }
    if (invitePassword !== inviteConfirmPassword) {
      setInviteError('كلمتا المرور غير متطابقتين.');
      return;
    }

    setInvitePending(true);
    try {
      const res = await apiRequest<{
        user: AuthSessionUser;
        permissions: string[];
      }>('/api/auth/accept-invite', {
        method: 'POST',
        body: {
          token: inviteToken,
          name: inviteName.trim(),
          password: invitePassword,
          confirmPassword: inviteConfirmPassword,
        },
      });
      await refreshSession();
      const safeNext = sanitizeNextPath(nextPath);
      onNavigate(safeNext || getDefaultHomeForUser(res.user), { replace: true });
    } catch (err) {
      setInviteError(
        err instanceof Error ? err.message : 'تعذر تفعيل حساب الدعوة.'
      );
    } finally {
      setInvitePending(false);
    }
  };

  if (statusLoading || authLoading) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="glass-card h-72 rounded-3xl animate-pulse" />
      </div>
    );
  }

  if (!status.dbConfigured) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="glass-card rounded-3xl p-8 text-center space-y-4 border border-[var(--warning-border)]">
          <AlertCircle className="mx-auto h-11 w-11 text-[var(--warning)]" />
          <h1 className="text-xl font-extrabold text-[var(--ink)]">
            قاعدة البيانات مش مربوطة
          </h1>
          <p className="text-sm leading-7 text-[var(--text-muted)]">
            ربط قاعدة بيانات D1 غير متاح حالياً في هذه البيئة. باقي أقسام الموقع
            تعمل بشكل طبيعي.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="cursor-pointer inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--brand)] px-6 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
          >
            العودة للرئيسية
          </button>
        </div>
      </div>
    );
  }

  if (inviteToken) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface-muted)] text-[var(--link-and-active)] border border-[var(--border)]">
              <UserCheck className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-extrabold text-[var(--ink)]">
              تفعيل حساب الموظف
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-muted)]">
              أنشئ كلمة مرور قوية لإكمال تفعيل حسابك والدخول إلى لوحة العمل
            </p>
          </div>

          {inviteLoading ? (
            <div className="py-8 text-center text-sm text-[var(--text-muted)]">
              جاري التحقق من رابط الدعوة...
            </div>
          ) : !inviteInfo?.valid ? (
            <div className="space-y-4 text-center">
              <div
                role="alert"
                className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-sm text-[var(--danger)]"
              >
                {inviteInfo?.error || 'رابط الدعوة غير صالح أو منتهي الصلاحية.'}
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className="cursor-pointer w-full min-h-[44px] rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
              >
                الانتقال لصفحة تسجيل الدخول
              </button>
            </div>
          ) : (
            <form onSubmit={handleAcceptInvite} className="space-y-4" noValidate>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-xs space-y-1">
                <div className="text-[var(--text-muted)]">البريد الإلكتروني المدعو</div>
                <div className="font-mono text-sm font-bold text-[var(--link-and-active)]" dir="ltr">
                  {inviteInfo.email}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="invite-name"
                  className="block text-xs font-semibold text-[var(--ink)]"
                >
                  الاسم الكامل
                </label>
                <input
                  id="invite-name"
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  required
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/25"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="invite-password"
                  className="block text-xs font-semibold text-[var(--ink)]"
                >
                  كلمة المرور (10 حروف على الأقل)
                </label>
                <input
                  id="invite-password"
                  type="password"
                  autoComplete="new-password"
                  value={invitePassword}
                  onChange={(e) => setInvitePassword(e.target.value)}
                  required
                  minLength={10}
                  maxLength={200}
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/25"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="invite-confirm-password"
                  className="block text-xs font-semibold text-[var(--ink)]"
                >
                  تأكيد كلمة المرور
                </label>
                <input
                  id="invite-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={inviteConfirmPassword}
                  onChange={(e) => setInviteConfirmPassword(e.target.value)}
                  required
                  minLength={10}
                  maxLength={200}
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/25"
                />
              </div>

              {inviteError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger)]"
                >
                  {inviteError}
                </div>
              )}

              <button
                type="submit"
                disabled={invitePending}
                className="cursor-pointer flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-3 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{invitePending ? 'جاري التفعيل...' : 'تفعيل الحساب والدخول'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16 space-y-6">
      <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface-muted)] text-[var(--link-and-active)] border border-[var(--border)]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-[var(--ink)]">تسجيل الدخول</h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)]">
            أدخل بريدك الإلكتروني وكلمة المرور للمتابعة إلى حسابك
          </p>
        </div>

        {activationSuccess && (
          <div
            role="status"
            className="rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3.5 py-3 text-xs font-semibold text-[var(--success)]"
          >
            {activationSuccess}
          </div>
        )}

        <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold text-[var(--ink)]"
            >
              البريد الإلكتروني
            </label>
            <input
              id="login-email"
              type="email"
              dir="ltr"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@soft-empire.com"
              required
              className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/25"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-[var(--ink)]"
            >
              كلمة المرور
            </label>
            <input
              id="login-password"
              type="password"
              dir="ltr"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/25"
            />
          </div>

          {loginError && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger)]"
            >
              {loginError}
            </div>
          )}

          <button
            type="submit"
            disabled={loginPending}
            className="cursor-pointer flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-3 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
          >
            <LogIn className="h-4 w-4" />
            <span>{loginPending ? 'جاري التحقق...' : 'تسجيل الدخول'}</span>
          </button>
        </form>
      </div>

      {/* First Admin Activation Block (shown only while admin row is still invited) */}
      {status.pendingAdminActivation && (
        <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
          <button
            type="button"
            onClick={() => setActivationOpen((prev) => !prev)}
            aria-expanded={activationOpen}
            className="cursor-pointer flex w-full items-center justify-between text-right"
          >
            <span className="inline-flex items-center gap-2 text-sm font-extrabold text-[var(--link-and-active)]">
              <ShieldCheck className="h-4 w-4" />
              <span>تفعيل حساب المدير الأول</span>
            </span>
            <KeyRound className="h-4 w-4 text-[var(--text-faint)]" />
          </button>

          {activationOpen && (
            <>
              {!status.setupTokenConfigured ? (
                <div className="rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] p-3.5 text-xs leading-6 text-[var(--warning)]">
                  متغير <span className="font-mono font-bold">ADMIN_SETUP_TOKEN</span> غير
                  مضبوط في إعدادات الخادم حالياً. أضف الرمز السري في إعدادات البيئة
                  لتتمكن من تفعيل حساب المدير الأول.
                </div>
              ) : (
                <form
                  onSubmit={handleAdminActivate}
                  className="space-y-3 pt-1"
                  noValidate
                >
                  <div className="space-y-1">
                    <label
                      htmlFor="admin-activate-email"
                      className="block text-xs font-semibold text-[var(--text-muted)]"
                    >
                      البريد الإلكتروني للمدير
                    </label>
                    <input
                      id="admin-activate-email"
                      type="email"
                      dir="ltr"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      required
                      className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/25"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="admin-setup-token"
                      className="block text-xs font-semibold text-[var(--text-muted)]"
                    >
                      رمز التفعيل (ADMIN_SETUP_TOKEN)
                    </label>
                    <input
                      id="admin-setup-token"
                      type="password"
                      dir="ltr"
                      value={setupToken}
                      onChange={(e) => setSetupToken(e.target.value)}
                      required
                      className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/25"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="admin-new-password"
                      className="block text-xs font-semibold text-[var(--text-muted)]"
                    >
                      كلمة المرور الجديدة (10 حروف على الأقل)
                    </label>
                    <input
                      id="admin-new-password"
                      type="password"
                      dir="ltr"
                      autoComplete="new-password"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      required
                      minLength={10}
                      maxLength={200}
                      className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/25"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="admin-confirm-password"
                      className="block text-xs font-semibold text-[var(--text-muted)]"
                    >
                      تأكيد كلمة المرور
                    </label>
                    <input
                      id="admin-confirm-password"
                      type="password"
                      dir="ltr"
                      autoComplete="new-password"
                      value={adminConfirmPassword}
                      onChange={(e) => setAdminConfirmPassword(e.target.value)}
                      required
                      minLength={10}
                      maxLength={200}
                      className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/25"
                    />
                  </div>

                  {activationError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--danger)]"
                    >
                      {activationError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={activationPending}
                    className="cursor-pointer w-full min-h-[42px] rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                  >
                    {activationPending ? 'جاري التفعيل...' : 'تفعيل حساب المدير الأول'}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
