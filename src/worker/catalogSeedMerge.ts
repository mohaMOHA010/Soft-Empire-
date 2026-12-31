// Additive, idempotent merge of build-defined boardview devices into a catalog
// that was hydrated from the live D1 snapshot.
//
// The live Worker hydrates its whole catalog from `admin_catalog_state` and that
// snapshot overrides the code seeds. Anything the build adds to the seeds after
// that snapshot was written never reaches the live site. This merge adds only the
// devices named in `targets` when the live state lacks them, matched by brand slug
// + model slug, and adds their boards when missing. It never mutates or removes an
// existing row.

const ID_FLOOR = 5000;

export interface SeedMergeTarget {
  brandSlug: string;
  modelSlug: string;
}

export interface SeedMergeResult {
  changed: boolean;
  addedModels: number[];
  addedBoards: number[];
  maxId: number;
}

export function mergeSeedDevices<
  M extends { id: number; brandId: number; slug: string },
  B extends { id: number; modelId: number; boardVersion: string },
>(
  live: {
    brands: Array<{ id: number; slug: string }>;
    bvModels: M[];
    bvBoards: B[];
  },
  seeds: {
    brands: Array<{ id: number; slug: string }>;
    bvModels: M[];
    bvBoards: B[];
  },
  targets: SeedMergeTarget[],
  nowIso: string
): SeedMergeResult {
  const addedModels: number[] = [];
  const addedBoards: number[] = [];
  const seedBrandIdBySlug = new Map(seeds.brands.map((b) => [b.slug, b.id]));
  let nextModelId = Math.max(ID_FLOOR, ...live.bvModels.map((m) => Number(m.id) || 0));
  let nextBoardId = Math.max(ID_FLOOR, ...live.bvBoards.map((b) => Number(b.id) || 0));

  for (const target of targets) {
    const liveBrand = live.brands.find((b) => b.slug === target.brandSlug);
    const seedBrandId = seedBrandIdBySlug.get(target.brandSlug);
    if (!liveBrand || seedBrandId === undefined) continue;

    const seedModel = seeds.bvModels.find(
      (m) => m.brandId === seedBrandId && m.slug === target.modelSlug
    );
    if (!seedModel) continue;

    let liveModel = live.bvModels.find(
      (m) => m.brandId === liveBrand.id && m.slug === target.modelSlug
    );
    if (!liveModel) {
      nextModelId += 1;
      liveModel = {
        ...seedModel,
        id: nextModelId,
        brandId: liveBrand.id,
        updatedAt: nowIso,
      } as M;
      live.bvModels.push(liveModel);
      addedModels.push(nextModelId);
    }

    const seedBoards = seeds.bvBoards.filter((b) => b.modelId === seedModel.id);
    for (const seedBoard of seedBoards) {
      const exists = live.bvBoards.some(
        (b) => b.modelId === liveModel!.id && b.boardVersion === seedBoard.boardVersion
      );
      if (exists) continue;
      nextBoardId += 1;
      live.bvBoards.push({
        ...seedBoard,
        id: nextBoardId,
        modelId: liveModel!.id,
        updatedAt: nowIso,
      } as B);
      addedBoards.push(nextBoardId);
    }
  }

  return {
    changed: addedModels.length > 0 || addedBoards.length > 0,
    addedModels,
    addedBoards,
    maxId: Math.max(nextModelId, nextBoardId),
  };
}
