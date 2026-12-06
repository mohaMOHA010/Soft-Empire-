import { count } from 'drizzle-orm';
import { db } from './index.ts';
import { brands, serviceCategories, storeServices } from './schema.ts';
import {
  buildStoreServiceSeeds,
  STORE_CATEGORY_SEEDS,
} from '../data/storeCatalogData.ts';

let storeSeedPromise: Promise<void> | null = null;

export async function ensureStoreSeeded(): Promise<void> {
  if (!storeSeedPromise) {
    storeSeedPromise = runStoreSeedIfEmpty().catch((err) => {
      storeSeedPromise = null;
      throw err;
    });
  }
  return storeSeedPromise;
}

async function runStoreSeedIfEmpty(): Promise<void> {
  const [{ value: catCount }] = await db
    .select({ value: count() })
    .from(serviceCategories);

  if (Number(catCount) > 0) return;

  const insertedCats = await db
    .insert(serviceCategories)
    .values(STORE_CATEGORY_SEEDS)
    .returning();

  const catMap = new Map(insertedCats.map((c) => [c.slug, c.id]));
  const allBrands = await db.select().from(brands);
  const brandByName = new Map(allBrands.map((b) => [b.name.toLowerCase(), b.id]));

  const servicesToInsert = buildStoreServiceSeeds(catMap, brandByName);
  await db.insert(storeServices).values(servicesToInsert);
}
