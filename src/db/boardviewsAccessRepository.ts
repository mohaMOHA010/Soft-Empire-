import { and, asc, desc, eq, gt, inArray } from 'drizzle-orm';
import { db } from './index.ts';
import {
  boards,
  boardviewCreditPurchases,
  boardviewCredits,
  boardviewDailyViews,
  boardviewModelUnlocks,
  boardviewSubscriptions,
  brands,
  courses,
  modelNotes,
  models,
  serviceCategories,
  transactions,
  wallets,
} from './schema.ts';
import {
  listUserFavorites,
  listUserRecentViews,
} from './boardviewsRepository.ts';

export const FREE_DAILY_VIEW_LIMIT = 5;

export const BOARDVIEW_PLANS = [
  {
    code: 'monthly_pro' as const,
    name: 'باقة المحترفين الشهرية (Pro)',
    subtitle: 'مثالية لفنيي الصيانة اليومية في المراكز',
    priceEgp: 299,
    durationDays: 30,
    durationLabel: 'شهري (30 يوم)',
    bonusCredits: 5,
    accessScope: 'pro' as const,
    features: [
      'فتح غير محدود لجميع مخططات Free و Pro',
      'إزالة الحد اليومي للمشاهدة بالكامل',
      '5 رصيد إضافي لفتح أي موديلات VIP بشكل دائم',
      'حفظ الملاحظات وقياسات الممانعات والأوفلاين كاش',
    ],
  },
  {
    code: 'yearly_vip' as const,
    name: 'باقة الخبراء السنوية (VIP الشامل)',
    subtitle: 'توفير 45% + فتح كامل لمخططات الفلاجشيب والآيفون',
    priceEgp: 1990,
    durationDays: 365,
    durationLabel: 'سنوي (365 يوم)',
    bonusCredits: 25,
    accessScope: 'vip' as const,
    isBestValue: true,
    features: [
      'وصول شامل غير محدود لجميع المخططات (Free + Pro + VIP)',
      'أولوية إضافة أحدث أجهزة الفلاجشيب والآيفون 2025',
      '25 رصيد موديلات هدية + حفظ أوفلاين للمخططات',
      'دعم فني مباشر عبر مجتمع مهندسي Soft Empire',
    ],
  },
];

export const BOARDVIEW_CREDIT_PACKS = [
  {
    code: 'credits_5' as const,
    name: 'باقة 5 رصيد موديلات',
    credits: 5,
    priceEgp: 150,
    perModelEgp: 30,
    description: 'افتح 5 موديلات مدفوعة (Pro أو VIP) مدى الحياة بدون اشتراك شهري.',
  },
  {
    code: 'credits_15' as const,
    name: 'باقة 15 رصيد موديلات',
    credits: 15,
    priceEgp: 390,
    perModelEgp: 26,
    description: 'أفضل قيمة لفتح 15 موديل مدفوع بالكامل والوصول إليها في أي وقت.',
  },
];

export const ALLOWED_PAYMENT_METHODS = [
  'vodafone_cash',
  'instapay',
  'fawry',
  'card',
  'wallet',
] as const;

export type AllowedPaymentMethod = (typeof ALLOWED_PAYMENT_METHODS)[number];

