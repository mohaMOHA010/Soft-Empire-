import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { boards, brands, models } from './schema.ts';
import { ensureSeeded } from './seed.ts';
import {
  BRAND_META_SEEDS,
  MODELS_BY_BRAND,
} from '../data/boardviewsCatalogData.ts';

let boardviewsSeedPromise: Promise<void> | null = null;

export async function ensureBoardviewsSeeded(): Promise<void> {
  if (!boardviewsSeedPromise) {
    boardviewsSeedPromise = runBoardviewsSeed().catch((err) => {
      boardviewsSeedPromise = null;
      throw err;
    });
  }
  return boardviewsSeedPromise;
}

async function runBoardviewsSeed(): Promise<void> {
  await ensureSeeded();

  const existingBrands = await db.select().from(brands);
  const existingBrandBySlug = new Map(existingBrands.map((b) => [b.slug, b]));

  for (const seedBrand of BRAND_META_SEEDS) {
    const existing = existingBrandBySlug.get(seedBrand.slug);
    if (!existing) {
      const [inserted] = await db
        .insert(brands)
        .values({
          slug: seedBrand.slug,
          name: seedBrand.name,
          nameAr: seedBrand.nameAr,
          nameEn: seedBrand.nameEn,
          logoUrl: seedBrand.logoUrl,
          tagline: seedBrand.tagline,
          accentColor: seedBrand.accentColor,
          sortOrder: seedBrand.sortOrder,
        })
        .returning();
      existingBrandBySlug.set(seedBrand.slug, inserted);
    } else if (!existing.nameEn || !existing.logoUrl) {
      const [updated] = await db
        .update(brands)
        .set({
          nameEn: existing.nameEn || seedBrand.nameEn,
          logoUrl: existing.logoUrl || seedBrand.logoUrl,
        })
        .where(eq(brands.id, existing.id))
        .returning();
      existingBrandBySlug.set(seedBrand.slug, updated);
    }
  }

  const [{ value: modelsCount }] = await db.select({ value: count() }).from(models);
  if (Number(modelsCount) > 0) {
    return;
  }

  for (const [brandSlug, modelSeeds] of Object.entries(MODELS_BY_BRAND)) {
    const brandRecord = existingBrandBySlug.get(brandSlug);
    if (!brandRecord) continue;

    for (const modelSeed of modelSeeds) {
      const [insertedModel] = await db
        .insert(models)
        .values({
          brandId: brandRecord.id,
          name: modelSeed.name,
          slug: modelSeed.slug,
          series: modelSeed.series,
          year: modelSeed.year,
          imageUrl: `/api/boardviews/assets/model/${brandSlug}/${modelSeed.slug}.svg`,
          chipset: modelSeed.chipset,
          boardsCount: modelSeed.boardsCount,
        })
        .onConflictDoNothing({
          target: [models.brandId, models.slug],
        })
        .returning();

      if (!insertedModel) continue;

      const boardRows = [
        {
          modelId: insertedModel.id,
          boardVersion:
            brandSlug === 'apple'
              ? 'Logic Board Upper + Lower (Rev A)'
              : 'Main Board Rev 1.0',
          sideViews: JSON.stringify(['top', 'bottom']),
          status: modelSeed.status ?? 'available',
          accessLevel: modelSeed.accessLevel ?? 'free',
          dataUrl: `/api/boardviews/data/${brandSlug}/${modelSeed.slug}/main-rev1.json`,
        },
      ];

      if (modelSeed.boardsCount >= 2) {
        boardRows.push({
          modelId: insertedModel.id,
          boardVersion:
            brandSlug === 'apple'
              ? 'RF / Interposer Layer (Rev B)'
              : 'Sub / Charging Board Rev 1.0',
          sideViews: JSON.stringify(['top', 'bottom']),
          status: modelSeed.status ?? 'available',
          accessLevel: modelSeed.accessLevel === 'vip' ? 'vip' : 'free',
          dataUrl: `/api/boardviews/data/${brandSlug}/${modelSeed.slug}/sub-rev1.json`,
        });
      }

      await db.insert(boards).values(boardRows);
    }
  }
}
