import { and, asc, desc, eq, ilike, inArray, ne, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  boards,
  brands,
  favorites,
  modelNotes,
  models,
  recentViews,
} from './schema.ts';
import { ensureBoardviewsSeeded } from './boardviewsSeed.ts';

export async function listBoardviewBrands() {
  try {
    await ensureBoardviewsSeeded();
    const allBrands = await db
      .select()
      .from(brands)
      .orderBy(asc(brands.sortOrder), asc(brands.id));

    const allModels = await db
      .select({
        id: models.id,
        brandId: models.brandId,
        boardsCount: models.boardsCount,
      })
      .from(models)
      .where(eq(models.isPublished, true));

    return allBrands.map((brand) => {
      const brandModels = allModels.filter((m) => m.brandId === brand.id);
      const totalBoards = brandModels.reduce((sum, m) => sum + m.boardsCount, 0);
      return {
        ...brand,
        modelsCount: brandModels.length,
        boardsCount: totalBoards,
      };
    });
  } catch (error) {
    console.error('Database listBoardviewBrands failed:', error);
    throw new Error('تعذر تحميل قائمة ماركات المخططات.', { cause: error });
  }
}

const EGYPT_POPULAR_SLUGS = [
  'samsung',
  'xiaomi',
  'oppo',
  'realme',
  'infinix',
  'tecno',
  'vivo',
];

const FEATURED_REPAIR_SLUGS = [
  'galaxy-a15-4g',
  'redmi-note-13-pro-plus',
  'iphone-15-pro-max',
  'galaxy-s24-ultra',
  'oppo-reno-11-5g',
  'infinix-note-40-pro',
  'realme-12-pro-plus',
  'tecno-camon-30-pro',
];

export async function getBoardviewsOverview() {
  try {
    await ensureBoardviewsSeeded();
    const [allBrands, allModels, allBoards, recentRows] = await Promise.all([
      db.select().from(brands).orderBy(asc(brands.sortOrder), asc(brands.id)),
      db
        .select()
        .from(models)
        .where(eq(models.isPublished, true))
        .orderBy(desc(models.year), desc(models.id)),
      db
        .select({
          id: boards.id,
          modelId: boards.modelId,
          boardVersion: boards.boardVersion,
          sideViews: boards.sideViews,
          status: boards.status,
          accessLevel: boards.accessLevel,
          dataUrl: boards.dataUrl,
        })
        .from(boards)
        .where(and(eq(boards.isPublished, true), ne(boards.status, 'draft')))
        .orderBy(asc(boards.id)),
      db.select({ modelId: recentViews.modelId }).from(recentViews),
    ]);

    const brandById = new Map(allBrands.map((b) => [b.id, b]));
    const primaryBoardByModelId = new Map<number, typeof allBoards[number]>();
    for (const board of allBoards) {
      if (!primaryBoardByModelId.has(board.modelId)) {
        primaryBoardByModelId.set(board.modelId, board);
      }
    }

    const viewCounts = new Map<number, number>();
    for (const rv of recentRows) {
      viewCounts.set(rv.modelId, (viewCounts.get(rv.modelId) ?? 0) + 1);
    }

    const enrichedBrands = allBrands
      .map((brand) => {
        const brandModels = allModels.filter((m) => m.brandId === brand.id);
        const totalBoards = allModels
          .filter((m) => m.brandId === brand.id)
          .reduce((sum, m) => sum + m.boardsCount, 0);
        const isEgyptPopular = EGYPT_POPULAR_SLUGS.includes(brand.slug);
        return {
          ...brand,
          modelsCount: brandModels.length,
          boardsCount: totalBoards,
          isEgyptPopular,
        };
      })
      .sort((a, b) => {
        const aPopIdx = EGYPT_POPULAR_SLUGS.indexOf(a.slug);
        const bPopIdx = EGYPT_POPULAR_SLUGS.indexOf(b.slug);
        if (aPopIdx !== -1 && bPopIdx !== -1) return aPopIdx - bPopIdx;
        if (aPopIdx !== -1) return -1;
        if (bPopIdx !== -1) return 1;
        return a.sortOrder - b.sortOrder;
      });

    const formatModelCard = (m: typeof allModels[number], baseScore = 0) => {
      const brand = brandById.get(m.brandId);
      const primaryBoard = primaryBoardByModelId.get(m.id);
      return {
        ...m,
        brandSlug: brand?.slug ?? '',
        brandNameAr: brand?.nameAr ?? '',
        brandNameEn: brand?.nameEn || brand?.name || '',
        brandAccent: brand?.accentColor ?? '#2F6BFF',
        primaryBoardId: primaryBoard?.id ?? null,
        boardVersion: primaryBoard?.boardVersion ?? 'Main Board Rev 1.0',
        accessLevel: primaryBoard?.accessLevel ?? 'free',
        viewsCount: baseScore + (viewCounts.get(m.id) ?? 0),
      };
    };

    const latestModels = allModels.slice(0, 10).map((m) => formatModelCard(m));

    const mostViewedModels = [...allModels]
      .sort((a, b) => {
        const aViews = viewCounts.get(a.id) ?? 0;
        const bViews = viewCounts.get(b.id) ?? 0;
        const aFeat = FEATURED_REPAIR_SLUGS.indexOf(a.slug);
        const bFeat = FEATURED_REPAIR_SLUGS.indexOf(b.slug);
        const aScore = aViews * 10 + (aFeat !== -1 ? 100 - aFeat * 5 : 0) + a.year;
        const bScore = bViews * 10 + (bFeat !== -1 ? 100 - bFeat * 5 : 0) + b.year;
        return bScore - aScore;
      })
      .slice(0, 8)
      .map((m, idx) => formatModelCard(m, Math.max(120, 480 - idx * 42)));

    return {
      stats: {
        brandsCount: enrichedBrands.length,
        modelsCount: allModels.length,
        boardsCount: allBoards.length,
      },
      brands: enrichedBrands,
      latestModels,
      mostViewedModels,
    };
  } catch (error) {
    console.error('Database getBoardviewsOverview failed:', error);
    throw new Error('تعذر تحميل بيانات صفحة المخططات.', { cause: error });
  }
}

