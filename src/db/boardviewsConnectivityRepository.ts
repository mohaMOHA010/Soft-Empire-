import { asc, eq, inArray } from 'drizzle-orm';
import { db } from './index.ts';
import {
  boards,
  brands,
  circuits,
  components,
  models,
  nets,
  pins,
  sections,
} from './schema.ts';
import { ensureBoardviewsSeeded } from './boardviewsSeed.ts';
import {
  buildA15ConnectivityPayload,
  buildConnectivityDocumentFromSeed,
} from '../data/a15ConnectivityData.ts';
import {
  CIRCUIT_CATEGORIES,
  computeOrthogonalNetTraces,
} from '../lib/boardviewConnectivity.ts';
import type {
  BoardCircuitMeta,
  BoardNet,
  BoardPin,
  BoardSectionBBox,
  BoardSectionMeta,
  BoardSide,
  BoardviewDocument,
  CircuitSectionCard,
  CircuitSectionsResponse,
  ComponentKind,
  DeviceCircuitsResponse,
  NetKind,
  SchematicBlock,
  ShieldCan,
} from '../types/boardview.ts';

function extractModelDisplayInfo(rawName: string, slug: string) {
  const match = rawName.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (match) {
    return {
      displayName: match[1].trim(),
      modelNumber: match[2].trim(),
    };
  }
  return {
    displayName: rawName.trim(),
    modelNumber: slug.toUpperCase().slice(0, 12),
  };
}

let a15ConnectivitySeedPromise: Promise<void> | null = null;

export async function ensureA15ConnectivitySeeded(): Promise<void> {
  if (!a15ConnectivitySeedPromise) {
    a15ConnectivitySeedPromise = runA15ConnectivitySeed().catch((err) => {
      a15ConnectivitySeedPromise = null;
      throw err;
    });
  }
  return a15ConnectivitySeedPromise;
}