export function isAllowedPaymentMethod(method: string): method is AllowedPaymentMethod {
  return (ALLOWED_PAYMENT_METHODS as readonly string[]).includes(method);
}

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function calcDaysRemaining(expiresAt: Date): number {
  const diff = expiresAt.getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export async function getBoardviewAccessStatus(input: {
  userId?: number | null;
  userRole?: string | null;
  viewerKey: string;
}) {
  try {
    const today = getTodayDateString();
    const isAdmin = input.userRole === 'admin';

    const dailyRows = await db
      .select({ boardId: boardviewDailyViews.boardId })
      .from(boardviewDailyViews)
      .where(
        and(
          eq(boardviewDailyViews.viewerKey, input.viewerKey),
          eq(boardviewDailyViews.viewDate, today)
        )
      );

    const viewedBoardIdsToday = Array.from(new Set(dailyRows.map((r) => r.boardId)));
    const usedToday = viewedBoardIdsToday.length;

    let activeSubscription: {
      id: number;
      planCode: string;
      planName: string;
      priceEgp: number;
      paymentMethod: string;
      paymentReference: string;
      status: string;
      startsAt: string;
      expiresAt: string;
      daysRemaining: number;
    } | null = null;
    let creditsBalance = 0;
    let unlockedModelIds: number[] = [];

    if (input.userId) {
      const now = new Date();
      const [subRows, creditRows, unlockRows] = await Promise.all([
        db
          .select()
          .from(boardviewSubscriptions)
          .where(
            and(
              eq(boardviewSubscriptions.userId, input.userId),
              eq(boardviewSubscriptions.status, 'active'),
              gt(boardviewSubscriptions.expiresAt, now)
            )
          )
          .orderBy(desc(boardviewSubscriptions.expiresAt))
          .limit(1),
        db
          .select()
          .from(boardviewCredits)
          .where(eq(boardviewCredits.userId, input.userId))
          .limit(1),
        db
          .select({ modelId: boardviewModelUnlocks.modelId })
          .from(boardviewModelUnlocks)
          .where(eq(boardviewModelUnlocks.userId, input.userId)),
      ]);

      if (subRows[0]) {
        const sub = subRows[0];
        activeSubscription = {
          id: sub.id,
          planCode: sub.planCode,
          planName: sub.planName,
          priceEgp: sub.priceEgp,
          paymentMethod: sub.paymentMethod,
          paymentReference: sub.paymentReference,
          status: sub.status,
          startsAt: sub.startsAt.toISOString(),
          expiresAt: sub.expiresAt.toISOString(),
          daysRemaining: calcDaysRemaining(sub.expiresAt),
        };
      }
      creditsBalance = creditRows[0]?.creditsBalance ?? 0;
      unlockedModelIds = unlockRows.map((u) => u.modelId);
    }

    const hasUnlimitedDaily = isAdmin || Boolean(activeSubscription);

    return {
      isAuthenticated: Boolean(input.userId),
      isAdmin,
      dailyLimit: FREE_DAILY_VIEW_LIMIT,
      usedToday,
      remainingToday: hasUnlimitedDaily
        ? FREE_DAILY_VIEW_LIMIT
        : Math.max(0, FREE_DAILY_VIEW_LIMIT - usedToday),
      hasUnlimitedDaily,
      activeSubscription,
      creditsBalance,
      unlockedModelIds,
      viewedBoardIdsToday,
    };
  } catch (error) {
    console.error('Database getBoardviewAccessStatus failed:', error);
    throw new Error('تعذر التحقق من صلاحية الوصول للمخططات.', { cause: error });
  }
}

export async function authorizeAndRecordBoardView(input: {
  boardId: number;
  modelId: number;
  accessLevel: string;
  userId?: number | null;
  userRole?: string | null;
  viewerKey: string;
  recordUsage?: boolean;
}) {
  const status = await getBoardviewAccessStatus({
    userId: input.userId,
    userRole: input.userRole,
    viewerKey: input.viewerKey,
  });

  const publicStatus = {
    isAuthenticated: status.isAuthenticated,
    isAdmin: status.isAdmin,
    dailyLimit: status.dailyLimit,
    usedToday: status.usedToday,
    remainingToday: status.remainingToday,
    hasUnlimitedDaily: status.hasUnlimitedDaily,
    activeSubscription: status.activeSubscription,
    creditsBalance: status.creditsBalance,
    unlockedModelIds: status.unlockedModelIds,
  };

  if (status.isAdmin) {
    return { allowed: true as const, reason: 'admin', accessStatus: publicStatus };
  }

  const level = (input.accessLevel || 'free').toLowerCase();
  const subCode = status.activeSubscription?.planCode;
  const hasModelUnlock = status.unlockedModelIds.includes(input.modelId);

  const subCoversLevel =
    subCode === 'yearly_vip' ||
    (subCode === 'monthly_pro' && (level === 'free' || level === 'pro'));

  if (subCoversLevel || hasModelUnlock) {
    return {
      allowed: true as const,
      reason: subCoversLevel ? 'subscription' : 'model_unlocked',
      accessStatus: publicStatus,
    };
  }

  if (level === 'free') {
    const alreadyViewedToday = status.viewedBoardIdsToday.includes(input.boardId);
    if (!alreadyViewedToday && status.usedToday >= FREE_DAILY_VIEW_LIMIT) {
      return {
        allowed: false as const,
        code: 'DAILY_LIMIT_REACHED' as const,
        requiredLevel: 'pro',
        reason: `وصلت إلى الحد اليومي المجاني (${FREE_DAILY_VIEW_LIMIT} مخططات يومياً). اشترك في باقة Pro أو VIP للمشاهدة بلا حدود.`,
        accessStatus: publicStatus,
      };
    }

    if (!alreadyViewedToday && input.recordUsage !== false) {
      const today = getTodayDateString();
      await db.insert(boardviewDailyViews).values({
        viewerKey: input.viewerKey,
        viewDate: today,
        boardId: input.boardId,
        modelId: input.modelId,
      });
      publicStatus.usedToday = status.usedToday + 1;
      publicStatus.remainingToday = Math.max(
        0,
        FREE_DAILY_VIEW_LIMIT - publicStatus.usedToday
      );
    }

    return {
      allowed: true as const,
      reason: 'free_within_limit',
      accessStatus: publicStatus,
    };
  }

  return {
    allowed: false as const,
    code: 'PAYWALL_REQUIRED' as const,
    requiredLevel: level,
    reason:
      level === 'vip'
        ? 'هذا المخطط مخصص لمشتركي باقة VIP السنوية، أو يمكنك فتح الموديل بشكل دائم باستخدام 1 رصيد موديلات.'
        : 'هذا المخطط متاح لمشتركي باقة Pro / VIP، أو يمكنك فتح الموديل بشكل دائم باستخدام 1 رصيد موديلات.',
    accessStatus: publicStatus,
  };
}

async function chargeWalletIfNeeded(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  userId: number,
  amountEgp: number,
  description: string
) {
  let [wallet] = await tx
    .select()
    .from(wallets)
    .where(eq(wallets.userId, userId))
    .limit(1);

  if (!wallet) {
    [wallet] = await tx
      .insert(wallets)
      .values({ userId, balanceEgp: 0 })
      .returning();
  }

  if (wallet.balanceEgp < amountEgp) {
    throw new Error('رصيد المحفظة غير كافٍ لإتمام هذه العملية.');
  }

  await tx
    .update(wallets)
    .set({
      balanceEgp: wallet.balanceEgp - amountEgp,
      updatedAt: new Date(),
    })
    .where(eq(wallets.id, wallet.id));

  await tx.insert(transactions).values({
    walletId: wallet.id,
    userId,
    type: 'order_payment',
    amountEgp,
    paymentMethod: 'wallet',
    description,
    status: 'completed',
  });
}

async function addCreditsInternal(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  userId: number,
  creditsToAdd: number
) {
  if (creditsToAdd <= 0) return;
  const [existing] = await tx
    .select()
    .from(boardviewCredits)
    .where(eq(boardviewCredits.userId, userId))
    .limit(1);

  if (!existing) {
    await tx.insert(boardviewCredits).values({
      userId,
      creditsBalance: creditsToAdd,
      updatedAt: new Date(),
    });
  } else {
    await tx
      .update(boardviewCredits)
      .set({
        creditsBalance: existing.creditsBalance + creditsToAdd,
        updatedAt: new Date(),
      })
      .where(eq(boardviewCredits.id, existing.id));
  }
}

export async function subscribeBoardviewPlan(input: {
  userId: number;
  planCode: string;
  paymentMethod: AllowedPaymentMethod;
  paymentReference?: string;
}) {
  const plan = BOARDVIEW_PLANS.find((p) => p.code === input.planCode);
  if (!plan) {
    throw new Error('خطة الاشتراك المختارة غير صالحة.');
  }

  const ref =
    (input.paymentReference || '').trim() ||
    `${input.paymentMethod.toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;

  return db.transaction(async (tx) => {
    if (input.paymentMethod === 'wallet') {
      await chargeWalletIfNeeded(
        tx,
        input.userId,
        plan.priceEgp,
        `اشتراك مخططات: ${plan.name}`
      );
    }

    // Expire any older active subscriptions when upgrading/renewing cleanly
    await tx
      .update(boardviewSubscriptions)
      .set({ status: 'replaced' })
      .where(
        and(
          eq(boardviewSubscriptions.userId, input.userId),
          eq(boardviewSubscriptions.status, 'active')
        )
      );

    const startsAt = new Date();
    const expiresAt = new Date(
      startsAt.getTime() + plan.durationDays * 24 * 60 * 60 * 1000
    );

    const [created] = await tx
      .insert(boardviewSubscriptions)
      .values({
        userId: input.userId,
        planCode: plan.code,
        planName: plan.name,
        priceEgp: plan.priceEgp,
        paymentMethod: input.paymentMethod,
        paymentReference: ref,
        status: 'active',
        startsAt,
        expiresAt,
      })
      .returning();

    if (plan.bonusCredits > 0) {
      await addCreditsInternal(tx, input.userId, plan.bonusCredits);
    }

    return created;
  });
}

export async function purchaseCreditPack(input: {
  userId: number;
  packCode: string;
  paymentMethod: AllowedPaymentMethod;
  paymentReference?: string;
}) {
  const pack = BOARDVIEW_CREDIT_PACKS.find((p) => p.code === input.packCode);
  if (!pack) {
    throw new Error('باقة الرصيد المختارة غير صالحة.');
  }

  const ref =
    (input.paymentReference || '').trim() ||
    `${input.paymentMethod.toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;

  return db.transaction(async (tx) => {
    if (input.paymentMethod === 'wallet') {
      await chargeWalletIfNeeded(
        tx,
        input.userId,
        pack.priceEgp,
        `شراء ${pack.name}`
      );
    }

    const [purchase] = await tx
      .insert(boardviewCreditPurchases)
      .values({
        userId: input.userId,
        packCode: pack.code,
        creditsAdded: pack.credits,
        priceEgp: pack.priceEgp,
        paymentMethod: input.paymentMethod,
        paymentReference: ref,
      })
      .returning();

    await addCreditsInternal(tx, input.userId, pack.credits);

    const [walletRow] = await tx
      .select()
      .from(boardviewCredits)
      .where(eq(boardviewCredits.userId, input.userId))
      .limit(1);

    return {
      purchase,
      creditsBalance: walletRow?.creditsBalance ?? pack.credits,
    };
  });
}

export async function unlockModelWithCredit(input: {
  userId: number;
  modelId: number;
}) {
  const [targetModel] = await db
    .select()
    .from(models)
    .where(eq(models.id, input.modelId))
    .limit(1);

  if (!targetModel) {
    throw new Error('الموديل غير موجود.');
  }

  return db.transaction(async (tx) => {
    const [existingUnlock] = await tx
      .select()
      .from(boardviewModelUnlocks)
      .where(
        and(
          eq(boardviewModelUnlocks.userId, input.userId),
          eq(boardviewModelUnlocks.modelId, input.modelId)
        )
      )
      .limit(1);

    if (existingUnlock) {
      const [walletRow] = await tx
        .select()
        .from(boardviewCredits)
        .where(eq(boardviewCredits.userId, input.userId))
        .limit(1);
      return {
        alreadyUnlocked: true,
        unlock: existingUnlock,
        creditsBalance: walletRow?.creditsBalance ?? 0,
      };
    }

    const [creditRow] = await tx
      .select()
      .from(boardviewCredits)
      .where(eq(boardviewCredits.userId, input.userId))
      .limit(1);

    if (!creditRow || creditRow.creditsBalance < 1) {
      throw new Error('لا يوجد رصيد موديلات كافٍ. يمكنك شحن باقة رصيد موديلات أو الاشتراك الشهري.');
    }

    const nextBalance = creditRow.creditsBalance - 1;
    await tx
      .update(boardviewCredits)
      .set({
        creditsBalance: nextBalance,
        updatedAt: new Date(),
      })
      .where(eq(boardviewCredits.id, creditRow.id));

    const [created] = await tx
      .insert(boardviewModelUnlocks)
      .values({
        userId: input.userId,
        modelId: input.modelId,
        creditsSpent: 1,
      })
      .returning();

    return {
      alreadyUnlocked: false,
      unlock: created,
      creditsBalance: nextBalance,
    };
  });
}

export async function getUserBoardviewsDashboard(input: {
  userId: number;
  userRole: string;
  viewerKey: string;
}) {
  try {
    const [
      accessRaw,
      subHistory,
      creditPurchases,
      unlockRows,
      favoritesList,
      recentViewsList,
      userNoteRows,
    ] = await Promise.all([
      getBoardviewAccessStatus({
        userId: input.userId,
        userRole: input.userRole,
        viewerKey: input.viewerKey,
      }),
      db
        .select()
        .from(boardviewSubscriptions)
        .where(eq(boardviewSubscriptions.userId, input.userId))
        .orderBy(desc(boardviewSubscriptions.createdAt))
        .limit(20),
      db
        .select()
        .from(boardviewCreditPurchases)
        .where(eq(boardviewCreditPurchases.userId, input.userId))
        .orderBy(desc(boardviewCreditPurchases.createdAt))
        .limit(20),
      db
        .select()
        .from(boardviewModelUnlocks)
        .where(eq(boardviewModelUnlocks.userId, input.userId))
        .orderBy(desc(boardviewModelUnlocks.unlockedAt)),
      listUserFavorites(input.userId),
      listUserRecentViews(input.userId, 16),
      db
        .select()
        .from(modelNotes)
        .where(eq(modelNotes.userId, input.userId))
        .orderBy(desc(modelNotes.createdAt))
        .limit(30),
    ]);

    const referencedModelIds = Array.from(
      new Set([
        ...unlockRows.map((u) => u.modelId),
        ...userNoteRows.map((n) => n.modelId),
      ])
    );

    const [modelRows, allBrands] = await Promise.all([
      referencedModelIds.length > 0
        ? db
            .select()
            .from(models)
            .where(inArray(models.id, referencedModelIds))
        : Promise.resolve([]),
      db.select().from(brands),
    ]);

    const modelMap = new Map(modelRows.map((m) => [m.id, m]));
    const brandMap = new Map(allBrands.map((b) => [b.id, b]));

    const unlockedModels = unlockRows
      .map((u) => {
        const model = modelMap.get(u.modelId);
        if (!model) return null;
        const brand = brandMap.get(model.brandId);
        return {
          id: u.id,
          modelId: u.modelId,
          creditsSpent: u.creditsSpent,
          unlockedAt: u.unlockedAt.toISOString(),
          modelName: model.name,
          modelSlug: model.slug,
          year: model.year,
          chipset: model.chipset,
          imageUrl: model.imageUrl,
          brandSlug: brand?.slug ?? '',
          brandNameAr: brand?.nameAr ?? '',
        };
      })
      .filter(Boolean);

    const savedNotes = userNoteRows
      .map((n) => {
        const model = modelMap.get(n.modelId);
        if (!model) return null;
        const brand = brandMap.get(model.brandId);
        return {
          id: n.id,
          modelId: n.modelId,
          pinTag: n.pinTag,
          title: n.title,
          content: n.content,
          createdAt: n.createdAt.toISOString(),
          modelName: model.name,
          modelSlug: model.slug,
          brandSlug: brand?.slug ?? '',
          brandNameAr: brand?.nameAr ?? '',
        };
      })
      .filter(Boolean);

    return {
      accessStatus: {
        isAuthenticated: accessRaw.isAuthenticated,
        isAdmin: accessRaw.isAdmin,
        dailyLimit: accessRaw.dailyLimit,
        usedToday: accessRaw.usedToday,
        remainingToday: accessRaw.remainingToday,
        hasUnlimitedDaily: accessRaw.hasUnlimitedDaily,
        activeSubscription: accessRaw.activeSubscription,
        creditsBalance: accessRaw.creditsBalance,
        unlockedModelIds: accessRaw.unlockedModelIds,
      },
      subscriptionHistory: subHistory.map((s) => ({
        id: s.id,
        planCode: s.planCode,
        planName: s.planName,
        priceEgp: s.priceEgp,
        paymentMethod: s.paymentMethod,
        paymentReference: s.paymentReference,
        status: s.status,
        startsAt: s.startsAt.toISOString(),
        expiresAt: s.expiresAt.toISOString(),
        daysRemaining: calcDaysRemaining(s.expiresAt),
      })),
      creditPurchases: creditPurchases.map((cp) => ({
        id: cp.id,
        packCode: cp.packCode,
        creditsAdded: cp.creditsAdded,
        priceEgp: cp.priceEgp,
        paymentMethod: cp.paymentMethod,
        paymentReference: cp.paymentReference,
        createdAt: cp.createdAt.toISOString(),
      })),
      unlockedModels,
      favorites: favoritesList,
      recentViews: recentViewsList,
      savedNotes,
    };
  } catch (error) {
    console.error('Database getUserBoardviewsDashboard failed:', error);
    throw new Error('تعذر تحميل بيانات اشتراكات المخططات.', { cause: error });
  }
}

export async function getDynamicSitemapEntries() {
  try {
    const [courseRows, categoryRows, brandRows, modelRows] = await Promise.all([
      db.select({ slug: courses.slug }).from(courses).orderBy(asc(courses.id)),
      db
        .select({ slug: serviceCategories.slug })
        .from(serviceCategories)
        .where(eq(serviceCategories.isActive, true))
        .orderBy(asc(serviceCategories.sortOrder)),
      db.select({ id: brands.id, slug: brands.slug }).from(brands).orderBy(asc(brands.sortOrder)),
      db
        .select({
          brandId: models.brandId,
          slug: models.slug,
          updatedAt: models.updatedAt,
        })
        .from(models)
        .where(eq(models.isPublished, true))
        .orderBy(desc(models.updatedAt)),
    ]);

    const brandSlugById = new Map(brandRows.map((b) => [b.id, b.slug]));

    return {
      courseSlugs: courseRows.map((c) => c.slug),
      serviceSlugs: categoryRows.map((c) => c.slug),
      brandSlugs: brandRows.map((b) => b.slug),
      models: modelRows
        .map((m) => {
          const brandSlug = brandSlugById.get(m.brandId);
          if (!brandSlug) return null;
          return {
            brandSlug,
            modelSlug: m.slug,
            lastmod: m.updatedAt.toISOString().slice(0, 10),
          };
        })
        .filter((x): x is { brandSlug: string; modelSlug: string; lastmod: string } => Boolean(x)),
    };
  } catch (error) {
    console.error('Sitemap query failed:', error);
    return { courseSlugs: [], serviceSlugs: [], brandSlugs: [], models: [] };
  }
}