export async function searchBoardviews(query: string) {
  try {
    await ensureBoardviewsSeeded();
    const trimmed = query.trim();
    if (!trimmed) {
      return { brands: [], models: [] };
    }
    const q = `%${trimmed}%`;

    const [matchedBrands, matchedModels, allBrands] = await Promise.all([
      db
        .select()
        .from(brands)
        .where(
          or(
            ilike(brands.name, q),
            ilike(brands.nameAr, q),
            ilike(brands.nameEn, q),
            ilike(brands.slug, q)
          )
        )
        .orderBy(asc(brands.sortOrder))
        .limit(5),
      db
        .select()
        .from(models)
        .where(
          and(
            eq(models.isPublished, true),
            or(
              ilike(models.name, q),
              ilike(models.series, q),
              ilike(models.chipset, q),
              ilike(models.slug, q)
            )
          )
        )
        .orderBy(desc(models.year), asc(models.name))
        .limit(8),
      db.select().from(brands),
    ]);

    const brandMap = new Map(allBrands.map((b) => [b.id, b]));
    const allModels = await db
      .select({ id: models.id, brandId: models.brandId })
      .from(models)
      .where(eq(models.isPublished, true));

    return {
      brands: matchedBrands.map((b) => ({
        ...b,
        modelsCount: allModels.filter((m) => m.brandId === b.id).length,
      })),
      models: matchedModels.map((m) => {
        const brand = brandMap.get(m.brandId);
        return {
          ...m,
          brandSlug: brand?.slug ?? '',
          brandNameAr: brand?.nameAr ?? '',
          brandNameEn: brand?.nameEn || brand?.name || '',
          brandAccent: brand?.accentColor ?? '#2F6BFF',
        };
      }),
    };
  } catch (error) {
    console.error('Database searchBoardviews failed:', error);
    throw new Error('تعذر البحث في المخططات.', { cause: error });
  }
}

