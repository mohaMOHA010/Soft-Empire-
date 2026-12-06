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
        <div className="glass-card h-96 rounded-3xl animate-pulse" />
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <div className="glass-card rounded-2xl p-8 text-rose-300">
          {error || 'الكورس غير موجود'}
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/courses')}
          className="cursor-pointer rounded-xl bg-[#2F6BFF] px-5 py-2.5 text-sm font-bold text-white"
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
        className="cursor-pointer inline-flex items-center gap-2 text-sm font-semibold text-slate-300 hover:text-white transition-colors"
      >
        <ArrowRight className="h-4 w-4" />
        <span>العودة إلى جميع الكورسات</span>
      </button>

      {/* Course Overview Split */}
      <FadeSlideUp>
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 glass-card rounded-3xl p-7 sm:p-9 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-cyan-300 font-semibold">
                <span>{COURSE_CATEGORY_LABELS[course.category] || course.category}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-slate-300">{course.level}</span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold text-white leading-tight [text-wrap:balance]">
                {course.title}
              </h1>

              <p className="text-base leading-8 text-slate-300">
                {course.description}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 border-t border-slate-800/80 pt-6 text-sm">
              <div className="flex items-center gap-2.5 text-slate-200">
                <Clock className="h-4 w-4 text-cyan-400 shrink-0" />
                <span>{course.duration}</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-200">
                <BookOpen className="h-4 w-4 text-[#2F6BFF] shrink-0" />
                <span className="tabular-nums">{lessons.length} دروس تطبيقية</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-200 col-span-2 sm:col-span-1">
                <GraduationCap className="h-4 w-4 text-violet-400 shrink-0" />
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
                  <span className="text-xs text-slate-400 block">رسوم الالتحاق الكاملة</span>
                  <span className="text-3xl font-extrabold text-white tabular-nums">
                    {course.price.toLocaleString('en-US')} {course.currency}
                  </span>
                </div>
                <div className="text-left">
                  <span className="text-xs text-slate-400 block">المحاضر</span>
                  <span className="text-sm font-bold text-cyan-300">
                    {course.instructorName}
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-400">{course.instructorTitle}</p>

              {feedback && (
                <div className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-200">
                  {feedback}
                </div>
              )}

              <div className="space-y-3">
                {enrolled ? (
                  <button
                    type="button"
                    onClick={() => onNavigate(`/player/${course.slug}`)}
                    className="cursor-pointer flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-6 py-3.5 text-base font-bold text-white hover:bg-emerald-400 transition-colors"
                  >
                    <PlayCircle className="h-5 w-5" />
                    <span>الانتقال إلى مشغل الكورس</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={enrolling}
                    onClick={handleEnroll}
                    className="cursor-pointer flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2F6BFF] px-6 py-3.5 text-base font-bold text-white shadow-[0_0_24px_-4px_rgba(47,107,255,0.75)] hover:bg-[#2459DF] disabled:opacity-60 transition-colors"
                  >
                    <UserCheck className="h-5 w-5" />
                    <span>{enrolling ? 'جاري التسجيل...' : 'سجّل الآن'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate(`/player/${course.slug}`)}
                  className="cursor-pointer flex w-full items-center justify-center gap-2 rounded-2xl border border-sky-400/25 bg-slate-900/60 px-6 py-3 text-sm font-semibold text-slate-200 hover:border-cyan-400/50 hover:text-white transition-colors"
                >
                  <PlayCircle className="h-4 w-4 text-cyan-300" />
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
          <p className="text-sm font-semibold text-cyan-300">محتوى المنهج</p>
          <h2 className="mt-1 text-2xl font-extrabold text-white">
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
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2F6BFF]/20 text-sm font-bold font-mono tabular-nums text-sky-300">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-white">
                      {lesson.title}
                    </h3>
                    {lesson.isFreePreview && (
                      <span className="text-xs font-semibold text-emerald-300">
                        · معاينة مجانية
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-400">{lesson.description}</p>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {lesson.durationMinutes} دقيقة
                </span>
                {(enrolled || lesson.isFreePreview) ? (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(`/player/${course.slug}?lesson=${lesson.id}`)
                    }
                    className="cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-sky-400/25 bg-slate-900/70 px-3.5 py-2 text-xs font-semibold text-sky-300 hover:border-cyan-400 hover:text-white transition-colors"
                  >
                    <PlayCircle className="h-4 w-4" />
                    <span>تشغيل</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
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
