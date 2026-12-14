import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  PlayCircle,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { ResilientImage, FadeSlideUp } from '../components/MotionPrimitives';
import {
  COURSE_CATEGORY_LABELS,
  Course,
  DashboardCourseItem,
} from '../types';

export function CourseDetailPage({
  slug,
  onNavigate,
}: {
  slug: string;
  onNavigate: (path: string) => void;
}) {
  const { firebaseUser, getToken } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [enrolled, setEnrolled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<Course>(`/api/courses/${encodeURIComponent(slug)}`)
      .then(async (data) => {
        if (!active) return;
        setCourse(data);
        setError(null);
        if (firebaseUser) {
          try {
            const token = await getToken();
            if (token) {
              const dash = await apiRequest<{
                enrolledCourses: DashboardCourseItem[];
              }>('/api/dashboard', { token });
              const found = dash.enrolledCourses.some(
                (item) => item.course.id === data.id
              );
              if (active) setEnrolled(found);
            }
          } catch {
            // ignore dashboard check error
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'تعذر تحميل تفاصيل الكورس');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, firebaseUser, getToken]);

  const handleEnroll = async () => {
    if (!course) return;
    if (!firebaseUser) {
      onNavigate(`/auth?redirect=/courses/${course.slug}`);
      return;
    }
    setEnrolling(true);
    setFeedback(null);
    try {
      const token = await getToken();
      await apiRequest('/api/enrollments', {
        method: 'POST',
        token,
        body: { courseId: course.id },
      });
      setEnrolled(true);
      setFeedback('تم تسجيلك في الكورس بنجاح! يمكنك بدء المشاهدة الآن.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'تعذر إتمام التسجيل');
    } finally {
      setEnrolling(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="glass-card h-96 rounded-3xl animate-pulse bg-[var(--surface-muted)]" />
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-8 text-[var(--danger)]">
          {error || 'الكورس غير موجود'}
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/courses')}
          className="cursor-pointer rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
        >
          العودة إلى الكورسات
        </button>
      </div>
    );
  }

  const lessons = course.lessons || [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      <button
        type="button"
        onClick={() => onNavigate('/courses')}
        className="cursor-pointer inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--link-and-active)] transition-colors"
      >
        <ArrowRight className="h-4 w-4" />
        <span>العودة إلى جميع الكورسات</span>
      </button>

      {/* Course Overview Split */}
      <FadeSlideUp>
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 glass-card rounded-3xl p-7 sm:p-9 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[var(--link-and-active)] font-semibold">
                <span>{COURSE_CATEGORY_LABELS[course.category] || course.category}</span>
                <span aria-hidden="true" className="text-[var(--text-faint)]">·</span>
                <span className="text-[var(--text-muted)]">{course.level}</span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold text-[var(--ink)] leading-tight [text-wrap:balance]">
                {course.title}
              </h1>

              <p className="text-base leading-8 text-[var(--text-muted)]">
                {course.description}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 border-t border-[var(--divider)] pt-6 text-sm">
              <div className="flex items-center gap-2.5 text-[var(--ink)]">
                <Clock className="h-4 w-4 text-[var(--link-and-active)] shrink-0" />
                <span>{course.duration}</span>
              </div>
              <div className="flex items-center gap-2.5 text-[var(--ink)]">
                <BookOpen className="h-4 w-4 text-[var(--link-and-active)] shrink-0" />
                <span className="tabular-nums">{lessons.length} دروس تطبيقية</span>
              </div>
              <div className="flex items-center gap-2.5 text-[var(--ink)] col-span-2 sm:col-span-1">
                <GraduationCap className="h-4 w-4 text-[var(--link-and-active)] shrink-0" />
                <span>{course.instructorName}</span>
              </div>
            </div>
          </div>

          {/* Right Enrollment Card */}
          <div className="lg:col-span-5 glass-card rounded-3xl overflow-hidden flex flex-col">
            <div className="aspect-[16/10] w-full overflow-hidden">
              <ResilientImage
                src={course.imageUrl}
                alt={course.title}
                lazy={false}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="p-6 sm:p-7 flex flex-1 flex-col justify-between space-y-6">
              <div className="flex items-baseline justify-between">
                <div>
                  <span className="text-xs text-[var(--text-muted)] block">رسوم الالتحاق الكاملة</span>
                  <span className="text-3xl font-extrabold text-[var(--ink)] tabular-nums">
                    {course.price.toLocaleString('en-US')} {course.currency}
                  </span>
                </div>
                <div className="text-left">
                  <span className="text-xs text-[var(--text-muted)] block">المحاضر</span>
                  <span className="text-sm font-bold text-[var(--link-and-active)]">
                    {course.instructorName}
                  </span>
                </div>
              </div>

              <p className="text-xs text-[var(--text-muted)]">{course.instructorTitle}</p>

              {feedback && (
                <div className="rounded-xl border border-[var(--info-border)] bg-[var(--info-bg)] px-4 py-3 text-sm text-[var(--ink)]">
                  {feedback}
                </div>
              )}

              <div className="space-y-3">
                {enrolled ? (
                  <button
                    type="button"
                    onClick={() => onNavigate(`/player/${course.slug}`)}
                    className="cursor-pointer flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-6 py-3.5 text-base font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
                  >
                    <PlayCircle className="h-5 w-5" />
                    <span>الانتقال إلى مشغل الكورس</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={enrolling}
                    onClick={handleEnroll}
                    className="cursor-pointer flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-6 py-3.5 text-base font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:opacity-60 transition-colors"
                  >
                    <UserCheck className="h-5 w-5" />
                    <span>{enrolling ? 'جاري التسجيل...' : 'سجّل الآن'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate(`/player/${course.slug}`)}
                  className="cursor-pointer flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-6 py-3 text-sm font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--link-and-active)] transition-colors"
                >
                  <PlayCircle className="h-4 w-4 text-[var(--link-and-active)]" />
                  <span>معاينة الدرس الأول مجاناً</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </FadeSlideUp>

      {/* Curriculum List */}
      <section className="space-y-6">
        <div>
          <p className="text-sm font-semibold text-[var(--link-and-active)]">محتوى المنهج</p>
          <h2 className="mt-1 text-2xl font-extrabold text-[var(--ink)]">
            قائمة الدروس والوحدات التدريبية
          </h2>
        </div>

        <div className="space-y-3">
          {lessons.map((lesson, idx) => (
            <div
              key={lesson.id}
              className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-4">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-sm font-bold font-mono tabular-nums text-[var(--link-and-active)]">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-[var(--ink)]">
                      {lesson.title}
                    </h3>
                    {lesson.isFreePreview && (
                      <span className="text-xs font-semibold text-[var(--success)]">
                        · معاينة مجانية
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[var(--text-muted)]">{lesson.description}</p>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                  {lesson.durationMinutes} دقيقة
                </span>
                {(enrolled || lesson.isFreePreview) ? (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(`/player/${course.slug}?lesson=${lesson.id}`)
                    }
                    className="cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs font-semibold text-[var(--link-and-active)] hover:border-[var(--brand)] transition-colors"
                  >
                    <PlayCircle className="h-4 w-4" />
                    <span>تشغيل</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>للمشتركين</span>
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