const MODEL_NUMBER_MAP: Record<string, string> = {
  'xiaomi-14-ultra': '24030PN60G',
  'xiaomi-13t-pro': '23078PND5G',
  'redmi-note-13-pro-plus': '23090RA98G',
  'redmi-note-13-4g': '23129RAA4G',
  'redmi-note-12-4g': '23021RAAEG',
  'redmi-note-11': '2201117TG',
  'redmi-13c': '23100RN82L',
  'redmi-12': '23053RN02Y',
  'poco-x6-pro-5g': '2311DRK48G',
  'poco-f5': '23049PCD8G',
  'oppo-find-x7-ultra': 'PHY110',
  'oppo-reno-12-pro': 'CPH2629',
  'oppo-reno-11-5g': 'CPH2599',
  'oppo-reno-10-5g': 'CPH2531',
  'oppo-reno-8t-4g': 'CPH2481',
  'oppo-a98-5g': 'CPH2529',
  'oppo-a78-4g': 'CPH2565',
  'oppo-a60': 'CPH2631',
  'oppo-a58-4g': 'CPH2577',
  'oppo-a38': 'CPH2579',
  'realme-gt-6': 'RMX3851',
  'realme-gt-neo-5': 'RMX3706',
  'realme-12-pro-plus': 'RMX3840',
  'realme-11-pro-5g': 'RMX3771',
  'realme-11-4g': 'RMX3636',
  'realme-10-4g': 'RMX3630',
  'realme-c67': 'RMX3890',
  'realme-c55': 'RMX3710',
  'realme-c53': 'RMX3760',
  'realme-narzo-60': 'RMX3750',
  'infinix-gt-20-pro': 'X6871',
  'infinix-zero-30-5g': 'X6731',
  'infinix-note-40-pro': 'X6851',
  'infinix-note-30-pro': 'X678B',
  'infinix-note-30-4g': 'X6833B',
  'infinix-hot-40-pro': 'X6837',
  'infinix-hot-30': 'X6831',
  'infinix-smart-8': 'X6525',
  'infinix-smart-7': 'X6515',
  'tecno-phantom-v-fold': 'AD10',
  'tecno-camon-30-premier': 'CL9',
  'tecno-camon-30-pro': 'CL8',
  'tecno-camon-20-pro': 'CK7N',
  'tecno-pova-6-pro': 'LI9',
  'tecno-pova-5': 'LH7N',
  'tecno-spark-20-pro-plus': 'KJ7',
  'tecno-spark-10-pro': 'KI7',
  'tecno-pop-8': 'BG6',
  'vivo-x100-pro': 'V2324A',
  'vivo-v30-pro': 'V2319',
  'vivo-v30-5g': 'V2318',
  'vivo-v29-5g': 'V2250',
  'vivo-v27-5g': 'V2231',
  'vivo-y36-4g': 'V2247',
  'vivo-y27': 'V2249',
  'vivo-y17s': 'V2310',
  'vivo-t3-5g': 'V2334',
  'huawei-pura-70-ultra': 'HBP-AL00',
  'huawei-pura-70-pro': 'HBP-LX9',
  'huawei-mate-60-pro': 'ALN-AL00',
  'huawei-p60-pro': 'MNA-LX9',
  'huawei-nova-12s': 'FOA-LX9',
  'huawei-nova-11i': 'MAO-LX9',
  'huawei-nova-10-se': 'BNE-LX1',
  'huawei-nova-y91': 'STG-LX1',
  'huawei-nova-y70': 'MGA-LX9',
  'honor-magic-6-pro': 'BVL-N49',
  'honor-magic-v2': 'VER-N49',
  'honor-200-pro': 'ELP-NX9',
  'honor-90-5g': 'REA-NX9',
  'honor-x9b-5g': 'ALI-NX1',
  'honor-x9a': 'RMO-NX1',
  'honor-x8b': 'LLY-LX1',
  'honor-x7b': 'CLK-LX1',
  'honor-x6a': 'WDY-LX1',
  'motorola-edge-50-ultra': 'XT2401-2',
  'motorola-edge-50-pro': 'XT2403-2',
  'motorola-edge-40-neo': 'XT2307-1',
  'motorola-razr-40-ultra': 'XT2321-1',
  'moto-g84-5g': 'XT2347-2',
  'moto-g54-5g': 'XT2343-2',
  'moto-g34-5g': 'XT2363-2',
  'moto-g24-power': 'XT2425-3',
  'moto-e14': 'XT2421-12',
  'nokia-x30-5g': 'TA-1443',
  'nokia-xr21': 'TA-1486',
  'nokia-g60-5g': 'TA-1479',
  'nokia-g42-5g': 'TA-1581',
  'nokia-g22': 'TA-1528',
  'nokia-g21': 'TA-1418',
  'nokia-c32': 'TA-1534',
  'nokia-c22': 'TA-1533',
  'hmd-pulse-pro': 'TA-1595',
};

