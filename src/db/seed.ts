import { count } from 'drizzle-orm';
import { db } from './index.ts';
import { brands, courses, lessons, serverServices } from './schema.ts';
import {
  BRAND_SEEDS,
  buildLessonSeeds,
  buildServerServiceSeeds,
  COURSE_SEEDS,
} from '../data/catalogData.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedIfEmpty().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeedIfEmpty(): Promise<void> {
  const [{ value: courseCount }] = await db.select({ value: count() }).from(courses);
  const [{ value: brandCount }] = await db.select({ value: count() }).from(brands);

  if (Number(courseCount) === 0) {
    const insertedCourses = await db
      .insert(courses)
      .values(COURSE_SEEDS)
      .returning();

    const courseBySlug = new Map(insertedCourses.map((c) => [c.slug, c.id]));
    const lessonRows = buildLessonSeeds(courseBySlug);
    await db.insert(lessons).values(lessonRows);
  }

  if (Number(brandCount) === 0) {
    const insertedBrands = await db.insert(brands).values(BRAND_SEEDS).returning();
    const brandMap = new Map(insertedBrands.map((b) => [b.slug, b.id]));
    const services = buildServerServiceSeeds(brandMap);
    await db.insert(serverServices).values(services);
  }
}
