import { and, asc, desc, eq, ilike, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  brands,
  contactMessages,
  courses,
  enrollments,
  lessonProgress,
  lessons,
  serverServices,
} from './schema.ts';
import { ensureSeeded } from './seed.ts';

export async function listCourses(params?: { search?: string; category?: string }) {
  try {
    await ensureSeeded();
    const conditions = [];
    if (params?.category && params.category !== 'all') {
      conditions.push(eq(courses.category, params.category));
    }
    if (params?.search && params.search.trim()) {
      const q = `%${params.search.trim()}%`;
      conditions.push(or(ilike(courses.title, q), ilike(courses.shortDesc, q)));
    }

    const rows = await db
      .select()
      .from(courses)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(asc(courses.sortOrder), asc(courses.id));

    const allLessons = await db
      .select({
        id: lessons.id,
        courseId: lessons.courseId,
        durationMinutes: lessons.durationMinutes,
      })
      .from(lessons);

    return rows.map((course) => {
      const courseLessons = allLessons.filter((l) => l.courseId === course.id);
      return {
        ...course,
        lessonsCount: courseLessons.length,
        totalMinutes: courseLessons.reduce((acc, item) => acc + item.durationMinutes, 0),
      };
    });
  } catch (error) {
    console.error('Database listCourses failed:', error);
    throw new Error('تعذر تحميل الكورسات حالياً.', { cause: error });
  }
}

export async function getCourseBySlug(slug: string) {
  try {
    await ensureSeeded();
    const rows = await db
      .select()
      .from(courses)
      .where(eq(courses.slug, slug))
      .limit(1);

    if (rows.length === 0) return null;
    const course = rows[0];

    const courseLessons = await db
      .select()
      .from(lessons)
      .where(eq(lessons.courseId, course.id))
      .orderBy(asc(lessons.sortOrder), asc(lessons.id));

    return {
      ...course,
      lessons: courseLessons,
    };
  } catch (error) {
    console.error('Database getCourseBySlug failed:', error);
    throw new Error('تعذر تحميل تفاصيل الكورس.', { cause: error });
  }
}

export async function getLessonResource(lessonId: number) {
  try {
    await ensureSeeded();
    const rows = await db
      .select()
      .from(lessons)
      .where(eq(lessons.id, lessonId))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database getLessonResource failed:', error);
    throw new Error('تعذر تحميل ملف الدرس.', { cause: error });
  }
}

export async function listBrandsWithCounts() {
  try {
    await ensureSeeded();
    const allBrands = await db
      .select()
      .from(brands)
      .orderBy(asc(brands.sortOrder), asc(brands.id));

    const allServices = await db
      .select({
        id: serverServices.id,
        brandId: serverServices.brandId,
      })
      .from(serverServices);

    return allBrands.map((brand) => ({
      ...brand,
      servicesCount: allServices.filter((s) => s.brandId === brand.id).length,
    }));
  } catch (error) {
    console.error('Database listBrandsWithCounts failed:', error);
    throw new Error('تعذر تحميل قائمة الماركات.', { cause: error });
  }
}

export async function getBrandWithServices(slug: string) {
  try {
    await ensureSeeded();
    const brandRows = await db
      .select()
      .from(brands)
      .where(eq(brands.slug, slug))
      .limit(1);

    if (brandRows.length === 0) return null;
    const brand = brandRows[0];

    const services = await db
      .select()
      .from(serverServices)
      .where(eq(serverServices.brandId, brand.id))
      .orderBy(desc(serverServices.isPopular), asc(serverServices.id));

    return {
      ...brand,
      services,
    };
  } catch (error) {
    console.error('Database getBrandWithServices failed:', error);
    throw new Error('تعذر تحميل خدمات الماركة.', { cause: error });
  }
}