function extractModelInfo(rawName: string, slug: string) {
  const match = rawName.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (match) {
    return {
      displayName: match[1].trim(),
      modelNumber: match[2].trim(),
    };
  }
  return {
    displayName: rawName.trim(),
    modelNumber: MODEL_NUMBER_MAP[slug] ?? slug.toUpperCase().slice(0, 10),
  };
}

export async function getBrandModels(
  brandSlug: string,
  filters?: {
    search?: string;
    series?: string;
    year?: number;
    chipset?: string;
    sort?: string;
  }
) {
  try {
    await ensureBoardviewsSeeded();
    const [brand] = await db
      .select()
      .from(brands)
      .where(eq(brands.slug, brandSlug))
      .limit(1);

    if (!brand) return null;

    const [allBrandModels, allBoards, recentRows] = await Promise.all([
      db
        .select()
        .from(models)
        .where(and(eq(models.brandId, brand.id), eq(models.isPublished, true)))
        .orderBy(desc(models.year), asc(models.name)),
      db
        .select({
          id: boards.id,
          modelId: boards.modelId,
          boardVersion: boards.boardVersion,
          accessLevel: boards.accessLevel,
        })
        .from(boards)
        .where(and(eq(boards.isPublished, true), ne(boards.status, 'draft')))
        .orderBy(asc(boards.id)),
      db.select({ modelId: recentViews.modelId }).from(recentViews),
    ]);

    const boardByModelId = new Map<number, typeof allBoards[number]>();
    for (const b of allBoards) {
      if (!boardByModelId.has(b.modelId)) {
        boardByModelId.set(b.modelId, b);
      }
    }

    const viewCounts = new Map<number, number>();
    for (const rv of recentRows) {
      viewCounts.set(rv.modelId, (viewCounts.get(rv.modelId) ?? 0) + 1);
    }

    const seriesOptions = Array.from(new Set(allBrandModels.map((m) => m.series)));
    const yearOptions = Array.from(new Set(allBrandModels.map((m) => m.year))).sort(
      (a, b) => b - a
    );
    const chipsetOptions = Array.from(new Set(allBrandModels.map((m) => m.chipset))).sort();

    const conditions = [eq(models.brandId, brand.id), eq(models.isPublished, true)];
    if (filters?.series && filters.series !== 'all') {
      conditions.push(eq(models.series, filters.series));
    }
    if (filters?.year && Number.isInteger(filters.year)) {
      conditions.push(eq(models.year, filters.year));
    }
    if (filters?.chipset && filters.chipset !== 'all') {
      conditions.push(eq(models.chipset, filters.chipset));
    }

    const rawFiltered = await db
      .select()
      .from(models)
      .where(and(...conditions))
      .orderBy(desc(models.year), asc(models.name));

    const searchLower = filters?.search?.trim().toLowerCase() || '';

    const enriched = rawFiltered
      .map((m, idx) => {
        const { displayName, modelNumber } = extractModelInfo(m.name, m.slug);
        const primaryBoard = boardByModelId.get(m.id);
        const featIdx = FEATURED_REPAIR_SLUGS.indexOf(m.slug);
        const baseViews = (featIdx !== -1 ? 420 - featIdx * 35 : 180 - idx * 8) + m.year % 100;
        const viewsCount = Math.max(45, baseViews + (viewCounts.get(m.id) ?? 0));
        return {
          ...m,
          displayName,
          modelNumber,
          accessLevel: primaryBoard?.accessLevel ?? 'free',
          primaryBoardId: primaryBoard?.id ?? null,
          viewsCount,
        };
      })
      .filter((m) => {
        if (!searchLower) return true;
        return (
          m.name.toLowerCase().includes(searchLower) ||
          m.displayName.toLowerCase().includes(searchLower) ||
          m.modelNumber.toLowerCase().includes(searchLower) ||
          m.chipset.toLowerCase().includes(searchLower) ||
          m.series.toLowerCase().includes(searchLower)
        );
      });

    const sortMode = filters?.sort || 'latest';
    enriched.sort((a, b) => {
      if (sortMode === 'alpha') {
        return a.displayName.localeCompare(b.displayName, 'en');
      }
      if (sortMode === 'popular') {
        return b.viewsCount - a.viewsCount || b.year - a.year;
      }
      return b.year - a.year || a.displayName.localeCompare(b.displayName, 'en');
    });

    return {
      brand,
      models: enriched,
      totalModelsCount: allBrandModels.length,
      seriesOptions,
      yearOptions,
      chipsetOptions,
    };
  } catch (error) {
    console.error('Database getBrandModels failed:', error);
    throw new Error('تعذر تحميل موديلات الماركة.', { cause: error });
  }
}

