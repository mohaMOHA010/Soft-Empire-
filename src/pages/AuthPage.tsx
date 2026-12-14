import { useEffect, useState } from 'react';
import { LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { applySeoMetadata } from '../lib/seo';
import { FadeSlideUp } from '../components/MotionPrimitives';

export function AuthPage({
  redirectPath,
  onNavigate,
}: {
  redirectPath?: string;
  onNavigate: (path: string) => void;
}) {
  const { signInWithGoogle, firebaseUser, authError } = useAuth();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    applySeoMetadata({
      title: 'تسجيل الدخول | Soft Empire (إمبراطورية السوفت)',
      description:
        'سجّل دخولك إلى منصة Soft Empire (إمبراطورية السوفت) للوصول إلى الكورسات ومخططات البورد فيو ولوحة الطالب.',
      path: '/auth',
    });
  }, []);

  const handleGoogleAuth = async () => {
    setBusy(true);
    try {
      await signInWithGoogle();
      onNavigate(redirectPath || '/dashboard');
    } catch {
      // handled in AuthContext
    } finally {
      setBusy(false);
    }
  };

  if (firebaseUser) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="glass-card rounded-3xl p-8 space-y-5">
          <ShieldCheck className="mx-auto h-12 w-12 text-[var(--success)]" />
          <h1 className="text-2xl font-extrabold text-[var(--ink)]">
            أنت مسجل الدخول بالفعل
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            يمكنك الانتقال إلى لوحة الطالب لمتابعة كورساتك وتقدمك الدراسي.
          </p>
          <button
            type="button"
            onClick={() => onNavigate(redirectPath || '/dashboard')}
            className="cursor-pointer w-full rounded-2xl bg-[var(--brand)] px-6 py-3 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
          >
            فتح لوحة الطالب
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
      <FadeSlideUp>
        <div className="glass-card rounded-3xl p-8 sm:p-10 space-y-6">
          <div className="text-center space-y-2">
            <p className="text-sm font-semibold text-[var(--link-and-active)]">حساب الطالب</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--ink)]">
              تسجيل الدخول أو إنشاء حساب جديد
            </h1>
            <p className="text-sm leading-7 text-[var(--text-muted)]">
              سجّل دخولك عبر حساب جوجل للوصول الفوري إلى الكورسات، حفظ تقدم الدروس، وإدارة ملفك التدريبي.
            </p>
          </div>

          {authError && (
            <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm text-[var(--danger)]">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleAuth}
            className="cursor-pointer flex w-full items-center justify-center gap-3 rounded-2xl bg-[var(--brand)] px-6 py-4 text-base font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:opacity-60 transition-colors"
          >
            <LogIn className="h-5 w-5" />
            <span>
              {busy ? 'جاري التحقق...' : 'المتابعة عبر حساب Google'}
            </span>
          </button>

          <div className="border-t border-[var(--divider)] pt-5 text-xs leading-6 text-[var(--text-muted)] text-center">
            بمتابعتك، يتم ربط حسابك تلقائياً بقاعدة بيانات Soft Empire (إمبراطورية السوفت) لحفظ مساراتك وشهاداتك بأمان.
          </div>
        </div>
      </FadeSlideUp>
    </div>
  );
}
