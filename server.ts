import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  type AuthRequest,
  auditExpressAction,
  expressToWebRequest,
  getNodeAuthEnv,
  optionalAuth,
  requireAuth,
  requirePermissionAny,
  sendWebResponse,
} from './src/middleware/auth.ts';
import { handleAuthApi } from './src/worker/authD1.ts';
import { updateUserProfile } from './src/db/users.ts';
import {
  adminCreateBrand,
  adminCreateCourse,
  adminCreateLesson,
  adminCreateServerService,
  adminDeleteBrand,
  adminDeleteCourse,
  adminDeleteLesson,
  adminDeleteServerService,
  adminListAllLessons,
  adminListContactMessages,
  adminUpdateBrand,
  adminUpdateCourse,
  adminUpdateLesson,
  adminUpdateServerService,
  createContactMessage,
  enrollUserInCourse,
  getBrandWithServices,
  getCourseBySlug,
  getLessonResource,
  getStudentDashboard,
  listBrandsWithCounts,
  listCourses,
  listServerServices,
  toggleLessonProgress,
} from './src/db/repository.ts';
import {
  adminCreateCategory,
  adminCreateStoreService,
  adminDeleteCategory,
  adminDeleteStoreService,
  adminListAllOrders,
  adminUpdateCategory,
  adminUpdateOrderStatus,
  adminUpdateStoreService,
  bulkUpdateStorePrices,
  createStoreOrder,
  getStoreServiceById,
  getWalletWithTransactions,
  importStoreServicesCsv,
  listServiceCategories,
  listStoreServices,
  listUserOrders,
  topUpWallet,
} from './src/db/storeRepository.ts';
import {
  GuestOrderError,
  adminListGuestOrdersInDb,
  adminUpdateGuestOrderStatusInDb,
  createGuestOrderInDb,
  getGuestOrderByTokenInDb,
  lookupGuestOrderPublicInDb,
} from './src/db/guestOrdersRepository.ts';
import {
  createModelNote,
  getBoardById,
  getBoardviewsOverview,
  getBrandModels,
  getModelDetail,
  listBoardviewBrands,
  listUserFavorites,
  listUserRecentViews,
  recordUserRecentView,
  searchBoardviews,
  toggleUserFavorite,
} from './src/db/boardviewsRepository.ts';
import {
  getBoardConnectivityDocument,
  getCircuitSections,
  getDeviceCircuits,
} from './src/db/boardviewsConnectivityRepository.ts';
import {
  adminBulkEditBvModels,
  adminBulkImportBvModels,
  adminCreateBvBoard,
  adminCreateBvBrand,
  adminCreateBvModel,
  adminDeleteBvBoard,
  adminDeleteBvBrand,
  adminDeleteBvModel,
  adminUpdateBvBoard,
  adminUpdateBvBrand,
  adminUpdateBvModel,
  adminUploadBvBoardData,
  getBoardviewsAdminOverview,
} from './src/db/boardviewsAdminRepository.ts';