function deriveHardwareSpecs(
  brandSlug: string,
  chipset: string,
  year: number,
  modelNumber: string
) {
  const chipLower = chipset.toLowerCase();
  let pmic = 'PM8550B + PMK8550';
  let chargingIc = 'SMB1396 / BQ25980';
  let displayDriver = 'S2DOS05 / TPS65632';
  let audioCodec = 'WCD9385 Hi-Fi Audio';
  let memoryType = year >= 2024 ? 'UFS 4.0 · LPDDR5X' : 'UFS 3.1 · LPDDR5';

  if (brandSlug === 'apple') {
    pmic = year >= 2023 ? 'Apple 338S00946 + 338S00942' : 'Apple 338S00819';
    chargingIc = 'SN2611A0 / Hydra USB-C/Lightning';
    displayDriver = 'TPS65657B0 OLED PMIC';
    audioCodec = 'Cirrus Logic 338S00738';
    memoryType = year >= 2023 ? 'NVMe PCIe · LPDDR5' : 'NVMe · LPDDR4X';
  } else if (chipLower.includes('exynos')) {
    pmic = year >= 2024 ? 'S2MPS27 + S2MPS28' : 'S2MPU13 / S2MPU15';
    chargingIc = 'S2MU106X01 / LN8000';
    displayDriver = 'S2DOS05 AMOLED PMIC';
    audioCodec = 'Cirrus Logic CS35L41';
    memoryType = year >= 2024 ? 'UFS 3.1 · LPDDR5' : 'UFS 2.2 · LPDDR4X';
  } else if (chipLower.includes('dimensity') || chipLower.includes('helio')) {
    pmic = chipLower.includes('dimensity 9') || chipLower.includes('dimensity 8')
      ? 'MT6363 + MT6373 Dual PMIC'
      : 'MT6358W / MT6366';
    chargingIc = chipLower.includes('helio') ? 'MT6370 / BQ25601' : 'MT6375 + SC8551';
    displayDriver = 'OCP2138 / NT50358A';
    audioCodec = 'MT6359 Audio + AW88261 PA';
    memoryType = chipLower.includes('dimensity 9')
      ? 'UFS 4.0 · LPDDR5X'
      : chipLower.includes('helio')
      ? 'UFS 2.2 · LPDDR4X'
      : 'UFS 3.1 · LPDDR5';
  } else if (chipLower.includes('kirin')) {
    pmic = 'Hi6421V900 + Hi6422';
    chargingIc = 'Hi6526 SuperCharge 66W/100W';
    displayDriver = 'Hi6422V310 OLED Driver';
    audioCodec = 'Hi6405 Hi-Res Audio';
    memoryType = 'UFS 3.1 · LPDDR5';
  } else if (chipLower.includes('unisoc')) {
    pmic = 'SC2730 / UMP510G';
    chargingIc = 'SGM41511 / ETA6953';
    displayDriver = 'AW9961 Backlight Boost';
    audioCodec = 'SC2730 Integrated Codec';
    memoryType = 'eMMC 5.1 / UFS 2.1 · LPDDR4X';
  } else if (chipLower.includes('snapdragon 6') || chipLower.includes('snapdragon 4')) {
    pmic = 'PM6225 + PMI632';
    chargingIc = 'SMB1355 / BQ25890';
    displayDriver = 'LM3697 / SGM3804';
    audioCodec = 'WCD9370';
    memoryType = 'UFS 2.2 · LPDDR4X';
  }

  const variantCodes = [
    modelNumber,
    `${modelNumber}-DS (MEA)`,
    `${modelNumber}/Global`,
  ];

  const repairCheckpoints = [
    {
      rail: 'VBAT / VSYS_MAIN',
      diodeMode: '0.380V - 0.440V',
      note: 'افحص الممانعة على مكثفات دخل آيسي الشحن قبل توصيل الباور سبلاي.',
    },
    {
      rail: 'VBUS_USB_IN (5V / 9V)',
      diodeMode: '0.460V - 0.540V',
      note: 'راجع دايود الحماية OVP ومنظم الجهد عند أعطال الشحن الوهمي أو عدم سحب الأمبير.',
    },
    {
      rail: 'I2C_SDA / SCL (Sensors & Display)',
      diodeMode: '0.410V - 0.490V',
      note: 'تطابق القراءات على مقاومات الرفع يحدد سلامة خط التواصل مع المعالج.',
    },
  ];

  return {
    pmic,
    memoryType,
    chargingIc,
    displayDriver,
    audioCodec,
    variantCodes,
    repairCheckpoints,
  };
}

