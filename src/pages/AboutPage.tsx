import { useEffect } from 'react';
import { Award, Cpu, Microscope, Users } from 'lucide-react';
import { FadeSlideUp, ResilientImage } from '../components/MotionPrimitives';
import { applySeoMetadata } from '../lib/seo';

export function AboutPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  useEffect(() => {
    applySeoMetadata({
      title: 'من نحن | Soft Empire (إمبراطورية السوفت)',
      description:
        'تعرّف على منصة ومعامل Soft Empire (إمبراطورية السوفت) للتدريب الهندسي والتطبيقي في صيانة الهارد وير والسوفت وير وسيرفرات الموبايل بمصر (كفر الشيخ - مدينة دسوق) والشرق الأوسط.',
      path: '/about',
    });
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-14">
      <FadeSlideUp>
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
            <p className="text-sm font-semibold text-[var(--link-and-active)]">عن Soft Empire</p>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--ink)] leading-tight [text-wrap:balance]">
              Soft Empire (إمبراطورية السوفت) — مركز تدريب وخدمات معتمد في مصر والشرق الأوسط
            </h1>
            <p className="text-base leading-8 text-[var(--text-muted)]">
              تأسست منصة Soft Empire (إمبراطورية السوفت) في مصر (كفر الشيخ – مدينة دسوق) لتقديم تدريب هندسي وتطبيقي حقيقي يجمع بين مهارات صيانة الهارد وير الدقيقة، واحتراف السوفت وير عبر البوكسات والأدوات السحابية، وفهم اقتصاد سيرفرات الهواتف المحمولة.
            </p>
            <p className="text-base leading-8 text-[var(--text-muted)]">
              نخدم المتدربين داخل مصر في مقرنا بمدينة دسوق (كفر الشيخ)، ونصل إلى طلابنا في السعودية والإمارات والأردن والكويت والمغرب العربي عبر منصتنا التعليمية التفاعلية.
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/courses')}
                className="cursor-pointer rounded-2xl bg-[var(--brand)] px-6 py-3 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
              >
                استعراض الكورسات
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="cursor-pointer rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-3 text-sm font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--link-and-active)] transition-colors"
              >
                تواصل مع الإدارة
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
            <ResilientImage
              src="/src/assets/images/about_academy_studio_1796497859251.jpg"
              alt="قاعة التدريب العملي في Soft Empire (إمبراطورية السوفت) بمدينة دسوق - كفر الشيخ"
              className="h-80 lg:h-full w-full object-cover"
            />
          </div>
        </div>
      </FadeSlideUp>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: Microscope,
            title: 'تجهيزات معملية فردية',
            desc: 'لكل متدرب محطة لحام متكاملة بميكروسكوب رقمي وباور سبلاي وأفوميتر حديث.',
          },
          {
            icon: Cpu,
            title: 'مناهج عملية محدثة',
            desc: 'تغطية لأحدث أعطال آيفون وسامسونج وشاومي وأوبو وريلمي حتى إصدارات 2026.',
          },
          {
            icon: Users,
            title: 'دعم مجتمع الخريجين',
            desc: 'قنوات متابعة فنية مستمرة لمساعدة الخريجين في الأعطال اليومية داخل مراكزهم.',
          },
          {
            icon: Award,
            title: 'اعتماد وتأهيل لسوق العمل',
            desc: 'تأهيل عملي لإدارة ورشة صيانة ناجحة أو العمل كمهندس صيانة معتمد.',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="glass-card rounded-2xl p-6 space-y-3">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--link-and-active)]">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="text-lg font-extrabold text-[var(--ink)]">{card.title}</h2>
              <p className="text-sm leading-7 text-[var(--text-muted)]">{card.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
