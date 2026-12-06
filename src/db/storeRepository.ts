import { and, asc, desc, eq, gte, ilike, lte, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  orders,
  serviceCategories,
  storeServices,
  transactions,
  users,
  wallets,
} from './schema.ts';
import { ensureStoreSeeded } from './storeSeed.ts';

export async function listServiceCategories() {
  try {
    await ensureStoreSeeded();
    const cats = await db
      .select()
      .from(serviceCategories)
      .orderBy(asc(serviceCategories.sortOrder), asc(serviceCategories.id));

    const allServices = await db
      .select({ id: storeServices.id, categoryId: storeServices.categoryId })
      .from(storeServices);

    return cats.map((c) => ({
      ...c,
      servicesCount: allServices.filter((s) => s.categoryId === c.id).length,
    }));
  } catch (error) {
    console.error('Database listServiceCategories failed:', error);
    throw new Error('تعذر تحميل أقسام المتجر.', { cause: error });
  }
}

export async function listStoreServices(params?: {
  categorySlug?: string;
  brand?: string;
  serviceType?: string;
  minPrice?: number;
  maxPrice?: number;
  delivery?: string;
  sort?: string;
  search?: string;
}) {
  try {
    await ensureStoreSeeded();
    const cats = await db.select().from(serviceCategories);
    const catBySlug = new Map(cats.map((c) => [c.slug, c]));
    const catById = new Map(cats.map((c) => [c.id, c]));

    const conditions = [];
    if (params?.categorySlug && params.categorySlug !== 'all') {
      const cat = catBySlug.get(params.categorySlug);
      if (!cat) return [];
      conditions.push(eq(storeServices.categoryId, cat.id));
    }
    if (params?.brand && params.brand !== 'all') {
      conditions.push(ilike(storeServices.brandName, `%${params.brand}%`));
    }
    if (params?.serviceType && params.serviceType !== 'all') {
      conditions.push(eq(storeServices.serviceType, params.serviceType));
    }
    if (params?.minPrice !== undefined && !Number.isNaN(params.minPrice)) {
      conditions.push(gte(storeServices.priceEgp, params.minPrice));
    }
    if (params?.maxPrice !== undefined && !Number.isNaN(params.maxPrice)) {
      conditions.push(lte(storeServices.priceEgp, params.maxPrice));
    }
    if (params?.delivery === 'instant') {
      conditions.push(lte(storeServices.deliveryMinutes, 15));
    } else if (params?.delivery === 'fast') {
      conditions.push(lte(storeServices.deliveryMinutes, 360));
    }
    if (params?.search && params.search.trim()) {
      const q = `%${params.search.trim()}%`;
      conditions.push(
        or(
          ilike(storeServices.name, q),
          ilike(storeServices.shortDesc, q),
          ilike(storeServices.brandName, q)
        )
      );
    }

    const orderByClause =
      params?.sort === 'cheapest'
        ? [asc(storeServices.priceEgp), asc(storeServices.id)]
        : params?.sort === 'fastest'
          ? [asc(storeServices.deliveryMinutes), asc(storeServices.id)]
          : [desc(storeServices.isPopular), asc(storeServices.id)];

    const rows = await db
      .select()
      .from(storeServices)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(...orderByClause);

    return rows.map((row) => {
      const cat = catById.get(row.categoryId);
      return {
        ...row,
        categorySlug: cat?.slug ?? '',
        categoryName: cat?.name ?? '',
      };
    });
  } catch (error) {
    console.error('Database listStoreServices failed:', error);
    throw new Error('تعذر تحميل خدمات المتجر.', { cause: error });
  }
}

export async function getStoreServiceById(id: number) {
  try {
    await ensureStoreSeeded();
    const rows = await db
      .select()
      .from(storeServices)
      .where(eq(storeServices.id, id))
      .limit(1);
    if (!rows[0]) return null;
    const catRows = await db
      .select()
      .from(serviceCategories)
      .where(eq(serviceCategories.id, rows[0].categoryId))
      .limit(1);
    return {
      ...rows[0],
      categorySlug: catRows[0]?.slug ?? '',
      categoryName: catRows[0]?.name ?? '',
    };
  } catch (error) {
    console.error('Database getStoreServiceById failed:', error);
    throw new Error('تعذر تحميل تفاصيل الخدمة.', { cause: error });
  }
}