export async function listServerServices(params?: {
  brandSlug?: string;
  serviceType?: string;
  search?: string;
}) {
  try {
    await ensureSeeded();
    const allBrands = await db
      .select()
      .from(brands)
      .orderBy(asc(brands.sortOrder), asc(brands.id));
    const brandById = new Map(allBrands.map((b) => [b.id, b]));
    const brandBySlug = new Map(allBrands.map((b) => [b.slug, b]));

    const conditions = [];
    if (params?.brandSlug && params.brandSlug !== 'all') {
      const targetBrand = brandBySlug.get(params.brandSlug);
      if (targetBrand) {
        conditions.push(eq(serverServices.brandId, targetBrand.id));
      } else {
        return [];
      }
    }
    if (params?.serviceType && params.serviceType !== 'all') {
      conditions.push(eq(serverServices.serviceType, params.serviceType));
    }
    if (params?.search && params.search.trim()) {
      const q = `%${params.search.trim()}%`;
      conditions.push(
        or(ilike(serverServices.name, q), ilike(serverServices.description, q))
      );
    }

    const rows = await db
      .select()
      .from(serverServices)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(serverServices.isPopular), asc(serverServices.id));

    return rows.map((row) => {
      const brand = brandById.get(row.brandId);
      return {
        ...row,
        brandName: brand?.name ?? '',
        brandNameAr: brand?.nameAr ?? '',
        brandSlug: brand?.slug ?? '',
        brandAccent: brand?.accentColor ?? '#2F6BFF',
      };
    });
  } catch (error) {
    console.error('Database listServerServices failed:', error);
    throw new Error('تعذر تحميل خدمات السيرفرات.', { cause: error });
  }
}

export async function getStudentDashboard(userId: number) {
  try {
    await ensureSeeded();
    const userEnrollments = await db
      .select()
      .from(enrollments)
      .where(eq(enrollments.userId, userId))
      .orderBy(desc(enrollments.enrolledAt));

    const allCourses = await db.select().from(courses);
    const allLessons = await db.select().from(lessons);
    const userProgress = await db
      .select()
      .from(lessonProgress)
      .where(eq(lessonProgress.userId, userId));

    const courseMap = new Map(allCourses.map((c) => [c.id, c]));

    const enrolledCourses = userEnrollments
      .map((enrollment) => {
        const course = courseMap.get(enrollment.courseId);
        if (!course) return null;
        const courseLessons = allLessons.filter((l) => l.courseId === course.id);
        const completedIds = new Set(
          userProgress
            .filter((p) => p.courseId === course.id && p.completed)
            .map((p) => p.lessonId)
        );
        const total = courseLessons.length;
        const completedCount = courseLessons.filter((l) => completedIds.has(l.id)).length;
        const percent = total > 0 ? Math.round((completedCount / total) * 100) : 0;
        return {
          enrollmentId: enrollment.id,
          enrolledAt: enrollment.enrolledAt,
          course,
          totalLessons: total,
          completedLessons: completedCount,
          progressPercent: percent,
          completedLessonIds: Array.from(completedIds),
        };
      })
      .filter(Boolean);

    return {
      enrolledCourses,
      completedLessonIds: userProgress.filter((p) => p.completed).map((p) => p.lessonId),
    };
  } catch (error) {
    console.error('Database getStudentDashboard failed:', error);
    throw new Error('تعذر تحميل لوحة الطالب.', { cause: error });
  }
}

export async function enrollUserInCourse(userId: number, courseId: number) {
  try {
    const result = await db
      .insert(enrollments)
      .values({
        userId,
        courseId,
        status: 'active',
      })
      .onConflictDoNothing({
        target: [enrollments.userId, enrollments.courseId],
      })
      .returning();

    if (result.length > 0) return result[0];

    const existing = await db
      .select()
      .from(enrollments)
      .where(
        and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId))
      )
      .limit(1);
    return existing[0];
  } catch (error) {
    console.error('Database enrollUserInCourse failed:', error);
    throw new Error('تعذر إتمام التسجيل في الكورس.', { cause: error });
  }
}