export async function getModelDetail(brandSlug: string, modelSlug: string) {
  try {
    await ensureBoardviewsSeeded();
    const [brand] = await db
      .select()
      .from(brands)
      .where(eq(brands.slug, brandSlug))
      .limit(1);

    if (!brand) return null;

    const brandModels = await db
      .select()
      .from(models)
      .where(and(eq(models.brandId, brand.id), eq(models.isPublished, true)))
      .orderBy(desc(models.year), asc(models.name));

    const currentIdx = brandModels.findIndex((m) => m.slug === modelSlug);
    if (currentIdx === -1) return null;
    const model = brandModels[currentIdx];

    const { displayName, modelNumber } = extractModelInfo(model.name, model.slug);
    const specs = deriveHardwareSpecs(brand.slug, model.chipset, model.year, modelNumber);

    const prevRaw = currentIdx > 0 ? brandModels[currentIdx - 1] : null;
    const nextRaw =
      currentIdx < brandModels.length - 1 ? brandModels[currentIdx + 1] : null;

    const prevModel = prevRaw
      ? {
          slug: prevRaw.slug,
          ...extractModelInfo(prevRaw.name, prevRaw.slug),
          year: prevRaw.year,
        }
      : null;

    const nextModel = nextRaw
      ? {
          slug: nextRaw.slug,
          ...extractModelInfo(nextRaw.name, nextRaw.slug),
          year: nextRaw.year,
        }
      : null;

    const [modelBoards, existingNotes, allBoards] = await Promise.all([
      db
        .select({
          id: boards.id,
          modelId: boards.modelId,
          boardVersion: boards.boardVersion,
          sideViews: boards.sideViews,
          status: boards.status,
          accessLevel: boards.accessLevel,
          dataUrl: boards.dataUrl,
          updatedAt: boards.updatedAt,
        })
        .from(boards)
        .where(
          and(
            eq(boards.modelId, model.id),
            eq(boards.isPublished, true),
            ne(boards.status, 'draft')
          )
        )
        .orderBy(asc(boards.id)),
      db
        .select()
        .from(modelNotes)
        .where(eq(modelNotes.modelId, model.id))
        .orderBy(desc(modelNotes.createdAt)),
      db
        .select({
          id: boards.id,
          modelId: boards.modelId,
          accessLevel: boards.accessLevel,
        })
        .from(boards)
        .where(and(eq(boards.isPublished, true), ne(boards.status, 'draft')))
        .orderBy(asc(boards.id)),
    ]);

    let notes = existingNotes;
    if (notes.length === 0) {
      const seededNotes = [
        {
          modelId: model.id,
          userId: null,
          authorName: 'م. أحمد الشافعي',
          authorRole: 'محاضر هارد وير معتمد',
          pinTag: 'PMIC / الباور',
          title: `ممانعة خط التغذية الرئيسي على ${displayName}`,
          content: `عند توقف الجهاز عن الإقلاع بسحبة ثابتة 60mA على الباور سبلاي، افحص خط التغذية المغذي من ${specs.pmic} وتأكد من عدم وجود تسريب في مكثفات خط VPH_PWR بجوار المعالج.`,
        },
        {
          modelId: model.id,
          userId: null,
          authorName: 'م. كريم عبد الرحمن',
          authorRole: 'خبير تشخيص البوردة',
          pinTag: 'الشحن والبيانات',
          title: 'مسار الشحن السريع وخطوط USB D+/D-',
          content: `في أعطال الشحن البطئ أو عدم تعرف الكمبيوتر، راجع مقاومات التوالي على مسار البيانات وفحص منظم ${specs.chargingIc} قبل استبدال فلاتة الشحن.`,
        },
      ];
      notes = await db.insert(modelNotes).values(seededNotes).returning();
    }

    const enrichedBoards = modelBoards.map((b, idx) => {
      let parsedViews: string[] = [];
      try {
        parsedViews = JSON.parse(b.sideViews);
      } catch {
        parsedViews = ['top', 'bottom'];
      }
      const viewsSet = new Set(parsedViews.map((v) => v.toLowerCase()));
      const availableViews = [
        viewsSet.has('top') ? 'Top' : null,
        viewsSet.has('bottom') ? 'Bottom' : null,
        'Schematic',
      ].filter(Boolean) as string[];

      const sizeMb = idx === 0 ? 18.4 + (model.id % 5) * 1.2 : 9.6 + (model.id % 4) * 0.8;
      return {
        ...b,
        availableViews,
        dataSize: `${sizeMb.toFixed(1)} MB`,
        lastUpdated: `${model.year >= 2024 ? '2025-02' : '2024-11'}-${String(
          10 + ((model.id + idx * 3) % 18)
        )}`,
      };
    });

    const boardByModelId = new Map<number, typeof allBoards[number]>();
    for (const b of allBoards) {
      if (!boardByModelId.has(b.modelId)) {
        boardByModelId.set(b.modelId, b);
      }
    }

    const sameBrandOthers = brandModels
      .filter((m) => m.id !== model.id)
      .sort((a, b) => {
        const aSameSeries = a.series === model.series ? 1 : 0;
        const bSameSeries = b.series === model.series ? 1 : 0;
        return bSameSeries - aSameSeries || b.year - a.year;
      })
      .slice(0, 6);

    const relatedModels = sameBrandOthers.map((m) => {
      const info = extractModelInfo(m.name, m.slug);
      const primaryBoard = boardByModelId.get(m.id);
      return {
        ...m,
        displayName: info.displayName,
        modelNumber: info.modelNumber,
        brandSlug: brand.slug,
        brandNameAr: brand.nameAr,
        brandNameEn: brand.nameEn || brand.name,
        brandAccent: brand.accentColor,
        accessLevel: primaryBoard?.accessLevel ?? 'free',
      };
    });

    return {
      brand,
      model: {
        ...model,
        displayName,
        modelNumber,
        ...specs,
      },
      boards: enrichedBoards,
      notes,
      prevModel,
      nextModel,
      relatedModels,
    };
  } catch (error) {
    console.error('Database getModelDetail failed:', error);
    throw new Error('تعذر تحميل تفاصيل الموديل والمخططات.', { cause: error });
  }
}