async function seedConnectivityIntoBoard(boardId: number): Promise<void> {
  const existingCircuits = await db
    .select({ id: circuits.id })
    .from(circuits)
    .where(eq(circuits.boardId, boardId))
    .limit(1);

  if (existingCircuits.length > 0) return;

  const payload = buildA15ConnectivityPayload();

  const insertedCircuits = await db
    .insert(circuits)
    .values(
      payload.circuits.map((c) => ({
        boardId,
        slug: c.slug,
        nameAr: c.nameAr,
        nameEn: c.nameEn,
        icon: c.icon,
        sortOrder: c.sortOrder,
      }))
    )
    .onConflictDoNothing()
    .returning();

  const circuitRows =
    insertedCircuits.length > 0
      ? insertedCircuits
      : await db.select().from(circuits).where(eq(circuits.boardId, boardId));

  const circuitIdBySlug = new Map(circuitRows.map((c) => [c.slug, c.id]));

  const sectionInsertRows = payload.sections
    .map((sec) => {
      const circuitId = circuitIdBySlug.get(sec.circuitSlug);
      if (!circuitId) return null;
      return {
        circuitId,
        slug: sec.slug,
        nameAr: sec.nameAr,
        description: sec.description,
        bboxJson: JSON.stringify(sec.bbox),
        sortOrder: sec.sortOrder,
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  if (sectionInsertRows.length > 0) {
    await db.insert(sections).values(sectionInsertRows).onConflictDoNothing();
  }

  const allCircuitIds = Array.from(circuitIdBySlug.values());
  const sectionRows =
    allCircuitIds.length > 0
      ? await db
          .select()
          .from(sections)
          .where(inArray(sections.circuitId, allCircuitIds))
      : [];

  const sectionIdBySlug = new Map(sectionRows.map((s) => [s.slug, s.id]));

  const insertedNets = await db
    .insert(nets)
    .values(
      payload.nets.map((n) => ({
        boardId,
        name: n.name,
        description: n.description,
        kind: n.kind,
      }))
    )
    .onConflictDoNothing()
    .returning();

  const netRows =
    insertedNets.length > 0
      ? insertedNets
      : await db.select().from(nets).where(eq(nets.boardId, boardId));
  const netIdByName = new Map(netRows.map((n) => [n.name, n.id]));

  const compRowsToInsert = payload.components.map((c) => ({
    boardId,
    sectionId: sectionIdBySlug.get(c.sectionSlug) ?? null,
    designator: c.designator,
    type: c.kind,
    value: c.value,
    package: c.package,
    x: c.x,
    y: c.y,
    w: c.w,
    h: c.h,
    rotation: c.rotation ?? 0,
    side: c.side,
    description: c.description,
    isKey: c.isKey,
  }));

  await db.insert(components).values(compRowsToInsert).onConflictDoNothing();

  const dbComponents = await db
    .select()
    .from(components)
    .where(eq(components.boardId, boardId));

  const compIdByDesignator = new Map(
    dbComponents.map((c) => [c.designator, c.id])
  );

  // Only insert pins if none exist yet for these components
  const compIds = dbComponents.map((c) => c.id);
  const existingPins =
    compIds.length > 0
      ? await db
          .select({ id: pins.id })
          .from(pins)
          .where(inArray(pins.componentId, compIds))
          .limit(1)
      : [];

  if (existingPins.length === 0) {
    const pinValues: Array<{
      componentId: number;
      number: string;
      netId: number;
      x: number;
      y: number;
      w: number;
      h: number;
      refValue: string;
      badgeTone: string;
    }> = [];

    for (const c of payload.components) {
      const compId = compIdByDesignator.get(c.designator);
      if (!compId) continue;
      for (const p of c.pins) {
        const netId = netIdByName.get(p.net);
        if (!netId) continue;
        pinValues.push({
          componentId: compId,
          number: p.number,
          netId,
          x: c.x + p.rx,
          y: c.y + p.ry,
          w: p.rw,
          h: p.rh,
          refValue: p.refValue ?? '',
          badgeTone: p.badgeTone ?? '',
        });
      }
    }

    if (pinValues.length > 0) {
      await db.insert(pins).values(pinValues);
    }
  }

  await db
    .update(boards)
    .set({
      componentsCount: dbComponents.length,
      netsCount: netRows.length,
      sourceFormat: 'connectivity_v2',
    })
    .where(eq(boards.id, boardId));
}

async function runA15ConnectivitySeed(): Promise<void> {
  await ensureBoardviewsSeeded();
  const [a15Model] = await db
    .select()
    .from(models)
    .where(eq(models.slug, 'galaxy-a15-4g'))
    .limit(1);

  if (!a15Model) return;

  const a15Boards = await db
    .select()
    .from(boards)
    .where(eq(boards.modelId, a15Model.id))
    .orderBy(asc(boards.id));

  for (const b of a15Boards) {
    await seedConnectivityIntoBoard(b.id);
  }
}

async function resolveBoardMeta(boardId: number, includeUnpublished = false) {
  await ensureA15ConnectivitySeeded();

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
  if (!brand) return null;

  return { board, model, brand };
}

function parseBBox(bboxJson: string): BoardSectionBBox {
  try {
    const parsed = JSON.parse(bboxJson) as Partial<BoardSectionBBox>;
    if (
      typeof parsed.x === 'number' &&
      typeof parsed.y === 'number' &&
      typeof parsed.w === 'number' &&
      typeof parsed.h === 'number'
    ) {
      return { x: parsed.x, y: parsed.y, w: parsed.w, h: parsed.h };
    }
  } catch {
    // Fallback
  }
  return { x: 150, y: 140, w: 360, h: 260 };
}

export async function getBoardConnectivityDocument(
  boardId: number
): Promise<BoardviewDocument | null> {
  await ensureA15ConnectivitySeeded();

  const meta = await resolveBoardMeta(boardId, true);
  if (!meta) return null;

  const [circuitRows, netRows, componentRows] = await Promise.all([
    db
      .select()
      .from(circuits)
      .where(eq(circuits.boardId, boardId))
      .orderBy(asc(circuits.sortOrder), asc(circuits.id)),
    db.select().from(nets).where(eq(nets.boardId, boardId)).orderBy(asc(nets.id)),
    db
      .select()
      .from(components)
      .where(eq(components.boardId, boardId))
      .orderBy(asc(components.id)),
  ]);

  if (circuitRows.length === 0 || componentRows.length === 0) {
    return null;
  }

  const circuitIds = circuitRows.map((c) => c.id);
  const sectionRows = await db
    .select()
    .from(sections)
    .where(inArray(sections.circuitId, circuitIds))
    .orderBy(asc(sections.sortOrder), asc(sections.id));

  const compIds = componentRows.map((c) => c.id);
  const pinRows = await db
    .select()
    .from(pins)
    .where(inArray(pins.componentId, compIds))
    .orderBy(asc(pins.id));

  const circuitById = new Map(circuitRows.map((c) => [c.id, c]));
  const sectionById = new Map(sectionRows.map((s) => [s.id, s]));
  const netById = new Map(netRows.map((n) => [n.id, n]));

  const pinsByCompId = new Map<number, typeof pinRows>();
  for (const p of pinRows) {
    const arr = pinsByCompId.get(p.componentId) ?? [];
    arr.push(p);
    pinsByCompId.set(p.componentId, arr);
  }

  const compCountBySectionId = new Map<number, number>();
  for (const c of componentRows) {
    if (c.sectionId) {
      compCountBySectionId.set(
        c.sectionId,
        (compCountBySectionId.get(c.sectionId) ?? 0) + 1
      );
    }
  }

  const sectionsMeta: BoardSectionMeta[] = sectionRows.map((s) => {
    const circ = circuitById.get(s.circuitId);
    return {
      id: String(s.id),
      circuitId: String(s.circuitId),
      circuitSlug: circ?.slug ?? '',
      slug: s.slug,
      nameAr: s.nameAr,
      description: s.description,
      bbox: parseBBox(s.bboxJson),
      sortOrder: s.sortOrder,
    };
  });

  const circuitsMeta: BoardCircuitMeta[] = circuitRows.map((c) => {
    const matchingSecs = sectionRows.filter((s) => s.circuitId === c.id);
    const compCount = matchingSecs.reduce(
      (sum, s) => sum + (compCountBySectionId.get(s.id) ?? 0),
      0
    );
    return {
      id: String(c.id),
      slug: c.slug,
      nameAr: c.nameAr,
      nameEn: c.nameEn,
      icon: c.icon,
      sortOrder: c.sortOrder,
      sectionsCount: matchingSecs.length,
      componentsCount: compCount,
    };
  });

  const mappedNets: BoardNet[] = netRows.map((n) => ({
    id: String(n.id),
    name: n.name,
    description: n.description,
    kind: (n.kind === 'power' || n.kind === 'ground' ? n.kind : 'signal') as NetKind,
  }));

  const mappedComponents = componentRows.map((c) => {
    const sec = c.sectionId ? sectionById.get(c.sectionId) : undefined;
    const circ = sec ? circuitById.get(sec.circuitId) : undefined;
    const compPinsRaw = pinsByCompId.get(c.id) ?? [];

    const mappedPins: BoardPin[] = compPinsRaw.map((p) => {
      const net = netById.get(p.netId);
      const tone =
        p.badgeTone === 'red' || p.badgeTone === 'yellow'
          ? p.badgeTone
          : undefined;
      return {
        id: String(p.id),
        componentId: String(c.id),
        designator: c.designator,
        pinNumber: p.number,
        netId: String(p.netId),
        net: net?.name ?? 'NC',
        netKind: (net?.kind === 'power' || net?.kind === 'ground'
          ? net.kind
          : 'signal') as NetKind,
        rx: p.x - c.x,
        ry: p.y - c.y,
        rw: p.w,
        rh: p.h,
        x: p.x,
        y: p.y,
        diodeValue: p.refValue || undefined,
        refValue: p.refValue || undefined,
        badgeTone: tone,
      };
    });

    return {
      id: String(c.id),
      designator: c.designator,
      kind: c.type as ComponentKind,
      side: (c.side === 'bottom' ? 'bottom' : 'top') as BoardSide,
      x: c.x,
      y: c.y,
      w: c.w,
      h: c.h,
      rotation: c.rotation,
      value: c.value,
      package: c.package,
      description: c.description,
      sectionId: c.sectionId ? String(c.sectionId) : null,
      sectionSlug: sec?.slug ?? null,
      circuitSlug: circ?.slug ?? null,
      isKey: c.isKey,
      pins: mappedPins,
    };
  });

  const info = extractModelDisplayInfo(meta.model.name, meta.model.slug);
  const seedHelper = buildConnectivityDocumentFromSeed({
    boardId: meta.board.id,
    brandName: meta.brand.nameEn || meta.brand.name,
    brandSlug: meta.brand.slug,
    modelName: info.displayName,
    modelSlug: meta.model.slug,
    boardVersion: meta.board.boardVersion,
  });

  const shieldCans: ShieldCan[] = seedHelper.shieldCans;
  const schematicBlocks: SchematicBlock[] = seedHelper.schematicBlocks;

  return {
    id: String(meta.board.id),
    brandName: meta.brand.nameEn || meta.brand.name,
    brandSlug: meta.brand.slug,
    modelName: info.displayName,
    modelSlug: meta.model.slug,
    boardVersion: meta.board.boardVersion,
    width: 1600,
    height: 960,
    notchType: 'l-shape',
    shieldCans,
    components: mappedComponents,
    schematicBlocks,
    circuits: circuitsMeta,
    sections: sectionsMeta,
    nets: mappedNets,
  };
}

export async function getDeviceCircuits(
  boardId: number
): Promise<DeviceCircuitsResponse | null> {
  const meta = await resolveBoardMeta(boardId);
  if (!meta) return null;

  const info = extractModelDisplayInfo(meta.model.name, meta.model.slug);
  let doc = await getBoardConnectivityDocument(boardId);

  if (!doc) {
    doc = buildConnectivityDocumentFromSeed({
      boardId: meta.board.id,
      brandName: meta.brand.nameEn || meta.brand.name,
      brandSlug: meta.brand.slug,
      modelName: info.displayName,
      modelSlug: meta.model.slug,
      boardVersion: meta.board.boardVersion,
    });
  }

  const circuitsList: BoardCircuitMeta[] =
    doc.circuits && doc.circuits.length > 0
      ? doc.circuits
      : CIRCUIT_CATEGORIES.map((c) => ({
          id: c.slug,
          slug: c.slug,
          nameAr: c.nameAr,
          nameEn: c.nameEn,
          icon: c.icon,
          sortOrder: c.sortOrder,
          sectionsCount: 0,
          componentsCount: 0,
        }));

  const totalComponentsCount = doc.components.length;

  return {
    board: {
      id: meta.board.id,
      modelId: meta.board.modelId,
      boardVersion: meta.board.boardVersion,
      accessLevel: meta.board.accessLevel,
      status: meta.board.status,
    },
    model: {
      id: meta.model.id,
      name: meta.model.name,
      displayName: info.displayName,
      modelNumber: info.modelNumber,
      slug: meta.model.slug,
      chipset: meta.model.chipset,
      year: meta.model.year,
      imageUrl: meta.model.imageUrl,
    },
    brand: {
      id: meta.brand.id,
      slug: meta.brand.slug,
      name: meta.brand.name,
      nameAr: meta.brand.nameAr,
      nameEn: meta.brand.nameEn || meta.brand.name,
      accentColor: meta.brand.accentColor,
    },
    circuits: [...circuitsList].sort((a, b) => a.sortOrder - b.sortOrder),
    totalComponentsCount,
  };
}

export async function getCircuitSections(
  boardId: number,
  circuitSlug: string
): Promise<CircuitSectionsResponse | null> {
  const meta = await resolveBoardMeta(boardId);
  if (!meta) return null;

  const info = extractModelDisplayInfo(meta.model.name, meta.model.slug);
  let doc = await getBoardConnectivityDocument(boardId);

  if (!doc) {
    doc = buildConnectivityDocumentFromSeed({
      boardId: meta.board.id,
      brandName: meta.brand.nameEn || meta.brand.name,
      brandSlug: meta.brand.slug,
      modelName: info.displayName,
      modelSlug: meta.model.slug,
      boardVersion: meta.board.boardVersion,
    });
  }

  const circuit = (doc.circuits ?? []).find((c) => c.slug === circuitSlug);
  if (!circuit) return null;

  const matchingSections = (doc.sections ?? [])
    .filter((s) => s.circuitSlug === circuitSlug)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const sectionCards: CircuitSectionCard[] = matchingSections.map((sec) => {
    const secComps = doc!.components.filter(
      (c) => c.sectionSlug === sec.slug || String(c.sectionId) === String(sec.id)
    );

    const keyComps = secComps
      .filter((c) => c.isKey || c.kind === 'ic' || c.kind === 'bga' || c.kind === 'connector' || c.kind === 'inductor')
      .slice(0, 8)
      .map((c) => ({
        id: c.id,
        designator: c.designator,
        kind: c.kind,
        value: c.value,
        package: c.package,
        description: c.description,
        side: c.side,
      }));

    // Derive orthogonal mini-traces strictly from net connectivity inside this section
    const netPointsMap = new Map<string, Array<{ x: number; y: number }>>();
    for (const c of secComps) {
      for (const p of c.pins) {
        if (!p.net || p.net === 'GND') continue;
        const arr = netPointsMap.get(p.net) ?? [];
        arr.push({
          x: c.x + p.rx + p.rw / 2,
          y: c.y + p.ry + p.rh / 2,
        });
        netPointsMap.set(p.net, arr);
      }
    }

    const previewTraces: Array<Array<{ x: number; y: number }>> = [];
    for (const pts of netPointsMap.values()) {
      if (pts.length >= 2) {
        const lines = computeOrthogonalNetTraces(pts);
        for (const l of lines) {
          previewTraces.push(l);
        }
      }
    }

    return {
      id: sec.id,
      circuitId: sec.circuitId,
      slug: sec.slug,
      nameAr: sec.nameAr,
      description: sec.description ?? '',
      bbox: sec.bbox,
      sortOrder: sec.sortOrder,
      componentCount: secComps.length,
      keyComponents: keyComps,
      previewComponents: secComps.map((c) => ({
        designator: c.designator,
        kind: c.kind,
        x: c.x,
        y: c.y,
        w: c.w,
        h: c.h,
        isKey: c.isKey,
      })),
      previewTraces,
    };
  });

  return {
    board: {
      id: meta.board.id,
      boardVersion: meta.board.boardVersion,
      accessLevel: meta.board.accessLevel,
    },
    model: {
      id: meta.model.id,
      displayName: info.displayName,
      modelNumber: info.modelNumber,
      slug: meta.model.slug,
      chipset: meta.model.chipset,
    },
    brand: {
      slug: meta.brand.slug,
      nameAr: meta.brand.nameAr,
      nameEn: meta.brand.nameEn || meta.brand.name,
      accentColor: meta.brand.accentColor,
    },
    circuit,
    sections: sectionCards,
  };
}