import crypto from 'crypto';
import {
  ALLOWED_PAYMENT_METHODS,
  authorizeAndRecordBoardView,
  BOARDVIEW_CREDIT_PACKS,
  BOARDVIEW_PLANS,
  getBoardviewAccessStatus,
  getDynamicSitemapEntries,
  getUserBoardviewsDashboard,
  isAllowedPaymentMethod,
  purchaseCreditPack,
  subscribeBoardviewPlan,
  unlockModelWithCredit,
} from './src/db/boardviewsAccessRepository.ts';
import {
  renderBrandSvg,
  renderModelSvg,
} from './src/data/boardviewsCatalogData.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getViewerKey(req: AuthRequest): string {
  if (req.dbUser?.id) {
    return `u:${req.dbUser.id}`;
  }
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp =
    (typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : '') ||
    req.ip ||
    req.socket?.remoteAddress ||
    'guest';
  const hash = crypto.createHash('sha256').update(rawIp).digest('hex').slice(0, 20);
  return `g:${hash}`;
}

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= 900_000;
  }
  return false;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  const configuredOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use((req, res, next) => {
    const isSensitive =
      req.path.startsWith('/api/auth/') || req.path.startsWith('/api/admin/');
    const origin = req.headers.origin;
    if (origin && !isSensitive) {
      const isAllowed =
        configuredOrigins.includes(origin) ||
        /^https:\/\/[a-z0-9-]+\.pages\.dev$/i.test(origin) ||
        /^https:\/\/[a-z0-9-]+\.workers\.dev$/i.test(origin) ||
        /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);

      if (isAllowed) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader(
          'Access-Control-Allow-Methods',
          'GET,POST,PUT,PATCH,DELETE,OPTIONS'
        );
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Content-Type, Authorization'
        );
      }
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  app.use(express.json({ limit: '6mb' }));

  app.use(async (req, res, next) => {
    try {
      const webReq = expressToWebRequest(req);
      const handled = await handleAuthApi(webReq, getNodeAuthEnv());
      if (handled) {
        await sendWebResponse(res, handled);
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, brand: 'Soft Empire' });
  });

  // Public Catalog Routes
  app.get('/api/courses', async (req, res) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : '';
      const category = typeof req.query.category === 'string' ? req.query.category : 'all';
      const data = await listCourses({ search, category });
      res.json(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'خطأ في الخادم';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/courses/:slug', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const course = await getCourseBySlug(String(req.params.slug));
      if (!course) {
        return res.status(404).json({ error: 'الكورس غير موجود' });
      }
      res.json(course);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'خطأ في الخادم';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/brands', async (_req, res) => {
    try {
      const data = await listBrandsWithCounts();
      res.json(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'خطأ في الخادم';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/brands/:slug', async (req, res) => {
    try {
      const brand = await getBrandWithServices(String(req.params.slug));
      if (!brand) {
        return res.status(404).json({ error: 'الماركة غير موجودة' });
      }
      res.json(brand);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'خطأ في الخادم';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/servers', async (req, res) => {
    try {
      const brandSlug = typeof req.query.brand === 'string' ? req.query.brand : 'all';
      const serviceType = typeof req.query.type === 'string' ? req.query.type : 'all';
      const search = typeof req.query.search === 'string' ? req.query.search : '';
      const data = await listServerServices({ brandSlug, serviceType, search });
      res.json(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'خطأ في الخادم';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/resources/download/:lessonId/:index', async (req, res) => {
    try {
      const lessonId = Number(req.params.lessonId);
      const index = Number(req.params.index);
      if (!Number.isInteger(lessonId) || !Number.isInteger(index) || index < 0) {
        return res.status(400).json({ error: 'معرف الملف غير صالح' });
      }
      const lesson = await getLessonResource(lessonId);
      if (!lesson) {
        return res.status(404).json({ error: 'الدرس غير موجود' });
      }
      const parsed = JSON.parse(lesson.resourcesJson || '[]') as Array<{
        title: string;
        fileType: string;
        size: string;
      }>;
      const resource = parsed[index];
      if (!resource) {
        return res.status(404).json({ error: 'الملف المرفق غير موجود' });
      }

      const content = [
        '====================================================',
        'Soft Empire (إمبراطورية السوفت) - ملف تدريبي مرفق',
        '====================================================',
        `عنوان الدرس: ${lesson.title}`,
        `عنوان الملف: ${resource.title}`,
        `المدة المقدرة للدرس: ${lesson.durationMinutes} دقيقة`,
        '',
        'ملخص المحتوى العملي:',
        lesson.description,
        '',
        'ملاحظات تطبيقية للطالب:',
        '1. تأكد من استخدام كابل بيانات أصلي ومصدر طاقة مستقر قبل البدء.',
        '2. خذ نسخة احتياطية كاملة لملفات الشبكة والبيانات المهمة قبل أي تعديل برمجي.',
        '3. راجع قياسات الممانعة أو رمز الحماية Binary قبل تنفيذ العملية.',
        '4. للدعم الفني المباشر تواصل مع فريق التدريب عبر واتساب Soft Empire (إمبراطورية السوفت).',
        '====================================================',
      ].join('\n');

      const safeName = `soft-empire-lesson-${lessonId}-file-${index + 1}.txt`;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      res.send(content);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل الملف';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/contact', async (req, res) => {
    try {
      const { name, phone, email, subject, message } = req.body ?? {};
      if (!name || !phone || !subject || !message) {
        return res.status(400).json({ error: 'يرجى استكمال الاسم ورقم الهاتف والموضوع والرسالة' });
      }
      const created = await createContactMessage({
        name: String(name).trim(),
        phone: String(phone).trim(),
        email: email ? String(email).trim() : '',
        subject: String(subject).trim(),
        message: String(message).trim(),
      });
      res.status(201).json(created);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر إرسال الرسالة';
      res.status(500).json({ error: message });
    }
  });

  // Authenticated Student Routes
  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    res.json({ user: req.dbUser });
  });

  app.patch('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { displayName, phone } = req.body ?? {};
      const updated = await updateUserProfile(req.dbUser!.uid, {
        displayName: typeof displayName === 'string' ? displayName.trim() : undefined,
        phone: typeof phone === 'string' ? phone.trim() : undefined,
      });
      res.json({ user: updated });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحديث الملف الشخصي';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res) => {
    try {
      const data = await getStudentDashboard(req.dbUser!.id);
      res.json(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل لوحة الطالب';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/enrollments', requireAuth, async (req: AuthRequest, res) => {
    try {
      const courseId = Number(req.body?.courseId);
      if (!Number.isInteger(courseId) || courseId <= 0) {
        return res.status(400).json({ error: 'معرف الكورس غير صالح' });
      }
      const enrollment = await enrollUserInCourse(req.dbUser!.id, courseId);
      res.status(201).json(enrollment);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر التسجيل في الكورس';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/progress', requireAuth, async (req: AuthRequest, res) => {
    try {
      const courseId = Number(req.body?.courseId);
      const lessonId = Number(req.body?.lessonId);
      const completed = Boolean(req.body?.completed);
      if (!Number.isInteger(courseId) || !Number.isInteger(lessonId)) {
        return res.status(400).json({ error: 'بيانات الدرس غير صالحة' });
      }
      const progress = await toggleLessonProgress(
        req.dbUser!.id,
        courseId,
        lessonId,
        completed
      );
      res.json(progress);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر حفظ التقدم';
      res.status(500).json({ error: message });
    }
  });

  // Admin Panel Routes
  app.get(
    '/api/admin/overview',
    requireAuth,
    requirePermissionAny(
      'courses.manage',
      'services.manage',
      'boardviews.manage',
      'servers.manage',
      'videos.manage',
      'maintenance.manage',
      'site_videos.manage',
      'isp_videos.manage',
      'users.manage',
      'messages.view'
    ),
    async (_req, res) => {
      try {
        const [allCourses, allLessons, allBrands, allServices, messages] = await Promise.all([
          listCourses(),
          adminListAllLessons(),
          listBrandsWithCounts(),
          listServerServices(),
          adminListContactMessages(),
        ]);
        res.json({
          courses: allCourses,
          lessons: allLessons,
          brands: allBrands,
          servers: allServices,
          messages,
        });
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'تعذر تحميل بيانات الإدارة';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/admin/courses',
    requireAuth,
    requirePermissionAny('courses.manage'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body ?? {};
        if (!body.slug || !body.title || !body.category) {
          return res.status(400).json({ error: 'يرجى إدخال الرابط والعنوان والتصنيف' });
        }
        const created = await adminCreateCourse({
          slug: String(body.slug).trim(),
          title: String(body.title).trim(),
          category: String(body.category).trim(),
          shortDesc: String(body.shortDesc || '').trim(),
          description: String(body.description || '').trim(),
          duration: String(body.duration || '30 ساعة').trim(),
          level: String(body.level || 'متوسط').trim(),
          price: Number(body.price) || 0,
          instructorName: String(body.instructorName || 'فريق Soft Empire').trim(),
          instructorTitle: String(body.instructorTitle || 'مدرب معتمد').trim(),
          imageUrl: String(
            body.imageUrl || '/src/assets/images/course_software_online_1796497859534.jpg'
          ).trim(),
          isFeatured: body.isFeatured !== false,
        });
        await auditExpressAction(req, 'course.create', 'course', String(created.id), {
          title: created.title,
        });
        res.status(201).json(created);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'تعذر إضافة الكورس';
        res.status(500).json({ error: message });
      }
    }
  );

  app.put(
    '/api/admin/courses/:id',
    requireAuth,
    requirePermissionAny('courses.manage'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const body = req.body ?? {};
        const updated = await adminUpdateCourse(id, {
          ...(body.title !== undefined ? { title: String(body.title).trim() } : {}),
          ...(body.category !== undefined ? { category: String(body.category).trim() } : {}),
          ...(body.shortDesc !== undefined ? { shortDesc: String(body.shortDesc).trim() } : {}),
          ...(body.description !== undefined ? { description: String(body.description).trim() } : {}),
          ...(body.duration !== undefined ? { duration: String(body.duration).trim() } : {}),
          ...(body.level !== undefined ? { level: String(body.level).trim() } : {}),
          ...(body.price !== undefined ? { price: Number(body.price) } : {}),
          ...(body.instructorName !== undefined
            ? { instructorName: String(body.instructorName).trim() }
            : {}),
          ...(body.instructorTitle !== undefined
            ? { instructorTitle: String(body.instructorTitle).trim() }
            : {}),
          ...(body.imageUrl !== undefined ? { imageUrl: String(body.imageUrl).trim() } : {}),
        });
        await auditExpressAction(req, 'course.update', 'course', String(id));
        res.json(updated);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'تعذر تحديث الكورس';
        res.status(500).json({ error: message });
      }
    }
  );

  app.delete(
    '/api/admin/courses/:id',
    requireAuth,
    requirePermissionAny('courses.manage'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        await adminDeleteCourse(id);
        await auditExpressAction(req, 'course.delete', 'course', String(id));
        res.json({ ok: true });
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'تعذر حذف الكورس';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post('/api/admin/lessons', requireAuth, requirePermissionAny('courses.manage'), async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      if (!body.courseId || !body.title) {
        return res.status(400).json({ error: 'يرجى تحديد الكورس وعنوان الدرس' });
      }
      const created = await adminCreateLesson({
        courseId: Number(body.courseId),
        title: String(body.title).trim(),
        description: String(body.description || '').trim(),
        durationMinutes: Number(body.durationMinutes) || 20,
        sortOrder: Number(body.sortOrder) || 1,
        videoUrl: String(
          body.videoUrl ||
            'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
        ).trim(),
        isFreePreview: Boolean(body.isFreePreview),
        resourcesJson:
          typeof body.resourcesJson === 'string'
            ? body.resourcesJson
            : JSON.stringify(body.resources || []),
      });
      await auditExpressAction(req, 'lesson.create', 'lesson', String(created.id), {
        title: created.title,
      });
      res.status(201).json(created);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر إضافة الدرس';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/admin/lessons/:id', requireAuth, requirePermissionAny('courses.manage'), async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const body = req.body ?? {};
      const updated = await adminUpdateLesson(id, {
        ...(body.courseId !== undefined ? { courseId: Number(body.courseId) } : {}),
        ...(body.title !== undefined ? { title: String(body.title).trim() } : {}),
        ...(body.description !== undefined ? { description: String(body.description).trim() } : {}),
        ...(body.durationMinutes !== undefined
          ? { durationMinutes: Number(body.durationMinutes) }
          : {}),
        ...(body.sortOrder !== undefined ? { sortOrder: Number(body.sortOrder) } : {}),
        ...(body.videoUrl !== undefined ? { videoUrl: String(body.videoUrl).trim() } : {}),
        ...(body.isFreePreview !== undefined
          ? { isFreePreview: Boolean(body.isFreePreview) }
          : {}),
      });
      await auditExpressAction(req, 'lesson.update', 'lesson', String(id));
      res.json(updated);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحديث الدرس';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/admin/lessons/:id', requireAuth, requirePermissionAny('courses.manage'), async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      await adminDeleteLesson(id);
      await auditExpressAction(req, 'lesson.delete', 'lesson', String(id));
      res.json({ ok: true });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر حذف الدرس';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/brands', requireAuth, requirePermissionAny('boardviews.manage', 'services.manage'), async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      if (!body.slug || !body.name || !body.nameAr) {
        return res.status(400).json({ error: 'يرجى إدخال اسم الماركة باللغتين' });
      }
      const created = await adminCreateBrand({
        slug: String(body.slug).trim().toLowerCase(),
        name: String(body.name).trim(),
        nameAr: String(body.nameAr).trim(),
        tagline: String(body.tagline || '').trim(),
        accentColor: String(body.accentColor || '#2F6BFF').trim(),
        sortOrder: Number(body.sortOrder) || 99,
      });
      await auditExpressAction(req, 'brand.create', 'brand', String(created.id), {
        slug: created.slug,
      });
      res.status(201).json(created);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر إضافة الماركة';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/admin/brands/:id', requireAuth, requirePermissionAny('boardviews.manage', 'services.manage'), async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const body = req.body ?? {};
      const updated = await adminUpdateBrand(id, {
        ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
        ...(body.nameAr !== undefined ? { nameAr: String(body.nameAr).trim() } : {}),
        ...(body.tagline !== undefined ? { tagline: String(body.tagline).trim() } : {}),
        ...(body.accentColor !== undefined ? { accentColor: String(body.accentColor).trim() } : {}),
      });
      await auditExpressAction(req, 'brand.update', 'brand', String(id));
      res.json(updated);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحديث الماركة';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/admin/brands/:id', requireAuth, requirePermissionAny('boardviews.manage', 'services.manage'), async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      await adminDeleteBrand(id);
      await auditExpressAction(req, 'brand.delete', 'brand', String(id));
      res.json({ ok: true });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر حذف الماركة';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/servers', requireAuth, requirePermissionAny('servers.manage', 'services.manage'), async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      if (!body.brandId || !body.name || !body.priceLabel) {
        return res.status(400).json({ error: 'يرجى تحديد الماركة واسم الخدمة والسعر' });
      }
      const created = await adminCreateServerService({
        brandId: Number(body.brandId),
        name: String(body.name).trim(),
        description: String(body.description || '').trim(),
        serviceType: String(body.serviceType || 'FRP').trim(),
        priceLabel: String(body.priceLabel).trim(),
        deliveryTime: String(body.deliveryTime || 'فوري').trim(),
        isPopular: Boolean(body.isPopular),
      });
      await auditExpressAction(req, 'server.create', 'server', String(created.id), {
        name: created.name,
      });
      res.status(201).json(created);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر إضافة الخدمة';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/admin/servers/:id', requireAuth, requirePermissionAny('servers.manage', 'services.manage'), async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const body = req.body ?? {};
      const updated = await adminUpdateServerService(id, {
        ...(body.brandId !== undefined ? { brandId: Number(body.brandId) } : {}),
        ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
        ...(body.description !== undefined ? { description: String(body.description).trim() } : {}),
        ...(body.serviceType !== undefined ? { serviceType: String(body.serviceType).trim() } : {}),
        ...(body.priceLabel !== undefined ? { priceLabel: String(body.priceLabel).trim() } : {}),
        ...(body.deliveryTime !== undefined ? { deliveryTime: String(body.deliveryTime).trim() } : {}),
        ...(body.isPopular !== undefined ? { isPopular: Boolean(body.isPopular) } : {}),
      });
      await auditExpressAction(req, 'server.update', 'server', String(id));
      res.json(updated);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحديث الخدمة';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/admin/servers/:id', requireAuth, requirePermissionAny('servers.manage', 'services.manage'), async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      await adminDeleteServerService(id);
      await auditExpressAction(req, 'server.delete', 'server', String(id));
      res.json({ ok: true });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر حذف الخدمة';
      res.status(500).json({ error: message });
    }
  });

  // Services Store Public Routes
  app.get('/api/store/categories', async (_req, res) => {
    try {
      const data = await listServiceCategories();
      res.json(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل الأقسام';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/store/services', async (req, res) => {
    try {
      const categorySlug =
        typeof req.query.category === 'string' ? req.query.category : 'all';
      const brand = typeof req.query.brand === 'string' ? req.query.brand : 'all';
      const serviceType =
        typeof req.query.type === 'string' ? req.query.type : 'all';
      const minPrice =
        typeof req.query.minPrice === 'string' && req.query.minPrice !== ''
          ? Number(req.query.minPrice)
          : undefined;
      const maxPrice =
        typeof req.query.maxPrice === 'string' && req.query.maxPrice !== ''
          ? Number(req.query.maxPrice)
          : undefined;
      const delivery =
        typeof req.query.delivery === 'string' ? req.query.delivery : 'all';
      const sort =
        typeof req.query.sort === 'string' ? req.query.sort : 'popular';
      const search = typeof req.query.search === 'string' ? req.query.search : '';

      const data = await listStoreServices({
        categorySlug,
        brand,
        serviceType,
        minPrice,
        maxPrice,
        delivery,
        sort,
        search,
      });
      res.json(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل الخدمات';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/store/services/:id', async (req, res) => {
    try {
      const service = await getStoreServiceById(Number(req.params.id));
      if (!service) {
        return res.status(404).json({ error: 'الخدمة غير موجودة' });
      }
      res.json(service);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل الخدمة';
      res.status(500).json({ error: message });
    }
  });

  // Services Store Authenticated Routes (Orders & Wallet)
  app.get('/api/store/orders', requireAuth, async (req: AuthRequest, res) => {
    try {
      const data = await listUserOrders(req.dbUser!.id);
      res.json(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل الطلبات';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/store/orders', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const order = await createStoreOrder(req.dbUser!.id, {
        serviceId:
          body.serviceId !== undefined ? Number(body.serviceId) : undefined,
        catalogServiceId:
          body.catalogServiceId !== undefined
            ? Number(body.catalogServiceId)
            : undefined,
        inputValues: body.inputValues || {},
        paymentMethod: String(body.paymentMethod || 'vodafone_cash'),
        currency: body.currency === 'USD' ? 'USD' : 'EGP',
        ownershipConfirmed: Boolean(body.ownershipConfirmed),
        selectedPackageLabel: body.selectedPackageLabel
          ? String(body.selectedPackageLabel)
          : undefined,
      });
      res.status(201).json(order);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تنفيذ الطلب';
      res.status(400).json({ error: message });
    }
  });

  // Guest Order Checkout & Public Tracking Routes (No Login Required)
  app.post('/api/orders', async (req, res) => {
    try {
      const forwardedFor = req.headers['x-forwarded-for'];
      const clientIp =
        (typeof forwardedFor === 'string'
          ? forwardedFor.split(',')[0]?.trim()
          : undefined) ||
        req.ip ||
        'unknown';
      const created = await createGuestOrderInDb(req.body ?? {}, clientIp);
      res.status(201).json(created);
    } catch (error: unknown) {
      if (error instanceof GuestOrderError) {
        return res.status(error.status).json({ error: error.message });
      }
      const message = error instanceof Error ? error.message : 'تعذر تسجيل الطلب';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/orders/lookup', async (req, res) => {
    try {
      const ref = String(req.body?.ref || '');
      const whatsapp = String(req.body?.whatsapp || '');
      const found = await lookupGuestOrderPublicInDb(ref, whatsapp);
      if (!found) {
        return res.status(404).json({ error: 'مفيش طلب بالبيانات دي' });
      }
      res.json(found);
    } catch {
      res.status(404).json({ error: 'مفيش طلب بالبيانات دي' });
    }
  });

  app.get('/api/orders/:ref', async (req, res) => {
    try {
      const token = typeof req.query.k === 'string' ? req.query.k : '';
      const order = await getGuestOrderByTokenInDb(req.params.ref, token);
      if (!order) {
        return res.status(404).json({ error: 'الطلب غير موجود' });
      }
      res.json(order);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل حالة الطلب';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/admin/orders', requireAuth, requirePermissionAny('orders.view', 'orders.edit'), async (req, res) => {
    try {
      const statusFilter =
        typeof req.query.status === 'string' ? req.query.status : 'open';
      const ordersList = await adminListGuestOrdersInDb(statusFilter);
      res.json({ orders: ordersList });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل طلبات الزوار';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/orders/:ref/status', requireAuth, requirePermissionAny('orders.edit'), async (req: AuthRequest, res) => {
    try {
      const status = String(req.body?.status || '');
      const note = String(req.body?.note || '');
      const updated = await adminUpdateGuestOrderStatusInDb(
        req.params.ref,
        status,
        note,
        req.dbUser?.email || 'admin'
      );
      await auditExpressAction(req, 'order.status_update', 'order', String(req.params.ref), {
        status,
        note,
      });
      res.json({ order: updated });
    } catch (error: unknown) {
      if (error instanceof GuestOrderError) {
        return res.status(error.status).json({ error: error.message });
      }
      const message = error instanceof Error ? error.message : 'تعذر تحديث حالة الطلب';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/store/wallet', requireAuth, async (req: AuthRequest, res) => {
    try {
      const data = await getWalletWithTransactions(req.dbUser!.id);
      res.json(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل المحفظة';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/store/wallet/topup', requireAuth, async (req: AuthRequest, res) => {
    try {
      const amountEgp = Number(req.body?.amountEgp);
      const paymentMethod = String(req.body?.paymentMethod || 'فودافون كاش');
      const result = await topUpWallet(req.dbUser!.id, amountEgp, paymentMethod);
      res.status(201).json(result);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر شحن المحفظة';
      res.status(400).json({ error: message });
    }
  });

  // Services Store Admin Routes
  app.get('/api/admin/store/overview', requireAuth, requirePermissionAny('orders.view', 'orders.edit', 'services.manage'), async (_req, res) => {
    try {
      const [categories, services, ordersList] = await Promise.all([
        listServiceCategories(),
        listStoreServices(),
        adminListAllOrders(),
      ]);
      res.json({ categories, services, orders: ordersList });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل بيانات المتجر';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/store/categories', requireAuth, requirePermissionAny('services.manage'), async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      if (!body.slug || !body.name) {
        return res.status(400).json({ error: 'يرجى إدخال الرابط واسم القسم' });
      }
      const created = await adminCreateCategory({
        slug: String(body.slug).trim(),
        name: String(body.name).trim(),
        description: String(body.description || '').trim(),
        iconName: String(body.iconName || 'ShieldOff').trim(),
        accentColor: String(body.accentColor || '#2F6BFF').trim(),
        sortOrder: Number(body.sortOrder) || 10,
      });
      await auditExpressAction(req, 'store.category_create', 'store_category', String(created.id));
      res.status(201).json(created);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر إضافة القسم';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/admin/store/categories/:id', requireAuth, requirePermissionAny('services.manage'), async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const updated = await adminUpdateCategory(Number(req.params.id), {
        ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
        ...(body.description !== undefined ? { description: String(body.description).trim() } : {}),
        ...(body.iconName !== undefined ? { iconName: String(body.iconName).trim() } : {}),
        ...(body.accentColor !== undefined ? { accentColor: String(body.accentColor).trim() } : {}),
        ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
      });
      await auditExpressAction(req, 'store.category_update', 'store_category', String(req.params.id));
      res.json(updated);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحديث القسم';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/admin/store/categories/:id', requireAuth, requirePermissionAny('services.manage'), async (req: AuthRequest, res) => {
    try {
      await adminDeleteCategory(Number(req.params.id));
      await auditExpressAction(req, 'store.category_delete', 'store_category', String(req.params.id));
      res.json({ ok: true });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر حذف القسم';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/store/services', requireAuth, requirePermissionAny('services.manage'), async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      if (!body.categoryId || !body.name || !body.priceEgp) {
        return res.status(400).json({ error: 'يرجى تحديد القسم واسم الخدمة والسعر' });
      }
      const created = await adminCreateStoreService({
        categoryId: Number(body.categoryId),
        brandName: String(body.brandName || 'عام').trim(),
        name: String(body.name).trim(),
        shortDesc: String(body.shortDesc || '').trim(),
        fullDesc: String(body.fullDesc || body.shortDesc || '').trim(),
        serviceType: String(body.serviceType || 'خدمة رقمية').trim(),
        priceEgp: Number(body.priceEgp),
        priceUsd: String(body.priceUsd || (Number(body.priceEgp) / 50).toFixed(2)),
        deliveryTime: String(body.deliveryTime || 'فوري').trim(),
        deliveryMinutes: Number(body.deliveryMinutes) || 15,
        status: String(body.status || 'available'),
        isPopular: Boolean(body.isPopular),
        notes: String(body.notes || ''),
      });
      await auditExpressAction(req, 'store.service_create', 'store_service', String(created.id));
      res.status(201).json(created);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر إضافة الخدمة';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/admin/store/services/:id', requireAuth, requirePermissionAny('services.manage'), async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const updated = await adminUpdateStoreService(Number(req.params.id), {
        ...(body.categoryId !== undefined ? { categoryId: Number(body.categoryId) } : {}),
        ...(body.brandName !== undefined ? { brandName: String(body.brandName).trim() } : {}),
        ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
        ...(body.shortDesc !== undefined ? { shortDesc: String(body.shortDesc).trim() } : {}),
        ...(body.serviceType !== undefined ? { serviceType: String(body.serviceType).trim() } : {}),
        ...(body.priceEgp !== undefined ? { priceEgp: Number(body.priceEgp) } : {}),
        ...(body.priceUsd !== undefined ? { priceUsd: String(body.priceUsd) } : {}),
        ...(body.deliveryTime !== undefined ? { deliveryTime: String(body.deliveryTime).trim() } : {}),
        ...(body.status !== undefined ? { status: String(body.status) } : {}),
        ...(body.isPopular !== undefined ? { isPopular: Boolean(body.isPopular) } : {}),
      });
      await auditExpressAction(req, 'store.service_update', 'store_service', String(req.params.id));
      res.json(updated);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحديث الخدمة';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/admin/store/services/:id', requireAuth, requirePermissionAny('services.manage'), async (req: AuthRequest, res) => {
    try {
      await adminDeleteStoreService(Number(req.params.id));
      await auditExpressAction(req, 'store.service_delete', 'store_service', String(req.params.id));
      res.json({ ok: true });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر حذف الخدمة';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/store/services/bulk-price', requireAuth, requirePermissionAny('services.manage'), async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const result = await bulkUpdateStorePrices({
        categoryId: body.categoryId ? Number(body.categoryId) : undefined,
        mode: body.mode === 'fixed' ? 'fixed' : 'percent',
        amount: Number(body.amount) || 0,
      });
      await auditExpressAction(req, 'store.bulk_price_update', 'store_service', 'bulk', {
        updatedCount: result.updatedCount,
      });
      res.json(result);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحديث الأسعار';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/store/services/import-csv', requireAuth, requirePermissionAny('services.manage'), async (req: AuthRequest, res) => {
    try {
      const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
      const result = await importStoreServicesCsv(rows);
      await auditExpressAction(req, 'store.services_import', 'store_service', 'csv', {
        importedCount: result.importedCount,
      });
      res.status(201).json(result);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر استيراد البيانات';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/admin/store/orders/:id', requireAuth, requirePermissionAny('orders.edit'), async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const updated = await adminUpdateOrderStatus(Number(req.params.id), {
        status: String(body.status || 'pending_review'),
        adminNotes: body.adminNotes !== undefined ? String(body.adminNotes) : undefined,
        resultOutput: body.resultOutput !== undefined ? String(body.resultOutput) : undefined,
        refundWallet: Boolean(body.refundWallet),
      });
      await auditExpressAction(req, 'store_order.update', 'store_order', String(req.params.id), {
        status: String(body.status || ''),
      });
      res.json(updated);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحديث الطلب';
      res.status(500).json({ error: message });
    }
  });

  // Phone Boardviews Foundation Routes
  app.get('/api/boardviews/overview', async (_req, res) => {
    try {
      const data = await getBoardviewsOverview();
      res.json(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل بيانات المخططات';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/boardviews/search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const data = await searchBoardviews(q);
      res.json(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر البحث في المخططات';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/boardviews/brands', async (_req, res) => {
    try {
      const data = await listBoardviewBrands();
      res.json(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل ماركات المخططات';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/boardviews/brands/:brand/models', async (req, res) => {
    try {
      const brandSlug = String(req.params.brand || '').trim().toLowerCase();
      const search = typeof req.query.search === 'string' ? req.query.search : '';
      const series = typeof req.query.series === 'string' ? req.query.series : 'all';
      const chipset = typeof req.query.chipset === 'string' ? req.query.chipset : 'all';
      const sort = typeof req.query.sort === 'string' ? req.query.sort : 'latest';
      const year =
        typeof req.query.year === 'string' && req.query.year !== '' && req.query.year !== 'all'
          ? Number(req.query.year)
          : undefined;
      const result = await getBrandModels(brandSlug, {
        search,
        series,
        year,
        chipset,
        sort,
      });
      if (!result) {
        return res.status(404).json({ error: 'الماركة غير موجودة' });
      }
      res.json(result);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل الموديلات';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/boardviews/brands/:brand/:model', async (req, res) => {
    try {
      const brandSlug = String(req.params.brand || '').trim().toLowerCase();
      const modelSlug = String(req.params.model || '').trim().toLowerCase();
      const detail = await getModelDetail(brandSlug, modelSlug);
      if (!detail) {
        return res.status(404).json({ error: 'الموديل غير موجود' });
      }
      res.json(detail);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل تفاصيل الموديل';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/boardviews/brands/:brand/:model/notes', requireAuth, async (req: AuthRequest, res) => {
    try {
      const brandSlug = String(req.params.brand || '').trim().toLowerCase();
      const modelSlug = String(req.params.model || '').trim().toLowerCase();
      const title = String(req.body?.title || '').trim();
      const content = String(req.body?.content || '').trim();
      const pinTag = String(req.body?.pinTag || 'عام').trim();

      if (!title || !content) {
        return res.status(400).json({ error: 'يرجى كتابة عنوان الملاحظة وتفاصيلها' });
      }

      const created = await createModelNote({
        brandSlug,
        modelSlug,
        userId: req.dbUser!.id,
        authorName: req.dbUser!.displayName || req.dbUser!.email.split('@')[0] || 'فني صيانة',
        authorRole: req.dbUser!.role === 'admin' ? 'مهندس مشرف' : 'فني صيانة',
        pinTag,
        title,
        content,
      });

      res.status(201).json(created);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر إضافة الملاحظة';
      res.status(400).json({ error: message });
    }
  });

  app.get('/api/boardviews/devices/:boardId/circuits', optionalAuth, async (req, res) => {
    try {
      const boardId = Number(req.params.boardId);
      if (!Number.isInteger(boardId) || boardId <= 0) {
        return res.status(400).json({ error: 'معرف اللوحة غير صالح' });
      }
      const result = await getDeviceCircuits(boardId);
      if (!result) {
        return res.status(404).json({ error: 'الجهاز أو اللوحة غير موجودة' });
      }
      res.json(result);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل دوائر الجهاز';
      res.status(500).json({ error: message });
    }
  });

  app.get(
    '/api/boardviews/devices/:boardId/circuits/:circuitSlug',
    optionalAuth,
    async (req, res) => {
      try {
        const boardId = Number(req.params.boardId);
        const circuitSlug = String(req.params.circuitSlug || '').trim().toLowerCase();
        if (!Number.isInteger(boardId) || boardId <= 0 || !circuitSlug) {
          return res.status(400).json({ error: 'معرف اللوحة أو الدائرة غير صالح' });
        }
        const result = await getCircuitSections(boardId, circuitSlug);
        if (!result) {
          return res.status(404).json({ error: 'الدائرة المطلوبة غير موجودة' });
        }
        res.json(result);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'تعذر تحميل أقسام الدائرة';
        res.status(500).json({ error: message });
      }
    }
  );

  app.get('/api/boardviews/boards/:boardId', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const boardId = Number(req.params.boardId);
      if (!Number.isInteger(boardId) || boardId <= 0) {
        return res.status(400).json({ error: 'معرف المخطط غير صالح' });
      }
      const isAdmin = req.dbUser?.role === 'admin';
      const data = await getBoardById(boardId, isAdmin);
      if (!data) {
        return res.status(404).json({ error: 'المخطط غير موجود' });
      }

      const viewerKey = getViewerKey(req);
      const recordUsage = req.query.consume !== '0';
      const authz = await authorizeAndRecordBoardView({
        boardId: data.board.id,
        modelId: data.model.id,
        accessLevel: data.board.accessLevel,
        userId: req.dbUser?.id ?? null,
        userRole: req.dbUser?.role ?? null,
        viewerKey,
        recordUsage,
      });

      if (!authz.allowed) {
        return res.status(403).json({
          error: authz.reason,
          code: authz.code,
          requiredLevel: authz.requiredLevel,
          modelId: data.model.id,
          boardVersion: data.board.boardVersion,
          accessStatus: authz.accessStatus,
        });
      }

      const connectivityDoc = await getBoardConnectivityDocument(boardId);

      res.json({
        ...data,
        connectivityDoc,
        accessStatus: authz.accessStatus,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل بيانات المخطط';
      res.status(500).json({ error: message });
    }
  });

  // Phone Boardviews Plans, Subscriptions, Credits & Access Control
  app.get('/api/boardviews/plans', (_req, res) => {
    res.json({
      plans: BOARDVIEW_PLANS,
      creditPacks: BOARDVIEW_CREDIT_PACKS,
      paymentMethods: ALLOWED_PAYMENT_METHODS,
    });
  });

  app.get('/api/boardviews/access-status', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const status = await getBoardviewAccessStatus({
        userId: req.dbUser?.id ?? null,
        userRole: req.dbUser?.role ?? null,
        viewerKey: getViewerKey(req),
      });
      res.json({
        isAuthenticated: status.isAuthenticated,
        isAdmin: status.isAdmin,
        dailyLimit: status.dailyLimit,
        usedToday: status.usedToday,
        remainingToday: status.remainingToday,
        hasUnlimitedDaily: status.hasUnlimitedDaily,
        activeSubscription: status.activeSubscription,
        creditsBalance: status.creditsBalance,
        unlockedModelIds: status.unlockedModelIds,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر التحقق من الصلاحيات';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/boardviews/subscribe', requireAuth, async (req: AuthRequest, res) => {
    try {
      const planCode = String(req.body?.planCode || '').trim();
      const paymentMethod = String(req.body?.paymentMethod || '').trim();
      const paymentReference = String(req.body?.paymentReference || '').trim();
      if (!isAllowedPaymentMethod(paymentMethod)) {
        return res.status(400).json({ error: 'وسيلة الدفع المختارة غير مدعومة' });
      }
      const subscription = await subscribeBoardviewPlan({
        userId: req.dbUser!.id,
        planCode,
        paymentMethod,
        paymentReference,
      });
      const accessStatus = await getBoardviewAccessStatus({
        userId: req.dbUser!.id,
        userRole: req.dbUser!.role,
        viewerKey: getViewerKey(req),
      });
      res.status(201).json({ subscription, accessStatus });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تفعيل الاشتراك';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/boardviews/credits/purchase', requireAuth, async (req: AuthRequest, res) => {
    try {
      const packCode = String(req.body?.packCode || '').trim();
      const paymentMethod = String(req.body?.paymentMethod || '').trim();
      const paymentReference = String(req.body?.paymentReference || '').trim();
      if (!isAllowedPaymentMethod(paymentMethod)) {
        return res.status(400).json({ error: 'وسيلة الدفع المختارة غير مدعومة' });
      }
      const result = await purchaseCreditPack({
        userId: req.dbUser!.id,
        packCode,
        paymentMethod,
        paymentReference,
      });
      const accessStatus = await getBoardviewAccessStatus({
        userId: req.dbUser!.id,
        userRole: req.dbUser!.role,
        viewerKey: getViewerKey(req),
      });
      res.status(201).json({ ...result, accessStatus });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر شراء رصيد الموديلات';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/boardviews/models/:modelId/unlock', requireAuth, async (req: AuthRequest, res) => {
    try {
      const modelId = Number(req.params.modelId);
      if (!Number.isInteger(modelId) || modelId <= 0) {
        return res.status(400).json({ error: 'معرف الموديل غير صالح' });
      }
      const result = await unlockModelWithCredit({
        userId: req.dbUser!.id,
        modelId,
      });
      const accessStatus = await getBoardviewAccessStatus({
        userId: req.dbUser!.id,
        userRole: req.dbUser!.role,
        viewerKey: getViewerKey(req),
      });
      res.json({ ...result, accessStatus });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر فتح الموديل باستخدام الرصيد';
      res.status(400).json({ error: message });
    }
  });

  app.get('/api/boardviews/dashboard', requireAuth, async (req: AuthRequest, res) => {
    try {
      const summary = await getUserBoardviewsDashboard({
        userId: req.dbUser!.id,
        userRole: req.dbUser!.role,
        viewerKey: getViewerKey(req),
      });
      res.json(summary);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل ملخص الاشتراكات والمخططات';
      res.status(500).json({ error: message });
    }
  });

  // Phone Boardviews Admin Area Routes (Admin Role Only)
  app.get('/api/admin/boardviews/overview', requireAuth, requirePermissionAny('boardviews.manage'), async (_req, res) => {
    try {
      const data = await getBoardviewsAdminOverview();
      res.json(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل لوحة إدارة المخططات';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/boardviews/brands', requireAuth, requirePermissionAny('boardviews.manage'), async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const slug = String(body.slug || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-');
      const nameEn = String(body.nameEn || body.name || '').trim();
      const nameAr = String(body.nameAr || '').trim();
      const logoUrl = String(body.logoUrl || '').trim();
      if (!slug || !nameEn || !nameAr) {
        return res.status(400).json({ error: 'يرجى إدخال الرابط والاسم بالعربية والإنجليزية' });
      }
      if (!isSafeImageUrl(logoUrl)) {
        return res.status(400).json({ error: 'صيغة رابط أو ملف الشعار غير مدعومة' });
      }
      const created = await adminCreateBvBrand(
        {
          slug,
          name: nameEn,
          nameEn,
          nameAr,
          logoUrl,
          tagline: String(body.tagline || '').trim(),
          accentColor: String(body.accentColor || '#2F6BFF').trim(),
          sortOrder: Number(body.sortOrder) || 50,
        },
        { id: req.dbUser!.id, email: req.dbUser!.email }
      );
      res.status(201).json(created);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر إضافة الماركة';
      res.status(400).json({ error: message });
    }
  });

  app.put('/api/admin/boardviews/brands/:id', requireAuth, requirePermissionAny('boardviews.manage'), async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'معرف الماركة غير صالح' });
      }
      const body = req.body ?? {};
      if (body.logoUrl !== undefined && !isSafeImageUrl(String(body.logoUrl))) {
        return res.status(400).json({ error: 'صيغة رابط أو ملف الشعار غير مدعومة' });
      }
      const updated = await adminUpdateBvBrand(
        id,
        {
          ...(body.nameEn !== undefined
            ? { name: String(body.nameEn).trim(), nameEn: String(body.nameEn).trim() }
            : {}),
          ...(body.nameAr !== undefined ? { nameAr: String(body.nameAr).trim() } : {}),
          ...(body.logoUrl !== undefined ? { logoUrl: String(body.logoUrl).trim() } : {}),
          ...(body.tagline !== undefined ? { tagline: String(body.tagline).trim() } : {}),
          ...(body.accentColor !== undefined ? { accentColor: String(body.accentColor).trim() } : {}),
          ...(body.sortOrder !== undefined ? { sortOrder: Number(body.sortOrder) || 0 } : {}),
        },
        { id: req.dbUser!.id, email: req.dbUser!.email }
      );
      res.json(updated);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحديث الماركة';
      res.status(400).json({ error: message });
    }
  });

  app.delete('/api/admin/boardviews/brands/:id', requireAuth, requirePermissionAny('boardviews.manage'), async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'معرف الماركة غير صالح' });
      }
      await adminDeleteBvBrand(id, { id: req.dbUser!.id, email: req.dbUser!.email });
      res.json({ ok: true });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر حذف الماركة';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/admin/boardviews/models', requireAuth, requirePermissionAny('boardviews.manage'), async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const brandId = Number(body.brandId);
      const name = String(body.name || '').trim();
      const slug = String(body.slug || name)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '');
      const imageUrl = String(body.imageUrl || '').trim();
      if (!Number.isInteger(brandId) || !name || !slug) {
        return res.status(400).json({ error: 'يرجى تحديد الماركة واسم الموديل والرابط' });
      }
      if (!isSafeImageUrl(imageUrl)) {
        return res.status(400).json({ error: 'صيغة صورة الموديل غير مدعومة' });
      }
      const created = await adminCreateBvModel(
        {
          brandId,
          name,
          slug,
          series: String(body.series || 'General').trim(),
          year: Number(body.year) || new Date().getFullYear(),
          imageUrl,
          chipset: String(body.chipset || 'Unknown SoC').trim(),
          isPublished: body.isPublished !== false,
        },
        { id: req.dbUser!.id, email: req.dbUser!.email }
      );
      res.status(201).json(created);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر إضافة الموديل';
      res.status(400).json({ error: message });
    }
  });

  app.put('/api/admin/boardviews/models/:id', requireAuth, requirePermissionAny('boardviews.manage'), async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'معرف الموديل غير صالح' });
      }
      const body = req.body ?? {};
      if (body.imageUrl !== undefined && !isSafeImageUrl(String(body.imageUrl))) {
        return res.status(400).json({ error: 'صيغة صورة الموديل غير مدعومة' });
      }
      const updated = await adminUpdateBvModel(
        id,
        {
          ...(body.brandId !== undefined ? { brandId: Number(body.brandId) } : {}),
          ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
          ...(body.series !== undefined ? { series: String(body.series).trim() } : {}),
          ...(body.year !== undefined ? { year: Number(body.year) } : {}),
          ...(body.chipset !== undefined ? { chipset: String(body.chipset).trim() } : {}),
          ...(body.imageUrl !== undefined ? { imageUrl: String(body.imageUrl).trim() } : {}),
          ...(body.isPublished !== undefined ? { isPublished: Boolean(body.isPublished) } : {}),
        },
        { id: req.dbUser!.id, email: req.dbUser!.email }
      );
      res.json(updated);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحديث الموديل';
      res.status(400).json({ error: message });
    }
  });

  app.delete('/api/admin/boardviews/models/:id', requireAuth, requirePermissionAny('boardviews.manage'), async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'معرف الموديل غير صالح' });
      }
      await adminDeleteBvModel(id, { id: req.dbUser!.id, email: req.dbUser!.email });
      res.json({ ok: true });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر حذف الموديل';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/admin/boardviews/models/import-csv', requireAuth, requirePermissionAny('boardviews.manage'), async (req: AuthRequest, res) => {
    try {
      const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
      if (rows.length === 0) {
        return res.status(400).json({ error: 'لا توجد صفوف صالحة للاستيراد' });
      }
      const result = await adminBulkImportBvModels(rows, {
        id: req.dbUser!.id,
        email: req.dbUser!.email,
      });
      res.status(201).json(result);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر استيراد ملف CSV';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/admin/boardviews/models/bulk-edit', requireAuth, requirePermissionAny('boardviews.manage'), async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const modelIds = Array.isArray(body.modelIds)
        ? body.modelIds.map((x: unknown) => Number(x)).filter((n: number) => Number.isInteger(n) && n > 0)
        : [];
      const result = await adminBulkEditBvModels(
        {
          modelIds,
          series: typeof body.series === 'string' ? body.series : undefined,
          year: body.year !== undefined && body.year !== '' ? Number(body.year) : undefined,
          chipset: typeof body.chipset === 'string' ? body.chipset : undefined,
          isPublished: body.isPublished !== undefined ? Boolean(body.isPublished) : undefined,
        },
        { id: req.dbUser!.id, email: req.dbUser!.email }
      );
      res.json(result);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تنفيذ التعديل الجماعي';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/admin/boardviews/boards', requireAuth, requirePermissionAny('boardviews.manage'), async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const modelId = Number(body.modelId);
      const boardVersion = String(body.boardVersion || '').trim();
      if (!Number.isInteger(modelId) || !boardVersion) {
        return res.status(400).json({ error: 'يرجى تحديد الموديل وإصدار البوردة' });
      }
      const created = await adminCreateBvBoard(
        {
          modelId,
          boardVersion,
          sideViews: typeof body.sideViews === 'string' ? body.sideViews : '["top","bottom"]',
          status: String(body.status || 'available'),
          accessLevel: String(body.accessLevel || 'free'),
          isPublished: body.isPublished !== false,
        },
        { id: req.dbUser!.id, email: req.dbUser!.email }
      );
      res.status(201).json(created);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر إضافة المخطط';
      res.status(400).json({ error: message });
    }
  });

  app.put('/api/admin/boardviews/boards/:id', requireAuth, requirePermissionAny('boardviews.manage'), async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'معرف المخطط غير صالح' });
      }
      const body = req.body ?? {};
      const updated = await adminUpdateBvBoard(
        id,
        {
          ...(body.boardVersion !== undefined ? { boardVersion: String(body.boardVersion).trim() } : {}),
          ...(body.sideViews !== undefined ? { sideViews: String(body.sideViews) } : {}),
          ...(body.status !== undefined ? { status: String(body.status) } : {}),
          ...(body.accessLevel !== undefined ? { accessLevel: String(body.accessLevel) } : {}),
          ...(body.isPublished !== undefined ? { isPublished: Boolean(body.isPublished) } : {}),
        },
        { id: req.dbUser!.id, email: req.dbUser!.email }
      );
      res.json(updated);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحديث المخطط';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/admin/boardviews/boards/:id/upload-data', requireAuth, requirePermissionAny('boardviews.manage'), async (req: AuthRequest, res) => {
    try {
      const boardId = Number(req.params.id);
      if (!Number.isInteger(boardId) || boardId <= 0) {
        return res.status(400).json({ error: 'معرف المخطط غير صالح' });
      }
      const body = req.body ?? {};
      const docObj = body.document;
      if (!docObj || typeof docObj !== 'object' || !Array.isArray(docObj.components)) {
        return res.status(400).json({ error: 'ملف المخطط المحلل غير صالح' });
      }
      const sides = new Set<string>();
      let netsSet = new Set<string>();
      for (const comp of docObj.components) {
        if (comp?.side === 'top' || comp?.side === 'bottom') sides.add(comp.side);
        if (Array.isArray(comp?.pins)) {
          for (const pin of comp.pins) {
            if (pin?.net && pin.net !== 'NC' && pin.net !== 'GND') {
              netsSet.add(String(pin.net));
            }
          }
        }
      }
      const updated = await adminUploadBvBoardData(
        {
          boardId,
          boardJson: JSON.stringify(docObj),
          sourceFormat: String(body.sourceFormat || 'json'),
          componentsCount: docObj.components.length,
          netsCount: Number(body.netsCount) || netsSet.size,
          sideViews: JSON.stringify(sides.size > 0 ? Array.from(sides) : ['top', 'bottom']),
          publish: Boolean(body.publish),
        },
        { id: req.dbUser!.id, email: req.dbUser!.email }
      );
      res.json(updated);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر حفظ بيانات المخطط';
      res.status(400).json({ error: message });
    }
  });

  app.delete('/api/admin/boardviews/boards/:id', requireAuth, requirePermissionAny('boardviews.manage'), async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'معرف المخطط غير صالح' });
      }
      await adminDeleteBvBoard(id, { id: req.dbUser!.id, email: req.dbUser!.email });
      res.json({ ok: true });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر حذف المخطط';
      res.status(400).json({ error: message });
    }
  });

  app.get('/api/boardviews/favorites', requireAuth, async (req: AuthRequest, res) => {
    try {
      const data = await listUserFavorites(req.dbUser!.id);
      res.json(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل المفضلة';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/boardviews/favorites', requireAuth, async (req: AuthRequest, res) => {
    try {
      const modelId = Number(req.body?.modelId);
      const boardId =
        req.body?.boardId !== undefined && req.body?.boardId !== null
          ? Number(req.body.boardId)
          : null;
      if (!Number.isInteger(modelId) || modelId <= 0) {
        return res.status(400).json({ error: 'معرف الموديل غير صالح' });
      }
      const result = await toggleUserFavorite(req.dbUser!.id, modelId, boardId);
      res.json(result);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحديث المفضلة';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/boardviews/recent', requireAuth, async (req: AuthRequest, res) => {
    try {
      const data = await listUserRecentViews(req.dbUser!.id);
      res.json(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل المشاهدات الأخيرة';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/boardviews/recent', requireAuth, async (req: AuthRequest, res) => {
    try {
      const modelId = Number(req.body?.modelId);
      const boardId =
        req.body?.boardId !== undefined && req.body?.boardId !== null
          ? Number(req.body.boardId)
          : null;
      if (!Number.isInteger(modelId) || modelId <= 0) {
        return res.status(400).json({ error: 'معرف الموديل غير صالح' });
      }
      const created = await recordUserRecentView(req.dbUser!.id, modelId, boardId);
      res.status(201).json(created);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر تسجيل المشاهدة';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/boardviews/assets/brand/:file', (req, res) => {
    const svg = renderBrandSvg(String(req.params.file || ''));
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.send(svg);
  });

  app.get('/api/boardviews/assets/model/:brand/:file', (req, res) => {
    const svg = renderModelSvg(
      String(req.params.brand || ''),
      String(req.params.file || '')
    );
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.send(svg);
  });

  app.get('/api/boardviews/data/:brand/:model/:boardFile', (req, res) => {
    res.json({
      brand: req.params.brand,
      model: req.params.model,
      board: String(req.params.boardFile).replace(/\.json$/i, ''),
      layers: ['top', 'bottom', 'rails'],
      railsCount: 42,
      testPointsCount: 18,
      readyForViewer: true,
    });
  });

  // Dynamic SEO Sitemap & Robots.txt
  app.get('/robots.txt', (req, res) => {
    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
    const host = req.get('host') || 'localhost:3000';
    const origin = `${protocol}://${host}`;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        `Sitemap: ${origin}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    try {
      const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
      const host = req.get('host') || 'localhost:3000';
      const origin = `${protocol}://${host}`;
      const entries = await getDynamicSitemapEntries();
      const today = new Date().toISOString().slice(0, 10);

      const urls: Array<{ loc: string; priority: string; changefreq: string; lastmod?: string }> = [
        { loc: `${origin}/`, priority: '1.0', changefreq: 'daily', lastmod: today },
        { loc: `${origin}/courses`, priority: '0.9', changefreq: 'weekly', lastmod: today },
        { loc: `${origin}/services`, priority: '0.9', changefreq: 'weekly', lastmod: today },
        { loc: `${origin}/vulnerabilities`, priority: '0.85', changefreq: 'weekly', lastmod: today },
        { loc: `${origin}/maintenance`, priority: '0.85', changefreq: 'weekly', lastmod: today },
        { loc: `${origin}/site-videos`, priority: '0.85', changefreq: 'weekly', lastmod: today },
        { loc: `${origin}/isp`, priority: '0.85', changefreq: 'weekly', lastmod: today },
        { loc: `${origin}/servers`, priority: '0.8', changefreq: 'weekly', lastmod: today },
        { loc: `${origin}/boardviews`, priority: '0.95', changefreq: 'daily', lastmod: today },
        { loc: `${origin}/about`, priority: '0.6', changefreq: 'monthly' },
        { loc: `${origin}/contact`, priority: '0.6', changefreq: 'monthly' },
      ];

      for (const slug of entries.courseSlugs) {
        urls.push({ loc: `${origin}/courses/${slug}`, priority: '0.85', changefreq: 'weekly' });
      }
      for (const slug of entries.serviceSlugs) {
        urls.push({ loc: `${origin}/services/${slug}`, priority: '0.8', changefreq: 'weekly' });
      }
      for (const brandSlug of entries.brandSlugs) {
        urls.push({
          loc: `${origin}/boardviews/${brandSlug}`,
          priority: '0.9',
          changefreq: 'daily',
          lastmod: today,
        });
      }
      for (const m of entries.models) {
        urls.push({
          loc: `${origin}/boardviews/${m.brandSlug}/${m.modelSlug}`,
          priority: '0.8',
          changefreq: 'weekly',
          lastmod: m.lastmod,
        });
      }

      const escapeXml = (str: string) =>
        str
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&apos;');

      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
        .map(
          (u) =>
            `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n${
              u.lastmod ? `    <lastmod>${u.lastmod}</lastmod>\n` : ''
            }    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
        )
        .join('\n')}\n</urlset>`;

      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.send(xml);
    } catch (error) {
      console.error('Failed to render sitemap:', error);
      res.status(500).type('text/plain').send('Failed to generate sitemap');
    }
  });

  // Vite / Static Frontend Serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
