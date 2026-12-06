import { asc, desc, eq, inArray } from 'drizzle-orm';
import { db } from './index.ts';
import {
  auditLogs,
  boards,
  brands,
  models,
  recentViews,
  users,
} from './schema.ts';
import { ensureBoardviewsSeeded } from './boardviewsSeed.ts';

export interface AuditActor {
  id: number;
  email: string;
}

export async function writeBoardviewsAuditLog(input: {
  actor: AuditActor;
  action: string;
  entityType: 'brand' | 'model' | 'board' | 'csv_import';
  entityId?: string | number;
  entityName: string;
  details?: Record<string, unknown>;
}) {
  try {
    const [row] = await db
      .insert(auditLogs)
      .values({
        adminUserId: input.actor.id,
        adminEmail: input.actor.email,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId !== undefined ? String(input.entityId) : '',
        entityName: input.entityName,
        detailsJson: JSON.stringify(input.details ?? {}),
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Failed to write audit log:', error);
    return null;
  }
}

async function syncModelBoardsCount(modelId: number) {
  const modelBoards = await db
    .select({ id: boards.id })
    .from(boards)
    .where(eq(boards.modelId, modelId));
  await db
    .update(models)
    .set({ boardsCount: modelBoards.length, updatedAt: new Date() })
    .where(eq(models.id, modelId));
}

export async function getBoardviewsAdminOverview() {
  try {
    await ensureBoardviewsSeeded();

    const [
      allBrands,
      allModels,
      allBoards,
      allUsers,
      recentViewRows,
      recentAuditRows,
    ] = await Promise.all([
      db.select().from(brands).orderBy(asc(brands.sortOrder), asc(brands.id)),
      db.select().from(models).orderBy(desc(models.updatedAt), desc(models.id)),
      db
        .select({
          id: boards.id,
          modelId: boards.modelId,
          boardVersion: boards.boardVersion,
          sideViews: boards.sideViews,
          status: boards.status,
          accessLevel: boards.accessLevel,
          dataUrl: boards.dataUrl,
          sourceFormat: boards.sourceFormat,
          componentsCount: boards.componentsCount,
          netsCount: boards.netsCount,
          isPublished: boards.isPublished,
          updatedAt: boards.updatedAt,
        })
        .from(boards)
        .orderBy(desc(boards.updatedAt), desc(boards.id)),
      db
        .select({
          id: users.id,
          email: users.email,
          displayName: users.displayName,
          role: users.role,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(desc(users.createdAt)),
      db
        .select({
          id: recentViews.id,
          modelId: recentViews.modelId,
          viewedAt: recentViews.viewedAt,
        })
        .from(recentViews)
        .orderBy(desc(recentViews.viewedAt)),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(80),
    ]);

    const brandMap = new Map(allBrands.map((b) => [b.id, b]));
    const modelMap = new Map(allModels.map((m) => [m.id, m]));

    // Views per model & per day (last 14 days)
    const viewsByModel = new Map<number, number>();
    const viewsByDate = new Map<string, number>();

    const today = new Date();
    const dayKeys: string[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      dayKeys.push(iso);
      viewsByDate.set(iso, 0);
    }

    for (const rv of recentViewRows) {
      viewsByModel.set(rv.modelId, (viewsByModel.get(rv.modelId) ?? 0) + 1);
      const dKey = new Date(rv.viewedAt).toISOString().slice(0, 10);
      if (viewsByDate.has(dKey)) {
        viewsByDate.set(dKey, (viewsByDate.get(dKey) ?? 0) + 1);
      }
    }

    const viewsPerDay = dayKeys.map((date) => ({
      date,
      label: date.slice(5),
      views: viewsByDate.get(date) ?? 0,
    }));

    const enrichedBrands = allBrands.map((b) => {
      const bModels = allModels.filter((m) => m.brandId === b.id);
      const bModelIds = new Set(bModels.map((m) => m.id));
      const bBoards = allBoards.filter((bd) => bModelIds.has(bd.modelId));
      return {
        ...b,
        modelsCount: bModels.length,
        boardsCount: bBoards.length,
      };
    });

    const enrichedModels = allModels.map((m) => {
      const brand = brandMap.get(m.brandId);
      const mBoards = allBoards.filter((b) => b.modelId === m.id);
      return {
        ...m,
        brandNameEn: brand?.nameEn || brand?.name || '',
        brandNameAr: brand?.nameAr || '',
        brandSlug: brand?.slug || '',
        actualBoardsCount: mBoards.length,
        viewsCount: viewsByModel.get(m.id) ?? 0,
      };
    });

    const enrichedBoards = allBoards.map((b) => {
      const model = modelMap.get(b.modelId);
      const brand = model ? brandMap.get(model.brandId) : undefined;
      return {
        ...b,
        modelName: model?.name ?? 'موديل غير معروف',
        modelSlug: model?.slug ?? '',
        brandId: brand?.id ?? null,
        brandSlug: brand?.slug ?? '',
        brandNameEn: brand?.nameEn || brand?.name || '',
      };
    });

    const mostViewedModels = [...enrichedModels]
      .sort((a, b) => b.viewsCount - a.viewsCount || b.year - a.year)
      .slice(0, 8);

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const newUsersLast30Days = allUsers.filter(
      (u) => new Date(u.createdAt) >= thirtyDaysAgo
    ).length;

    const recentUploads = enrichedBoards.slice(0, 8);

    return {
      dashboard: {
        totals: {
          brandsCount: enrichedBrands.length,
          modelsCount: enrichedModels.length,
          publishedModelsCount: enrichedModels.filter((m) => m.isPublished).length,
          draftModelsCount: enrichedModels.filter((m) => !m.isPublished).length,
          boardsCount: enrichedBoards.length,
          publishedBoardsCount: enrichedBoards.filter(
            (b) => b.isPublished && b.status !== 'draft'
          ).length,
          draftBoardsCount: enrichedBoards.filter(
            (b) => !b.isPublished || b.status === 'draft'
          ).length,
          totalUsers: allUsers.length,
          newUsersLast30Days,
          totalViews: recentViewRows.length,
        },
        mostViewedModels,
        newUsers: allUsers.slice(0, 10),
        viewsPerDay,
        recentUploads,
      },
      brands: enrichedBrands,
      models: enrichedModels,
      boards: enrichedBoards,
      auditLogs: recentAuditRows,
    };
  } catch (error) {
    console.error('Database getBoardviewsAdminOverview failed:', error);
    throw new Error('تعذر تحميل بيانات إدارة المخططات.', { cause: error });
  }
}

// --- Brand CRUD ---
export async function adminCreateBvBrand(
  input: {
    slug: string;
    name: string;
    nameAr: string;
    nameEn?: string;
    logoUrl?: string;
    tagline?: string;
    accentColor?: string;
    sortOrder?: number;
  },
  actor: AuditActor
) {
  const [created] = await db
    .insert(brands)
    .values({
      slug: input.slug,
      name: input.name,
      nameAr: input.nameAr,
      nameEn: input.nameEn || input.name,
      logoUrl: input.logoUrl || `/api/boardviews/assets/brand/${input.slug}.svg`,
      tagline: input.tagline || `${input.name} Boardviews & Schematics`,
      accentColor: input.accentColor || '#2F6BFF',
      sortOrder: input.sortOrder ?? 50,
    })
    .returning();

  await writeBoardviewsAuditLog({
    actor,
    action: 'create_brand',
    entityType: 'brand',
    entityId: created.id,
    entityName: `${created.nameEn || created.name} (${created.nameAr})`,
    details: { slug: created.slug, sortOrder: created.sortOrder },
  });

  return created;
}

export async function adminUpdateBvBrand(
  id: number,
  data: Partial<{
    name: string;
    nameAr: string;
    nameEn: string;
    logoUrl: string;
    tagline: string;
    accentColor: string;
    sortOrder: number;
  }>,
  actor: AuditActor
) {
  const [updated] = await db
    .update(brands)
    .set(data)
    .where(eq(brands.id, id))
    .returning();

  if (!updated) throw new Error('الماركة غير موجودة');

  await writeBoardviewsAuditLog({
    actor,
    action: 'update_brand',
    entityType: 'brand',
    entityId: updated.id,
    entityName: `${updated.nameEn || updated.name} (${updated.nameAr})`,
    details: { updatedFields: Object.keys(data) },
  });

  return updated;
}

export async function adminDeleteBvBrand(id: number, actor: AuditActor) {
  const [existing] = await db
    .select()
    .from(brands)
    .where(eq(brands.id, id))
    .limit(1);
  if (!existing) throw new Error('الماركة غير موجودة');

  await db.delete(brands).where(eq(brands.id, id));
  await writeBoardviewsAuditLog({
    actor,
    action: 'delete_brand',
    entityType: 'brand',
    entityId: id,
    entityName: existing.nameEn || existing.name,
    details: { slug: existing.slug },
  });
}

// --- Model CRUD + Bulk Operations ---
export async function adminCreateBvModel(
  input: {
    brandId: number;
    name: string;
    slug: string;
    series: string;
    year: number;
    imageUrl?: string;
    chipset: string;
    isPublished?: boolean;
  },
  actor: AuditActor
) {
  const [brand] = await db
    .select()
    .from(brands)
    .where(eq(brands.id, input.brandId))
    .limit(1);
  if (!brand) throw new Error('الماركة المحددة غير موجودة');

  const [created] = await db
    .insert(models)
    .values({
      brandId: input.brandId,
      name: input.name,
      slug: input.slug,
      series: input.series,
      year: input.year,
      imageUrl:
        input.imageUrl || `/api/boardviews/assets/model/${brand.slug}/${input.slug}.svg`,
      chipset: input.chipset,
      boardsCount: 0,
      isPublished: input.isPublished !== false,
      updatedAt: new Date(),
    })
    .returning();

  await writeBoardviewsAuditLog({
    actor,
    action: 'create_model',
    entityType: 'model',
    entityId: created.id,
    entityName: `${brand.nameEn || brand.name} ${created.name}`,
    details: { series: created.series, year: created.year, isPublished: created.isPublished },
  });

  return created;
}

export async function adminUpdateBvModel(
  id: number,
  data: Partial<{
    brandId: number;
    name: string;
    slug: string;
    series: string;
    year: number;
    imageUrl: string;
    chipset: string;
    isPublished: boolean;
  }>,
  actor: AuditActor
) {
  const [updated] = await db
    .update(models)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(models.id, id))
    .returning();

  if (!updated) throw new Error('الموديل غير موجود');

  await writeBoardviewsAuditLog({
    actor,
    action: 'update_model',
    entityType: 'model',
    entityId: updated.id,
    entityName: updated.name,
    details: { updatedFields: Object.keys(data), isPublished: updated.isPublished },
  });

  return updated;
}

export async function adminDeleteBvModel(id: number, actor: AuditActor) {
  const [existing] = await db
    .select()
    .from(models)
    .where(eq(models.id, id))
    .limit(1);
  if (!existing) throw new Error('الموديل غير موجود');

  await db.delete(models).where(eq(models.id, id));
  await writeBoardviewsAuditLog({
    actor,
    action: 'delete_model',
    entityType: 'model',
    entityId: id,
    entityName: existing.name,
    details: { slug: existing.slug },
  });
}

export async function adminBulkImportBvModels(
  rows: Array<{
    brandSlug: string;
    name: string;
    slug?: string;
    series: string;
    year: number;
    chipset: string;
    imageUrl?: string;
    isPublished?: boolean;
  }>,
  actor: AuditActor
) {
  await ensureBoardviewsSeeded();
  const allBrands = await db.select().from(brands);
  const brandBySlug = new Map(allBrands.map((b) => [b.slug.toLowerCase(), b]));

  let createdCount = 0;
  let updatedCount = 0;
  const skipped: string[] = [];

  for (const row of rows) {
    const brand = brandBySlug.get((row.brandSlug || '').trim().toLowerCase());
    if (!brand || !row.name?.trim()) {
      skipped.push(row.name || row.brandSlug || 'صف غير مكتمل');
      continue;
    }

    const cleanSlug =
      (row.slug || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '') ||
      row.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

    if (!cleanSlug) {
      skipped.push(row.name);
      continue;
    }

    const existing = await db
      .select()
      .from(models)
      .where(eq(models.slug, cleanSlug))
      .limit(1);

    const existingForBrand = existing.find((m) => m.brandId === brand.id);
    if (existingForBrand) {
      await db
        .update(models)
        .set({
          name: row.name.trim(),
          series: (row.series || 'General').trim(),
          year: Number(row.year) || 2024,
          chipset: (row.chipset || 'Unknown SoC').trim(),
          imageUrl:
            row.imageUrl?.trim() ||
            existingForBrand.imageUrl ||
            `/api/boardviews/assets/model/${brand.slug}/${cleanSlug}.svg`,
          isPublished: row.isPublished !== false,
          updatedAt: new Date(),
        })
        .where(eq(models.id, existingForBrand.id));
      updatedCount++;
    } else {
      await db.insert(models).values({
        brandId: brand.id,
        name: row.name.trim(),
        slug: cleanSlug,
        series: (row.series || 'General').trim(),
        year: Number(row.year) || 2024,
        chipset: (row.chipset || 'Unknown SoC').trim(),
        imageUrl:
          row.imageUrl?.trim() ||
          `/api/boardviews/assets/model/${brand.slug}/${cleanSlug}.svg`,
        boardsCount: 0,
        isPublished: row.isPublished !== false,
        updatedAt: new Date(),
      });
      createdCount++;
    }
  }

  await writeBoardviewsAuditLog({
    actor,
    action: 'bulk_import_models_csv',
    entityType: 'csv_import',
    entityId: `${createdCount + updatedCount}`,
    entityName: `استيراد CSV (${createdCount} جديد، ${updatedCount} محدث)`,
    details: { createdCount, updatedCount, skippedCount: skipped.length },
  });

  return { createdCount, updatedCount, skipped };
}

export async function adminBulkEditBvModels(
  input: {
    modelIds: number[];
    series?: string;
    year?: number;
    chipset?: string;
    isPublished?: boolean;
  },
  actor: AuditActor
) {
  if (!input.modelIds.length) {
    throw new Error('يرجى تحديد موديل واحد على الأقل');
  }
  const updates: Partial<typeof models.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (input.series !== undefined && input.series.trim()) updates.series = input.series.trim();
  if (input.year !== undefined && Number.isInteger(input.year)) updates.year = input.year;
  if (input.chipset !== undefined && input.chipset.trim()) updates.chipset = input.chipset.trim();
  if (input.isPublished !== undefined) updates.isPublished = input.isPublished;

  const updated = await db
    .update(models)
    .set(updates)
    .where(inArray(models.id, input.modelIds))
    .returning({ id: models.id });

  await writeBoardviewsAuditLog({
    actor,
    action: 'bulk_edit_models',
    entityType: 'model',
    entityId: input.modelIds.join(','),
    entityName: `تعديل جماعي (${updated.length} موديل)`,
    details: { count: updated.length, updates: Object.keys(updates) },
  });

  return { updatedCount: updated.length };
}

// --- Board CRUD + Uploader + Draft/Publish ---
export async function adminCreateBvBoard(
  input: {
    modelId: number;
    boardVersion: string;
    sideViews?: string;
    status: string;
    accessLevel: string;
    isPublished?: boolean;
  },
  actor: AuditActor
) {
  const [model] = await db
    .select()
    .from(models)
    .where(eq(models.id, input.modelId))
    .limit(1);
  if (!model) throw new Error('الموديل المحدد غير موجود');

  const [brand] = await db
    .select()
    .from(brands)
    .where(eq(brands.id, model.brandId))
    .limit(1);

  const safeSlug = input.boardVersion
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const [created] = await db
    .insert(boards)
    .values({
      modelId: input.modelId,
      boardVersion: input.boardVersion,
      sideViews: input.sideViews || '["top","bottom"]',
      status: input.status || 'available',
      accessLevel: input.accessLevel || 'free',
      dataUrl: `/api/boardviews/data/${brand?.slug || 'device'}/${model.slug}/${safeSlug || 'main'}.json`,
      isPublished: input.isPublished !== false && input.status !== 'draft',
      updatedAt: new Date(),
    })
    .returning();

  await syncModelBoardsCount(input.modelId);

  await writeBoardviewsAuditLog({
    actor,
    action: 'create_board',
    entityType: 'board',
    entityId: created.id,
    entityName: `${model.name} · ${created.boardVersion}`,
    details: {
      accessLevel: created.accessLevel,
      status: created.status,
      isPublished: created.isPublished,
    },
  });

  return created;
}

export async function adminUpdateBvBoard(
  id: number,
  data: Partial<{
    boardVersion: string;
    sideViews: string;
    status: string;
    accessLevel: string;
    isPublished: boolean;
  }>,
  actor: AuditActor
) {
  const [updated] = await db
    .update(boards)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(boards.id, id))
    .returning();

  if (!updated) throw new Error('المخطط غير موجود');

  await writeBoardviewsAuditLog({
    actor,
    action:
      data.isPublished === true
        ? 'publish_board'
        : data.isPublished === false
        ? 'unpublish_board'
        : 'update_board',
    entityType: 'board',
    entityId: updated.id,
    entityName: updated.boardVersion,
    details: data as Record<string, unknown>,
  });

  return updated;
}

export async function adminUploadBvBoardData(
  input: {
    boardId: number;
    boardJson: string;
    sourceFormat: string;
    componentsCount: number;
    netsCount: number;
    sideViews: string;
    publish: boolean;
  },
  actor: AuditActor
) {
  const [existing] = await db
    .select()
    .from(boards)
    .where(eq(boards.id, input.boardId))
    .limit(1);
  if (!existing) throw new Error('نسخة المخطط غير موجودة');

  const [updated] = await db
    .update(boards)
    .set({
      boardJson: input.boardJson,
      sourceFormat: input.sourceFormat,
      componentsCount: input.componentsCount,
      netsCount: input.netsCount,
      sideViews: input.sideViews,
      status: input.publish ? 'available' : 'draft',
      isPublished: input.publish,
      updatedAt: new Date(),
    })
    .where(eq(boards.id, input.boardId))
    .returning();

  await writeBoardviewsAuditLog({
    actor,
    action: input.publish ? 'upload_and_publish_board' : 'upload_board_draft',
    entityType: 'board',
    entityId: updated.id,
    entityName: updated.boardVersion,
    details: {
      sourceFormat: input.sourceFormat,
      componentsCount: input.componentsCount,
      netsCount: input.netsCount,
      published: input.publish,
    },
  });

  return updated;
}

export async function adminDeleteBvBoard(id: number, actor: AuditActor) {
  const [existing] = await db
    .select()
    .from(boards)
    .where(eq(boards.id, id))
    .limit(1);
  if (!existing) throw new Error('المخطط غير موجود');

  await db.delete(boards).where(eq(boards.id, id));
  await syncModelBoardsCount(existing.modelId);

  await writeBoardviewsAuditLog({
    actor,
    action: 'delete_board',
    entityType: 'board',
    entityId: id,
    entityName: existing.boardVersion,
    details: { modelId: existing.modelId },
  });
}