export async function getOrCreateWallet(userId: number) {
  try {
    const existing = await db
      .select()
      .from(wallets)
      .where(eq(wallets.userId, userId))
      .limit(1);
    if (existing[0]) return existing[0];

    const inserted = await db
      .insert(wallets)
      .values({ userId, balanceEgp: 0 })
      .onConflictDoNothing({ target: wallets.userId })
      .returning();
    if (inserted[0]) return inserted[0];

    const fallback = await db
      .select()
      .from(wallets)
      .where(eq(wallets.userId, userId))
      .limit(1);
    return fallback[0];
  } catch (error) {
    console.error('Database getOrCreateWallet failed:', error);
    throw new Error('تعذر الوصول إلى المحفظة.', { cause: error });
  }
}

export async function getWalletWithTransactions(userId: number) {
  try {
    const wallet = await getOrCreateWallet(userId);
    const txs = await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, userId))
      .orderBy(desc(transactions.createdAt));
    return { wallet, transactions: txs };
  } catch (error) {
    console.error('Database getWalletWithTransactions failed:', error);
    throw new Error('تعذر تحميل سجل المحفظة.', { cause: error });
  }
}

export async function topUpWallet(
  userId: number,
  amountEgp: number,
  paymentMethod: string
) {
  try {
    if (!Number.isInteger(amountEgp) || amountEgp < 50 || amountEgp > 50000) {
      throw new Error('مبلغ الشحن يجب أن يكون بين 50 و 50,000 ج.م');
    }
    const wallet = await getOrCreateWallet(userId);
    const nextBalance = wallet.balanceEgp + amountEgp;

    const [updatedWallet] = await db
      .update(wallets)
      .set({ balanceEgp: nextBalance, updatedAt: new Date() })
      .where(eq(wallets.id, wallet.id))
      .returning();

    const [tx] = await db
      .insert(transactions)
      .values({
        walletId: wallet.id,
        userId,
        type: 'topup',
        amountEgp,
        paymentMethod,
        description: `شحن رصيد المحفظة عبر ${paymentMethod}`,
        status: 'completed',
      })
      .returning();

    return { wallet: updatedWallet, transaction: tx };
  } catch (error) {
    console.error('Database topUpWallet failed:', error);
    if (error instanceof Error && error.message.includes('مبلغ الشحن')) {
      throw error;
    }
    throw new Error('تعذر شحن المحفظة حالياً.', { cause: error });
  }
}

export async function createStoreOrder(
  userId: number,
  input: {
    serviceId: number;
    inputValues: Record<string, string>;
    paymentMethod: string;
    currency: 'EGP' | 'USD';
    ownershipConfirmed: boolean;
    selectedPackageLabel?: string;
  }
) {
  try {
    if (!input.ownershipConfirmed) {
      throw new Error('يجب الموافقة على إقرار ملكية الجهاز أو التفويض.');
    }

    const service = await getStoreServiceById(input.serviceId);
    if (!service) {
      throw new Error('الخدمة المطلوبة غير موجودة.');
    }
    if (service.status !== 'available') {
      throw new Error('هذه الخدمة غير متاحة للطلب حالياً.');
    }

    let finalPriceEgp = service.priceEgp;
    let finalPriceUsd = service.priceUsd;

    if (input.selectedPackageLabel) {
      try {
        const meta = JSON.parse(service.metadataJson || '{}') as {
          packages?: Array<{ label: string; priceEgp: number; priceUsd: string }>;
        };
        const matchedPkg = meta.packages?.find(
          (p) => p.label === input.selectedPackageLabel
        );
        if (matchedPkg) {
          finalPriceEgp = matchedPkg.priceEgp;
          finalPriceUsd = matchedPkg.priceUsd;
        }
      } catch {
        // use base price
      }
    }

    if (input.paymentMethod === 'wallet') {
      const wallet = await getOrCreateWallet(userId);
      if (wallet.balanceEgp < finalPriceEgp) {
        throw new Error(
          `رصيد المحفظة غير كافٍ (${wallet.balanceEgp} ج.م). يرجى شحن المحفظة أو اختيار وسيلة دفع أخرى.`
        );
      }
      await db
        .update(wallets)
        .set({
          balanceEgp: wallet.balanceEgp - finalPriceEgp,
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, wallet.id));

      await db.insert(transactions).values({
        walletId: wallet.id,
        userId,
        type: 'order_payment',
        amountEgp: -finalPriceEgp,
        paymentMethod: 'wallet',
        description: `دفع طلب خدمة: ${service.name}`,
        status: 'completed',
      });
    }

    const orderCode = `MTA-${new Date().getFullYear()}-${Math.floor(
      100000 + Math.random() * 900000
    )}`;

    const [created] = await db
      .insert(orders)
      .values({
        orderCode,
        userId,
        serviceId: service.id,
        serviceName: input.selectedPackageLabel
          ? `${service.name} (${input.selectedPackageLabel})`
          : service.name,
        categorySlug: service.categorySlug,
        inputValuesJson: JSON.stringify(input.inputValues || {}),
        paymentMethod: input.paymentMethod,
        currency: input.currency,
        amountEgp: finalPriceEgp,
        amountUsd: finalPriceUsd,
        status: 'pending_review',
        ownershipConfirmed: true,
      })
      .returning();

    return created;
  } catch (error) {
    console.error('Database createStoreOrder failed:', error);
    if (
      error instanceof Error &&
      (error.message.includes('الموافقة') ||
        error.message.includes('غير موجودة') ||
        error.message.includes('غير متاحة') ||
        error.message.includes('رصيد المحفظة'))
    ) {
      throw error;
    }
    throw new Error('تعذر إتمام الطلب حالياً.', { cause: error });
  }
}