export async function createModelNote(input: {
  brandSlug: string;
  modelSlug: string;
  userId: number;
  authorName: string;
  authorRole?: string;
  pinTag: string;
  title: string;
  content: string;
}) {
  try {
    await ensureBoardviewsSeeded();
    const [brand] = await db
      .select()
      .from(brands)
      .where(eq(brands.slug, input.brandSlug))
      .limit(1);
    if (!brand) throw new Error('الماركة غير موجودة');

    const [model] = await db
      .select()
      .from(models)
      .where(and(eq(models.brandId, brand.id), eq(models.slug, input.modelSlug)))
      .limit(1);
    if (!model) throw new Error('الموديل غير موجود');

    const [created] = await db
      .insert(modelNotes)
      .values({
        modelId: model.id,
        userId: input.userId,
        authorName: input.authorName,
        authorRole: input.authorRole || 'عضو مسجل',
        pinTag: input.pinTag || 'عام',
        title: input.title,
        content: input.content,
      })
      .returning();

    return created;
  } catch (error) {
    console.error('Database createModelNote failed:', error);
    throw new Error('تعذر حفظ الملاحظة حالياً.', { cause: error });
  }
}

export async function getBoardById(boardId: number, includeUnpublished = false) {
  try {
    await ensureBoardviewsSeeded();
    const [board] = await db
      .select()
      .from(boards)
      .where(eq(boards.id, boardId))
      .limit(1);

    if (!board) return null;
    if (!includeUnpublished && (!board.isPublished || board.status === 'draft')) {
      return null;
    }

    const [model] = await db
      .select()
      .from(models)
      .where(eq(models.id, board.modelId))
      .limit(1);

    if (!model) return null;

    const [brand] = await db
      .select()
      .from(brands)
      .where(eq(brands.id, model.brandId))
      .limit(1);

    const siblingBoards = await db
      .select({
        id: boards.id,
        modelId: boards.modelId,
        boardVersion: boards.boardVersion,
        sideViews: boards.sideViews,
        status: boards.status,
        accessLevel: boards.accessLevel,
        dataUrl: boards.dataUrl,
      })
      .from(boards)
      .where(
        includeUnpublished
          ? eq(boards.modelId, model.id)
          : and(eq(boards.modelId, model.id), eq(boards.isPublished, true))
      )
      .orderBy(asc(boards.id));

    return {
      board,
      model,
      brand: brand ?? null,
      siblingBoards,
    };
  } catch (error) {
    console.error('Database getBoardById failed:', error);
    throw new Error('تعذر تحميل بيانات المخطط.', { cause: error });
  }
}

