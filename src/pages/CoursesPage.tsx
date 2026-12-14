import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import {
  FadeSlideUp,
  ResilientImage,
  StaggerGrid,
  StaggerItem,
} from '../components/MotionPrimitives';
import { apiRequest } from '../lib/api';
import { COURSE_CATEGORY_LABELS, Course } from '../types';

const CATEGORY_TABS = [
  { id: 'all', label: 'جميع الكورسات' },
  { id: 'software_online', label: 'سوفت وير أونلاين' },
  { id: 'software_offline', label: 'سوفت وير أوفلاين' },
  { id: 'hardware', label: 'هارد وير الموبايل' },
  { id: 'servers', label: 'سيرفرات الهواتف' },
];

export function CoursesPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (category !== 'all') params.set('category', category);

    apiRequest<Course[]>(`/api/courses?${params.toString()}`)
      .then((data) => {
        if (!active) return;
        setCourses(data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'تعذر تحميل الكورسات');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, category]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <FadeSlideUp>
        <div className="max-w-3xl space-y-3 mb-10">
          <p className="text-sm font-semibold text-[var(--link-and-active)]">البرامج التدريبية</p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--ink)]">
            كورسات صيانة الموبايل والسوفت وير
          </h1>
          <p className="text-base leading-7 text-[var(--text-muted)]">
            اختر المسار المناسب لمستواك وهدفك المهني، مع إمكانية الاطلاع على المنهج التفصيلي وعدد الدروس والتسجيل المباشر.
          </p>
        </div>
      </FadeSlideUp>

      {/* Search and Category Filters */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 mb-10 space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--text-faint)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن كورس (مثال: هارد وير، سوفت وير، سيرفرات)..."
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-3 pr-12 pl-4 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CATEGORY_TABS.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`cursor-pointer whitespace-nowrap shrink-0 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
                    : 'border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-card h-80 rounded-2xl animate-pulse bg-[var(--surface-muted)]" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-8 text-center text-[var(--danger)]">
          {error}
        </div>
      ) : courses.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center space-y-3">
          <p className="text-lg font-bold text-[var(--ink)]">لا توجد كورسات مطابقة لبحثك</p>
          <p className="text-sm text-[var(--text-muted)]">جرّب مسح نص البحث أو اختيار تصنيف آخر.</p>
        </div>
      ) : (
        <StaggerGrid className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {courses.map((course) => (
            <StaggerItem key={course.id}>
              <article className="glass-card glass-card-hover group flex h-full flex-col overflow-hidden rounded-2xl">
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                  <ResilientImage
                    src={course.imageUrl}
                    alt={course.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between p-6 space-y-5">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span className="text-[var(--link-and-active)] font-bold">
                        {COURSE_CATEGORY_LABELS[course.category] || course.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{course.duration}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{course.lessonsCount ?? 0} دروس</span>
                    </div>

                    <h2 className="text-xl font-extrabold text-[var(--ink)] group-hover:text-[var(--link-and-active)] transition-colors">
                      {course.title}
                    </h2>

                    <p className="text-sm leading-7 text-[var(--text-muted)]">
                      {course.shortDesc}
                    </p>

                    <div className="text-xs text-[var(--text-muted)]">
                      المحاضر: <span className="text-[var(--ink)] font-semibold">{course.instructorName}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-[var(--divider)] pt-4">
                    <div>
                      <span className="text-xs text-[var(--text-muted)] block">السعر</span>
                      <span className="text-lg font-extrabold text-[var(--ink)] tabular-nums">
                        {course.price.toLocaleString('en-US')} {course.currency}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/courses/${course.slug}`)}
                      className="cursor-pointer whitespace-nowrap rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
                    >
                      عرض المنهج والتسجيل
                    </button>
                  </div>
                </div>
              </article>
            </StaggerItem>
          ))}
        </StaggerGrid>
      )}
    </div>
  );
}