export async function listUserOrders(userId: number) {
  try {
    return await db
      .select()
      .from(orders)
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.createdAt));
  } catch (error) {
    console.error('Database listUserOrders failed:', error);
    throw new Error('تعذر تحميل طلباتك.', { cause: error });
  }
}

// Admin Store CRUD
export async function adminCreateCategory(data: {
  slug: string;
  name: string;
  description: string;
  iconName: string;
  accentColor: string;
  sortOrder?: number;
}) {
  try {
    const [created] = await db
      .insert(serviceCategories)
      .values({
        slug: data.slug,
        name: data.name,
        description: data.description,
        iconName: data.iconName || 'ShieldOff',
        accentColor: data.accentColor || '#2F6BFF',
        sortOrder: data.sortOrder ?? 10,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Database adminCreateCategory failed:', error);
    throw new Error('تعذر إضافة قسم الخدمة.', { cause: error });
  }
}

export async function adminUpdateCategory(
  id: number,
  data: Partial<{
    name: string;
    description: string;
    iconName: string;
    accentColor: string;
    sortOrder: number;
    isActive: boolean;
  }>
) {
  try {
    const [updated] = await db
      .update(serviceCategories)
      .set(data)
      .where(eq(serviceCategories.id, id))
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('Database adminUpdateCategory failed:', error);
    throw new Error('تعذر تحديث قسم الخدمة.', { cause: error });
  }
}

export async function adminDeleteCategory(id: number) {
  try {
    await db.delete(serviceCategories).where(eq(serviceCategories.id, id));
  } catch (error) {
    console.error('Database adminDeleteCategory failed:', error);
    throw new Error('تعذر حذف القسم.', { cause: error });
  }
}

export async function adminCreateStoreService(data: {
  categoryId: number;
  brandName: string;
  name: string;
  shortDesc: string;
  fullDesc: string;
  serviceType: string;
  priceEgp: number;
  priceUsd: string;
  deliveryTime: string;
  deliveryMinutes?: number;
  status?: string;
  isPopular?: boolean;
  requirementsJson?: string;
  notes?: string;
  metadataJson?: string;
}) {
  try {
    const [created] = await db
      .insert(storeServices)
      .values({
        categoryId: data.categoryId,
        brandName: data.brandName || 'عام',
        name: data.name,
        shortDesc: data.shortDesc,
        fullDesc: data.fullDesc || data.shortDesc,
        serviceType: data.serviceType || 'خدمة رقمية',
        priceEgp: data.priceEgp,
        priceUsd: data.priceUsd || String((data.priceEgp / 50).toFixed(2)),
        deliveryTime: data.deliveryTime || 'فوري',
        deliveryMinutes: data.deliveryMinutes ?? 15,
        status: data.status || 'available',
        isPopular: Boolean(data.isPopular),
        requirementsJson: data.requirementsJson || '["imei"]',
        notes: data.notes || '',
        metadataJson: data.metadataJson || '{}',
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Database adminCreateStoreService failed:', error);
    throw new Error('تعذر إضافة الخدمة.', { cause: error });
  }
}

export async function adminUpdateStoreService(
  id: number,
  data: Partial<{
    categoryId: number;
    brandName: string;
    name: string;
    shortDesc: string;
    fullDesc: string;
    serviceType: string;
    priceEgp: number;
    priceUsd: string;
    deliveryTime: string;
    deliveryMinutes: number;
    status: string;
    isPopular: boolean;
    notes: string;
  }>
) {
  try {
    const [updated] = await db
      .update(storeServices)
      .set(data)
      .where(eq(storeServices.id, id))
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('Database adminUpdateStoreService failed:', error);
    throw new Error('تعذر تحديث الخدمة.', { cause: error });
  }
}

export async function adminDeleteStoreService(id: number) {
  try {
    await db.delete(storeServices).where(eq(storeServices.id, id));
  } catch (error) {
    console.error('Database adminDeleteStoreService failed:', error);
    throw new Error('تعذر حذف الخدمة.', { cause: error });
  }
}

export async function bulkUpdateStorePrices(input: {
  categoryId?: number;
  mode: 'percent' | 'fixed';
  amount: number;
}) {
  try {
    const targetRows = await db
      .select()
      .from(storeServices)
      .where(
        input.categoryId ? eq(storeServices.categoryId, input.categoryId) : undefined
      );

    let updatedCount = 0;
    for (const row of targetRows) {
      const nextEgp =
        input.mode === 'percent'
          ? Math.max(10, Math.round(row.priceEgp * (1 + input.amount / 100)))
          : Math.max(10, Math.round(row.priceEgp + input.amount));
      const nextUsd = (nextEgp / 50).toFixed(2);
      await db
        .update(storeServices)
        .set({ priceEgp: nextEgp, priceUsd: nextUsd })
        .where(eq(storeServices.id, row.id));
      updatedCount += 1;
    }
    return { updatedCount };
  } catch (error) {
    console.error('Database bulkUpdateStorePrices failed:', error);
    throw new Error('تعذر تحديث الأسعار بشكل جماعي.', { cause: error });
  }
}

export async function importStoreServicesCsv(
  rows: Array<{
    categorySlug: string;
    brandName: string;
    name: string;
    shortDesc: string;
    serviceType: string;
    priceEgp: number;
    deliveryTime: string;
    status?: string;
  }>
) {
  try {
    await ensureStoreSeeded();
    const cats = await db.select().from(serviceCategories);
    const catMap = new Map(cats.map((c) => [c.slug, c.id]));

    let importedCount = 0;
    for (const row of rows) {
      const categoryId = catMap.get(row.categorySlug) || cats[0]?.id;
      if (!categoryId || !row.name) continue;
      const priceEgp = Math.max(10, Number(row.priceEgp) || 100);
      await db.insert(storeServices).values({
        categoryId,
        brandName: row.brandName || 'عام',
        name: row.name,
        shortDesc: row.shortDesc || row.name,
        fullDesc: row.shortDesc || row.name,
        serviceType: row.serviceType || 'خدمة رقمية',
        priceEgp,
        priceUsd: (priceEgp / 50).toFixed(2),
        deliveryTime: row.deliveryTime || '1-24 ساعة',
        deliveryMinutes: 60,
        status: row.status || 'available',
        requirementsJson: JSON.stringify(['imei']),
      });
      importedCount += 1;
    }
    return { importedCount };
  } catch (error) {
    console.error('Database importStoreServicesCsv failed:', error);
    throw new Error('تعذر استيراد ملف CSV.', { cause: error });
  }
}

export async function adminListAllOrders() {
  try {
    const allOrders = await db
      .select()
      .from(orders)
      .orderBy(desc(orders.createdAt));
    const allUsers = await db.select().from(users);
    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    return allOrders.map((o) => {
      const u = userMap.get(o.userId);
      return {
        ...o,
        userEmail: u?.email ?? '',
        userName: u?.displayName ?? '',
        userPhone: u?.phone ?? '',
      };
    });
  } catch (error) {
    console.error('Database adminListAllOrders failed:', error);
    throw new Error('تعذر تحميل الطلبات.', { cause: error });
  }
}

export async function adminUpdateOrderStatus(
  orderId: number,
  input: {
    status: string;
    adminNotes?: string;
    resultOutput?: string;
    refundWallet?: boolean;
  }
) {
  try {
    const existingRows = await db
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) return null;

    const [updated] = await db
      .update(orders)
      .set({
        status: input.status,
        ...(input.adminNotes !== undefined ? { adminNotes: input.adminNotes } : {}),
        ...(input.resultOutput !== undefined
          ? { resultOutput: input.resultOutput }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(orders.id, orderId))
      .returning();

    if (
      input.status === 'rejected' &&
      input.refundWallet &&
      existing.status !== 'rejected' &&
      existing.paymentMethod === 'wallet'
    ) {
      const wallet = await getOrCreateWallet(existing.userId);
      await db
        .update(wallets)
        .set({
          balanceEgp: wallet.balanceEgp + existing.amountEgp,
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, wallet.id));
      await db.insert(transactions).values({
        walletId: wallet.id,
        userId: existing.userId,
        type: 'refund',
        amountEgp: existing.amountEgp,
        paymentMethod: 'wallet',
        description: `استرداد قيمة الطلب المرفوض ${existing.orderCode}`,
        status: 'completed',
      });
    }

    return updated;
  } catch (error) {
    console.error('Database adminUpdateOrderStatus failed:', error);
    throw new Error('تعذر تحديث حالة الطلب.', { cause: error });
  }
}