export async function listUserFavorites(userId: number) {
  try {
    await ensureBoardviewsSeeded();
    const favRows = await db
      .select()
      .from(favorites)
      .where(eq(favorites.userId, userId))
      .orderBy(desc(favorites.createdAt));

    if (favRows.length === 0) return [];

    const modelIds = favRows.map((f) => f.modelId);
    const modelRows = await db
      .select()
      .from(models)
      .where(inArray(models.id, modelIds));
    const modelMap = new Map(modelRows.map((m) => [m.id, m]));

    const allBrands = await db.select().from(brands);
    const brandMap = new Map(allBrands.map((b) => [b.id, b]));

    return favRows
      .map((fav) => {
        const model = modelMap.get(fav.modelId);
        if (!model) return null;
        const brand = brandMap.get(model.brandId);
        return {
          ...fav,
          model,
          brand: brand ?? null,
        };
      })
      .filter(Boolean);
  } catch (error) {
    console.error('Database listUserFavorites failed:', error);
    throw new Error('تعذر تحميل المفضلة.', { cause: error });
  }
}

export async function toggleUserFavorite(
  userId: number,
  modelId: number,
  boardId?: number | null
) {
  try {
    await ensureBoardviewsSeeded();
    const existing = await db
      .select()
      .from(favorites)
      .where(and(eq(favorites.userId, userId), eq(favorites.modelId, modelId)))
      .limit(1);

    if (existing.length > 0) {
      await db.delete(favorites).where(eq(favorites.id, existing[0].id));
      return { favorited: false, modelId };
    }

    const [created] = await db
      .insert(favorites)
      .values({
        userId,
        modelId,
        boardId: boardId ?? null,
      })
      .returning();

    return { favorited: true, modelId, favorite: created };
  } catch (error) {
    console.error('Database toggleUserFavorite failed:', error);
    throw new Error('تعذر تحديث المفضلة.', { cause: error });
  }
}

export async function listUserRecentViews(userId: number, limitCount = 12) {
  try {
    await ensureBoardviewsSeeded();
    const rows = await db
      .select()
      .from(recentViews)
      .where(eq(recentViews.userId, userId))
      .orderBy(desc(recentViews.viewedAt))
      .limit(limitCount);

    if (rows.length === 0) return [];

    const modelIds = Array.from(new Set(rows.map((r) => r.modelId)));
    const modelRows = await db
      .select()
      .from(models)
      .where(inArray(models.id, modelIds));
    const modelMap = new Map(modelRows.map((m) => [m.id, m]));

    const allBrands = await db.select().from(brands);
    const brandMap = new Map(allBrands.map((b) => [b.id, b]));

    return rows
      .map((row) => {
        const model = modelMap.get(row.modelId);
        if (!model) return null;
        const brand = brandMap.get(model.brandId);
        return {
          ...row,
          model,
          brand: brand ?? null,
        };
      })
      .filter(Boolean);
  } catch (error) {
    console.error('Database listUserRecentViews failed:', error);
    throw new Error('تعذر تحميل سجل المشاهدات الأخيرة.', { cause: error });
  }
}

export async function recordUserRecentView(
  userId: number,
  modelId: number,
  boardId?: number | null
) {
  try {
    await ensureBoardviewsSeeded();
    await db
      .delete(recentViews)
      .where(and(eq(recentViews.userId, userId), eq(recentViews.modelId, modelId)));

    const [created] = await db
      .insert(recentViews)
      .values({
        userId,
        modelId,
        boardId: boardId ?? null,
      })
      .returning();

    return created;
  } catch (error) {
    console.error('Database recordUserRecentView failed:', error);
    throw new Error('تعذر حفظ سجل المشاهدة.', { cause: error });
  }
}
