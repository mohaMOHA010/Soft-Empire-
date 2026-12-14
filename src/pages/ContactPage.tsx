import React, { useEffect, useState } from 'react';
import { Clock, MapPin, MessageCircle, Phone, Send } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import { FadeSlideUp } from '../components/MotionPrimitives';

export function ContactPage() {
  useEffect(() => {
    applySeoMetadata({
      title: 'تواصل معنا | Soft Empire (إمبراطورية السوفت)',
      description:
        'تواصل مع فريق Soft Empire (إمبراطورية السوفت) للاستفسار عن الكورسات، التدريب العملي في مصر (كفر الشيخ - مدينة دسوق)، مخططات البورد فيو، وخدمات السيرفرات.',
      path: '/contact',
    });
  }, []);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('استفسار عن الكورسات');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSent(false);
    try {
      await apiRequest('/api/contact', {
        method: 'POST',
        body: { name, phone, email, subject, message },
      });
      setSent(true);
      setName('');
      setPhone('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال رسالتك');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      <FadeSlideUp>
        <div className="max-w-2xl space-y-3">
          <p className="text-sm font-semibold text-[var(--link-and-active)]">خدمة المتدربين والمراكز</p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--ink)]">
            تواصل مع Soft Empire (إمبراطورية السوفت)
          </h1>
          <p className="text-base leading-7 text-[var(--text-muted)]">
            فريق الاستشارات التدريبية جاهز للرد على استفساراتك حول مواعيد الكورسات في مقرنا بمدينة دسوق (كفر الشيخ) أو التسجيل الأونلاين أو خدمات السيرفرات.
          </p>
        </div>
      </FadeSlideUp>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="glass-card rounded-3xl p-7 sm:p-8 space-y-5"
          >
            <h2 className="text-xl font-extrabold text-[var(--ink)]">أرسل لنا رسالة</h2>

            {sent && (
              <div className="rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-4 py-3 text-sm text-[var(--success)]">
                تم استلام رسالتك بنجاح! سيتواصل معك فريق Soft Empire (إمبراطورية السوفت) قريباً.
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm text-[var(--danger)]">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text-muted)]">
                  الاسم الكامل *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: أحمد محمود"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text-muted)]">
                  رقم الهاتف / الواتساب *
                </label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+20 10..."
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text-muted)]">
                  البريد الإلكتروني (اختياري)
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text-muted)]">
                  موضوع الاستفسار *
                </label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                >
                  <option value="استفسار عن الكورسات">استفسار عن الكورسات</option>
                  <option value="حجز تدريب أوفلاين (كفر الشيخ - دسوق)">حجز تدريب أوفلاين (كفر الشيخ - دسوق)</option>
                  <option value="طلب خدمة سيرفرات">طلب خدمة سيرفرات</option>
                  <option value="شراكة مراكز الصيانة">شراكة مراكز الصيانة</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--text-muted)]">
                تفاصيل الرسالة *
              </label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="اكتب استفسارك وسيرد عليك المختص..."
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="cursor-pointer inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-7 py-3.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:opacity-60 transition-colors"
            >
              <Send className="h-4 w-4" />
              <span>{submitting ? 'جاري الإرسال...' : 'إرسال الرسالة'}</span>
            </button>
          </form>
        </div>

        <aside className="lg:col-span-5 space-y-5">
          <div className="glass-card rounded-3xl p-7 space-y-5">
            <h2 className="text-xl font-extrabold text-[var(--ink)]">تواصل مباشر وسريع</h2>
            <p className="text-sm leading-7 text-[var(--text-muted)]">
              للاستفسار الفوري عن مواعيد المجموعات الجديدة أو طلب خدمات السيرفرات، تواصل معنا مباشرة عبر واتساب.
            </p>
            <a
              href={`https://wa.me/201001676476?text=${encodeURIComponent(
                'مرحباً، أرغب في التواصل مع Soft Empire (إمبراطورية السوفت)'
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[var(--brand)] px-6 py-4 text-base font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
            >
              <MessageCircle className="h-5 w-5" />
              <span>تحدث معنا على واتساب الآن</span>
            </a>
          </div>

          <div className="glass-card rounded-3xl p-7 space-y-4 text-sm text-[var(--text-muted)]">
            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-[var(--link-and-active)] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-[var(--ink)]">مقر المعمل الرئيسي</div>
                <p className="text-[var(--text-muted)] mt-0.5">
                  مصر - كفر الشيخ - مدينة دسوق
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="h-5 w-5 text-[var(--link-and-active)] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-[var(--ink)]">الهاتف والواتساب</div>
                <p className="text-[var(--text-muted)] font-mono tabular-nums mt-0.5" dir="ltr">
                  +20 10 01676476
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="h-5 w-5 text-[var(--link-and-active)] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-[var(--ink)]">ساعات العمل</div>
                <p className="text-[var(--text-muted)] mt-0.5">
                  السبت إلى الخميس · 10:00 صباحاً حتى 8:00 مساءً بتوقيت القاهرة
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
