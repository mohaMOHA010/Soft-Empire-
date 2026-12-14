import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Download,
  FileText,
  Lock,
  Play,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, resolveApiUrl } from '../lib/api';
import { Course, DashboardCourseItem, Lesson, LessonResource } from '../types';

export function CoursePlayerPage({
  slug,
  initialLessonId,
  onNavigate,
}: {
  slug: string;
  initialLessonId?: number;
  onNavigate: (path: string) => void;
}) {
  const { firebaseUser, getToken } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<number | null>(
    initialLessonId ?? null
  );
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [completedIds, setCompletedIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<Course>(`/api/courses/${encodeURIComponent(slug)}`)
      .then(async (courseData) => {
        if (!active) return;
        setCourse(courseData);
        const list = courseData.lessons || [];
        if (list.length > 0) {
          const target =
            initialLessonId && list.some((l) => l.id === initialLessonId)
              ? initialLessonId
              : list[0].id;
          setActiveLessonId(target);
        }

        if (firebaseUser) {
          try {
            const token = await getToken();
            if (token) {
              const dash = await apiRequest<{
                enrolledCourses: DashboardCourseItem[];
              }>('/api/dashboard', { token });
              const match = dash.enrolledCourses.find(
                (item) => item.course.id === courseData.id
              );
              if (active && match) {
                setIsEnrolled(true);
                setCompletedIds(match.completedLessonIds);
              }
            }
          } catch {
            // ignore
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'تعذر تحميل مشغل الكورس');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, initialLessonId, firebaseUser, getToken]);

  const lessons = course?.lessons || [];
  const activeLesson: Lesson | undefined = useMemo(
    () => lessons.find((l) => l.id === activeLessonId) || lessons[0],
    [lessons, activeLessonId]
  );

  const resources: LessonResource[] = useMemo(() => {
    if (!activeLesson?.resourcesJson) return [];
    try {
      return JSON.parse(activeLesson.resourcesJson) as LessonResource[];
    } catch {
      return [];
    }
  }, [activeLesson]);

  const progressPercent =
    lessons.length > 0
      ? Math.round((completedIds.length / lessons.length) * 100)
      : 0;

  const canWatchLesson = (lesson: Lesson) =>
    isEnrolled || lesson.isFreePreview;

  const handleToggleComplete = async (lesson: Lesson) => {
    if (!course) return;
    if (!firebaseUser) {
      onNavigate(`/auth?redirect=/player/${course.slug}`);
      return;
    }
    if (!isEnrolled) {
      return;
    }
    const nextState = !completedIds.includes(lesson.id);
    setSavingId(lesson.id);
    try {
      const token = await getToken();
      await apiRequest('/api/progress', {
        method: 'POST',
        token,
        body: {
          courseId: course.id,
          lessonId: lesson.id,
          completed: nextState,
        },
      });
      setCompletedIds((prev) =>
        nextState ? [...new Set([...prev, lesson.id])] : prev.filter((id) => id !== lesson.id)
      );
    } catch (err) {
      console.error(err);
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="glass-card h-[520px] rounded-3xl animate-pulse bg-[var(--surface-muted)]" />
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
          تصفح الكورسات
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Top Player Header & Progress Bar */}
      <div className="glass-card rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onNavigate(`/courses/${course.slug}`)}
            className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--link-and-active)] hover:text-[var(--brand-hover)]"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>العودة لصفحة الكورس</span>
          </button>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--ink)]">
            {course.title}
          </h1>
        </div>

        <div className="w-full md:w-72 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>تقدمك في الكورس</span>
            <span className="font-mono tabular-nums font-bold text-[var(--link-and-active)]">
              {completedIds.length} / {lessons.length} ({progressPercent}%)
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
            <div
              className="h-full rounded-full bg-[var(--brand)] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main Player Grid: Video Area + Lessons Sidebar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Video & Resources Area */}
        <div className="lg:col-span-8 space-y-6">
          <div className="glass-card overflow-hidden rounded-2xl">
            {activeLesson && canWatchLesson(activeLesson) ? (
              <div className="relative aspect-video w-full bg-black">
                <video
                  key={activeLesson.id}
                  controls
                  poster={course.imageUrl}
                  className="h-full w-full object-cover"
                >
                  <source src={activeLesson.videoUrl} type="video/mp4" />
                  متصفحك لا يدعم تشغيل الفيديو.
                </video>
              </div>
            ) : (
              <div className="relative aspect-video w-full flex flex-col items-center justify-center gap-4 bg-[var(--brand-dark)] p-8 text-center">
                <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-[var(--accent)]">
                  <Lock className="h-7 w-7" />
                </div>
                <div className="space-y-2 max-w-md">
                  <h2 className="text-xl font-extrabold text-[var(--on-dark)]">
                    هذا الدرس مخصص للمشتركين في الكورس
                  </h2>
                  <p className="text-sm text-[var(--on-dark-muted)]">
                    سجّل الآن في كورس {course.title} للوصول الكامل إلى جميع الدروس والملفات التدريبية المرفقة.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(`/courses/${course.slug}`)}
                  className="cursor-pointer rounded-xl bg-[var(--accent)] px-6 py-2.5 text-sm font-bold text-[var(--accent-ink)] hover:opacity-95"
                >
                  الاشتراك في الكورس
                </button>
              </div>
            )}

            {activeLesson && (
              <div className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-semibold text-[var(--link-and-active)]">
                      الدرس رقم {activeLesson.sortOrder} · {activeLesson.durationMinutes} دقيقة
                    </span>
                    <h2 className="mt-1 text-xl font-extrabold text-[var(--ink)]">
                      {activeLesson.title}
                    </h2>
                  </div>

                  {isEnrolled && (
                    <button
                      type="button"
                      disabled={savingId === activeLesson.id}
                      onClick={() => handleToggleComplete(activeLesson)}
                      className={`cursor-pointer inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
                        completedIds.includes(activeLesson.id)
                          ? 'bg-[var(--success-bg)] text-[var(--success)] border border-[var(--success-border)]'
                          : 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        {completedIds.includes(activeLesson.id)
                          ? 'تم إكمال الدرس'
                          : 'تحديد كمكتمل'}
                      </span>
                    </button>
                  )}
                </div>

                <p className="text-sm leading-7 text-[var(--text-muted)]">
                  {activeLesson.description}
                </p>
              </div>
            )}
          </div>

          {/* Downloadable Files Section */}
          {activeLesson && (
            <div className="glass-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <FileText className="h-5 w-5 text-[var(--link-and-active)]" />
                <h3 className="text-lg font-extrabold text-[var(--ink)]">
                  الملفات والمخططات القابلة للتحميل
                </h3>
              </div>

              {resources.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)]">
                  لا توجد ملفات مرفقة لهذا الدرس.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {resources.map((res, idx) => (
                    <a
                      key={`${res.title}-${idx}`}
                      href={resolveApiUrl(`/api/resources/download/${activeLesson.id}/${idx}`)}
                      download
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3.5 hover:border-[var(--brand)] hover:bg-[var(--surface-muted)] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-[var(--ink)]">
                          {res.title}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] font-mono">
                          {res.fileType} · {res.size}
                        </div>
                      </div>
                      <Download className="h-4 w-4 shrink-0 text-[var(--link-and-active)]" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Lessons Sidebar */}
        <aside className="lg:col-span-4 glass-card rounded-2xl p-5 h-fit space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--divider)] pb-3">
            <h3 className="text-base font-extrabold text-[var(--ink)]">قائمة الدروس</h3>
            <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
              {lessons.length} درس
            </span>
          </div>

          <div className="space-y-2 max-h-[540px] overflow-y-auto pl-1">
            {lessons.map((lesson, idx) => {
              const isSelected = activeLesson?.id === lesson.id;
              const isCompleted = completedIds.includes(lesson.id);
              const unlocked = canWatchLesson(lesson);

              return (
                <div
                  key={lesson.id}
                  className={`flex items-start gap-3 rounded-xl p-3.5 transition-colors border ${
                    isSelected
                      ? 'border-[var(--brand)] bg-[var(--surface-muted)]'
                      : 'border-transparent bg-[var(--bg)] hover:bg-[var(--surface-muted)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleComplete(lesson)}
                    disabled={!isEnrolled || savingId === lesson.id}
                    aria-label={
                      isCompleted ? 'إلغاء إكمال الدرس' : 'تحديد الدرس كمكتمل'
                    }
                    className="mt-0.5 shrink-0 text-[var(--text-faint)] hover:text-[var(--success)] disabled:opacity-50"
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="h-5 w-5 text-[var(--success)]" />
                    ) : unlocked ? (
                      <Circle className="h-5 w-5" />
                    ) : (
                      <Lock className="h-4 w-4 text-[var(--text-faint)]" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveLessonId(lesson.id)}
                    className="cursor-pointer flex-1 text-right space-y-1 min-w-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono text-[var(--link-and-active)]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                        {lesson.durationMinutes} د
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[var(--ink)] leading-snug">
                      {lesson.title}
                    </div>
                    {isSelected && (
                      <div className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--link-and-active)]">
                        <Play className="h-3 w-3" />
                        <span>قيد التشغيل الآن</span>
                      </div>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