export async function toggleLessonProgress(
  userId: number,
  courseId: number,
  lessonId: number,
  completed: boolean
) {
  try {
    const result = await db
      .insert(lessonProgress)
      .values({
        userId,
        courseId,
        lessonId,
        completed,
      })
      .onConflictDoUpdate({
        target: [lessonProgress.userId, lessonProgress.lessonId],
        set: {
          completed,
          completedAt: new Date(),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database toggleLessonProgress failed:', error);
    throw new Error('تعذر حفظ تقدم الدرس.', { cause: error });
  }
}

export async function createContactMessage(input: {
  name: string;
  phone: string;
  email?: string;
  subject: string;
  message: string;
}) {
  try {
    const inserted = await db
      .insert(contactMessages)
      .values({
        name: input.name,
        phone: input.phone,
        email: input.email || '',
        subject: input.subject,
        message: input.message,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database createContactMessage failed:', error);
    throw new Error('تعذر إرسال رسالتك حالياً.', { cause: error });
  }
}

// Admin Operations
export async function adminCreateCourse(data: {
  slug: string;
  title: string;
  category: string;
  shortDesc: string;
  description: string;
  duration: string;
  level: string;
  price: number;
  currency?: string;
  instructorName: string;
  instructorTitle: string;
  imageUrl: string;
  isFeatured?: boolean;
}) {
  try {
    const inserted = await db
      .insert(courses)
      .values({
        slug: data.slug,
        title: data.title,
        category: data.category,
        shortDesc: data.shortDesc,
        description: data.description,
        duration: data.duration,
        level: data.level,
        price: data.price,
        currency: data.currency || 'ج.م',
        instructorName: data.instructorName,
        instructorTitle: data.instructorTitle,
        imageUrl: data.imageUrl,
        isFeatured: data.isFeatured ?? true,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database adminCreateCourse failed:', error);
    throw new Error('تعذر إنشاء الكورس.', { cause: error });
  }
}

export async function adminUpdateCourse(
  id: number,
  data: Partial<{
    title: string;
    category: string;
    shortDesc: string;
    description: string;
    duration: string;
    level: string;
    price: number;
    instructorName: string;
    instructorTitle: string;
    imageUrl: string;
    isFeatured: boolean;
  }>
) {
  try {
    const updated = await db
      .update(courses)
      .set(data)
      .where(eq(courses.id, id))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error('Database adminUpdateCourse failed:', error);
    throw new Error('تعذر تحديث الكورس.', { cause: error });
  }
}

export async function adminDeleteCourse(id: number) {
  try {
    await db.delete(courses).where(eq(courses.id, id));
  } catch (error) {
    console.error('Database adminDeleteCourse failed:', error);
    throw new Error('تعذر حذف الكورس.', { cause: error });
  }
}

export async function adminListAllLessons() {
  try {
    await ensureSeeded();
    return await db
      .select()
      .from(lessons)
      .orderBy(asc(lessons.courseId), asc(lessons.sortOrder), asc(lessons.id));
  } catch (error) {
    console.error('Database adminListAllLessons failed:', error);
    throw new Error('تعذر تحميل الدروس.', { cause: error });
  }
}

export async function adminCreateLesson(data: {
  courseId: number;
  title: string;
  description: string;
  durationMinutes: number;
  sortOrder: number;
  videoUrl: string;
  isFreePreview?: boolean;
  resourcesJson?: string;
}) {
  try {
    const inserted = await db
      .insert(lessons)
      .values({
        courseId: data.courseId,
        title: data.title,
        description: data.description,
        durationMinutes: data.durationMinutes,
        sortOrder: data.sortOrder,
        videoUrl: data.videoUrl,
        isFreePreview: data.isFreePreview ?? false,
        resourcesJson: data.resourcesJson || '[]',
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database adminCreateLesson failed:', error);
    throw new Error('تعذر إضافة الدرس.', { cause: error });
  }
}

export async function adminUpdateLesson(
  id: number,
  data: Partial<{
    courseId: number;
    title: string;
    description: string;
    durationMinutes: number;
    sortOrder: number;
    videoUrl: string;
    isFreePreview: boolean;
    resourcesJson: string;
  }>
) {
  try {
    const updated = await db
      .update(lessons)
      .set(data)
      .where(eq(lessons.id, id))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error('Database adminUpdateLesson failed:', error);
    throw new Error('تعذر تحديث الدرس.', { cause: error });
  }
}

export async function adminDeleteLesson(id: number) {
  try {
    await db.delete(lessons).where(eq(lessons.id, id));
  } catch (error) {
    console.error('Database adminDeleteLesson failed:', error);
    throw new Error('تعذر حذف الدرس.', { cause: error });
  }
}

export async function adminCreateBrand(data: {
  slug: string;
  name: string;
  nameAr: string;
  tagline: string;
  accentColor: string;
  sortOrder?: number;
}) {
  try {
    const inserted = await db
      .insert(brands)
      .values({
        slug: data.slug,
        name: data.name,
        nameAr: data.nameAr,
        tagline: data.tagline,
        accentColor: data.accentColor || '#2F6BFF',
        sortOrder: data.sortOrder ?? 99,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database adminCreateBrand failed:', error);
    throw new Error('تعذر إضافة الماركة.', { cause: error });
  }
}

export async function adminUpdateBrand(
  id: number,
  data: Partial<{
    name: string;
    nameAr: string;
    tagline: string;
    accentColor: string;
    sortOrder: number;
  }>
) {
  try {
    const updated = await db
      .update(brands)
      .set(data)
      .where(eq(brands.id, id))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error('Database adminUpdateBrand failed:', error);
    throw new Error('تعذر تحديث الماركة.', { cause: error });
  }
}

export async function adminDeleteBrand(id: number) {
  try {
    await db.delete(brands).where(eq(brands.id, id));
  } catch (error) {
    console.error('Database adminDeleteBrand failed:', error);
    throw new Error('تعذر حذف الماركة.', { cause: error });
  }
}

export async function adminCreateServerService(data: {
  brandId: number;
  name: string;
  description: string;
  serviceType: string;
  priceLabel: string;
  deliveryTime: string;
  isPopular?: boolean;
}) {
  try {
    const inserted = await db
      .insert(serverServices)
      .values({
        brandId: data.brandId,
        name: data.name,
        description: data.description,
        serviceType: data.serviceType,
        priceLabel: data.priceLabel,
        deliveryTime: data.deliveryTime,
        isPopular: data.isPopular ?? false,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database adminCreateServerService failed:', error);
    throw new Error('تعذر إضافة خدمة السيرفر.', { cause: error });
  }
}

export async function adminUpdateServerService(
  id: number,
  data: Partial<{
    brandId: number;
    name: string;
    description: string;
    serviceType: string;
    priceLabel: string;
    deliveryTime: string;
    isPopular: boolean;
  }>
) {
  try {
    const updated = await db
      .update(serverServices)
      .set(data)
      .where(eq(serverServices.id, id))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error('Database adminUpdateServerService failed:', error);
    throw new Error('تعذر تحديث خدمة السيرفر.', { cause: error });
  }
}

export async function adminDeleteServerService(id: number) {
  try {
    await db.delete(serverServices).where(eq(serverServices.id, id));
  } catch (error) {
    console.error('Database adminDeleteServerService failed:', error);
    throw new Error('تعذر حذف خدمة السيرفر.', { cause: error });
  }
}

export async function adminListContactMessages() {
  try {
    return await db
      .select()
      .from(contactMessages)
      .orderBy(desc(contactMessages.createdAt));
  } catch (error) {
    console.error('Database adminListContactMessages failed:', error);
    throw new Error('تعذر تحميل رسائل التواصل.', { cause: error });
  }
}
