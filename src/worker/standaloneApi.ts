import {
  BRAND_SEEDS,
  buildLessonSeeds,
  buildServerServiceSeeds,
  COURSE_SEEDS,
} from '../data/catalogData.ts';
import {
  buildStoreServiceSeeds,
  STORE_CATEGORY_SEEDS,
} from '../data/storeCatalogData.ts';
import {
  ALLOWED_PAYMENT_METHODS,
  BOARDVIEW_CREDIT_PACKS,
  BOARDVIEW_PLANS,
  BRAND_META_SEEDS,
  deriveHardwareSpecs,
  EGYPT_POPULAR_SLUGS,
  extractModelInfo,
  FEATURED_REPAIR_SLUGS,
  FREE_DAILY_VIEW_LIMIT,
  isAllowedPaymentMethod,
  MODELS_BY_BRAND,
  renderBrandSvg,
  renderModelSvg,
} from '../data/boardviewsCatalogData.ts';
import { buildConnectivityDocumentFromSeed } from '../data/a15ConnectivityData.ts';
import {
  buildA12ConnectivityPayload,
  buildA12SchematicBlocks,
} from '../data/a12ConnectivityData.ts';
import { buildIphone11ProConnectivityPayload } from '../data/iphone11ProConnectivityData.ts';
import {
  type SeedMergeTarget,
  mergeSeedDevices,
} from './catalogSeedMerge.ts';
import {
  CIRCUIT_CATEGORIES,
  computeOrthogonalNetTraces,
} from '../lib/boardviewConnectivity.ts';
import type {
  BoardCircuitMeta,
  BoardviewDocument,
  CircuitSectionCard,
} from '../types/boardview.ts';
import {
  type VerifiedEdgeUser,
  verifyFirebaseBearerToken,
} from './firebaseJwt.ts';
import {
  type AuthUserRecord,
  type D1Database,
  authenticateD1Session,
  handleAuthApi,
  recordAuditLog,
  requirePermission,
  toNumericBridgeId,
  verifySameOrigin,
} from './authD1.ts';
import { handleZoomDiag } from './zoomDiag.ts';
import { gateCheck } from './accessGate.ts';
import {
  GUEST_ORDER_STATUS_LABELS,
  type GuestOrderStatus,
  OPEN_GUEST_ORDER_STATUSES,
  maskEgyptianWhatsapp,
  normalizeEgyptianWhatsappE164,
} from '../config/paymentConfig.ts';
import {
  ALLOWED_GUEST_STATUSES,
  type CatalogServiceSpec,
  type GuestOrderRecord,
  type GuestOrderStatusHistoryItem,
  generateLookupToken,
  generateRandomOrderRef,
  sendTelegramOrderNotification,
  serializeGuestOrderForPolling,
  serializeGuestOrderForPublicLookup,
  timingSafeEqualStr,
  validateAndNormalizeGuestOrderInput,
} from '../lib/guestOrderValidation.ts';

interface CourseRecord {
  id: number;
  slug: string;
  title: string;
  category: string;
  shortDesc: string;
  description: string;
  duration: string;
  level: string;
  price: number;
  currency: string;
  instructorName: string;
  instructorTitle: string;
  imageUrl: string;
  isFeatured: boolean;
  sortOrder: number;
  createdAt: string;
}

interface LessonRecord {
  id: number;
  courseId: number;
  title: string;
  description: string;
  durationMinutes: number;
  sortOrder: number;
  videoUrl: string;
  isFreePreview: boolean;
  resourcesJson: string;
}

interface BrandRecord {
  id: number;
  slug: string;
  name: string;
  nameAr: string;
  nameEn: string;
  logoUrl: string;
  tagline: string;
  accentColor: string;
  sortOrder: number;
}

interface ServerServiceRecord {
  id: number;
  brandId: number;
  name: string;
  description: string;
  serviceType: string;
  priceLabel: string;
  deliveryTime: string;
  isPopular: boolean;
}

interface StoreCategoryRecord {
  id: number;
  slug: string;
  name: string;
  description: string;
  iconName: string;
  accentColor: string;
  sortOrder: number;
  isActive: boolean;
}

interface StoreServiceRecord {
  id: number;
  categoryId: number;
  brandId: number | null;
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
  requirementsJson: string;
  notes: string;
  faqJson: string;
  metadataJson: string;
}

interface BvModelRecord {
  id: number;
  brandId: number;
  name: string;
  slug: string;
  series: string;
  year: number;
  imageUrl: string;
  chipset: string;
  boardsCount: number;
  isPublished: boolean;
  updatedAt: string;
}

interface BvBoardRecord {
  id: number;
  modelId: number;
  boardVersion: string;
  sideViews: string;
  status: string;
  accessLevel: string;
  dataUrl: string;
  boardJson: string;
  sourceFormat: string;
  componentsCount: number;
  netsCount: number;
  isPublished: boolean;
  updatedAt: string;
}

interface BvNoteRecord {
  id: number;
  modelId: number;
  userId: number | null;
  authorName: string;
  authorRole: string;
  pinTag: string;
  title: string;
  content: string;
  createdAt: string;
}

const nowIso = '2026-03-01T10:00:00.000Z';

function buildInitialCatalog() {
  const courses: CourseRecord[] = COURSE_SEEDS.map((c, idx) => ({
    ...c,
    id: idx + 1,
    createdAt: nowIso,
  }));
  const courseBySlug = new Map(courses.map((c) => [c.slug, c.id]));

  const lessons: LessonRecord[] = buildLessonSeeds(courseBySlug).map((l, idx) => ({
    ...l,
    id: idx + 1,
  }));

  const brandMetaBySlug = new Map(BRAND_META_SEEDS.map((b) => [b.slug, b]));
  const brands: BrandRecord[] = BRAND_SEEDS.map((b, idx) => {
    const meta = brandMetaBySlug.get(b.slug);
    return {
      id: idx + 1,
      slug: b.slug,
      name: b.name,
      nameAr: b.nameAr,
      nameEn: meta?.nameEn || b.name,
      logoUrl: meta?.logoUrl || `/api/boardviews/assets/brand/${b.slug}.svg`,
      tagline: meta?.tagline || b.tagline,
      accentColor: b.accentColor,
      sortOrder: b.sortOrder,
    };
  });

  const brandIdBySlug = new Map(brands.map((b) => [b.slug, b.id]));
  const brandIdByName = new Map(brands.map((b) => [b.name.toLowerCase(), b.id]));

  const serverServices: ServerServiceRecord[] = buildServerServiceSeeds(brandIdBySlug).map(
    (s, idx) => ({
      ...s,
      id: idx + 1,
    })
  );

  const storeCategories: StoreCategoryRecord[] = STORE_CATEGORY_SEEDS.map((c, idx) => ({
    ...c,
    id: idx + 1,
  }));
  const catIdBySlug = new Map(storeCategories.map((c) => [c.slug, c.id]));

  const storeServices: StoreServiceRecord[] = buildStoreServiceSeeds(
    catIdBySlug,
    brandIdByName
  ).map((s, idx) => ({
    ...s,
    id: idx + 1,
  }));

  const bvModels: BvModelRecord[] = [];
  const bvBoards: BvBoardRecord[] = [];
  let modelIdSeq = 1;
  let boardIdSeq = 1;

  for (const [brandSlug, modelSeeds] of Object.entries(MODELS_BY_BRAND)) {
    const brandId = brandIdBySlug.get(brandSlug);
    if (!brandId) continue;

    for (const ms of modelSeeds) {
      const mId = modelIdSeq++;
      bvModels.push({
        id: mId,
        brandId,
        name: ms.name,
        slug: ms.slug,
        series: ms.series,
        year: ms.year,
        imageUrl: `/api/boardviews/assets/model/${brandSlug}/${ms.slug}.svg`,
        chipset: ms.chipset,
        boardsCount: ms.boardsCount,
        isPublished: true,
        updatedAt: nowIso,
      });

      bvBoards.push({
        id: boardIdSeq++,
        modelId: mId,
        boardVersion:
          brandSlug === 'apple'
            ? 'Logic Board Upper + Lower (Rev A)'
            : 'Main Board Rev 1.0',
        sideViews: JSON.stringify(['top', 'bottom']),
        status: ms.status ?? 'available',
        accessLevel: ms.accessLevel ?? 'free',
        dataUrl: `/api/boardviews/data/${brandSlug}/${ms.slug}/main-rev1.json`,
        boardJson: '',
        sourceFormat: 'connectivity_v2',
        componentsCount: 28,
        netsCount: 48,
        isPublished: true,
        updatedAt: nowIso,
      });

      if (ms.boardsCount >= 2) {
        bvBoards.push({
          id: boardIdSeq++,
          modelId: mId,
          boardVersion:
            brandSlug === 'apple'
              ? 'RF / Interposer Layer (Rev B)'
              : 'Sub / Charging Board Rev 1.0',
          sideViews: JSON.stringify(['top', 'bottom']),
          status: ms.status ?? 'available',
          accessLevel: ms.accessLevel === 'vip' ? 'vip' : 'free',
          dataUrl: `/api/boardviews/data/${brandSlug}/${ms.slug}/sub-rev1.json`,
          boardJson: '',
          sourceFormat: 'connectivity_v2',
          componentsCount: 28,
          netsCount: 48,
          isPublished: true,
          updatedAt: nowIso,
        });
      }
    }
  }

  return {
    courses,
    lessons,
    brands,
    serverServices,
    storeCategories,
    storeServices,
    bvModels,
    bvBoards,
  };
}

const catalog = buildInitialCatalog();
let catalogHydratedFromD1 = false;

const userProfiles = new Map<string, VerifiedEdgeUser>();
const userWallets = new Map<
  number,
  {
    wallet: {
      id: number;
      userId: number;
      balanceEgp: number;
      updatedAt: string;
    };
    transactions: Array<{
      id: number;
      walletId: number;
      userId: number;
      type: string;
      amountEgp: number;
      paymentMethod: string;
      description: string;
      status: string;
      createdAt: string;
    }>;
  }
>();
const modelNotesMap = new Map<number, BvNoteRecord[]>();
const dailyViewsByKey = new Map<string, Set<number>>();
const guestOrdersByRef = new Map<string, GuestOrderRecord>();
const guestOrderIpTimestamps = new Map<string, number[]>();
const userEnrollments = new Map<
  number,
  Array<{
    id: number;
    userId: number;
    courseId: number;
    status: string;
    enrolledAt: string;
  }>
>();
const userProgress = new Map<
  number,
  Array<{
    userId: number;
    courseId: number;
    lessonId: number;
    completed: boolean;
    completedAt: string;
  }>
>();
const userOrders = new Map<
  number,
  Array<{
    id: number;
    orderCode: string;
    userId: number;
    serviceId: number | null;
    serviceName: string;
    categorySlug: string;
    inputValuesJson: string;
    paymentMethod: string;
    currency: string;
    amountEgp: number;
    amountUsd: string;
    status: string;
    ownershipConfirmed: boolean;
    adminNotes: string;
    resultOutput: string;
    createdAt: string;
    updatedAt?: string;
  }>
>();
const userFavorites = new Map<
  number,
  Array<{
    id: number;
    userId: number;
    modelId: number;
    boardId: number | null;
    createdAt: string;
  }>
>();
const userRecentViews = new Map<
  number,
  Array<{
    id: number;
    userId: number;
    modelId: number;
    boardId: number | null;
    viewedAt: string;
  }>
>();
const userSubsMap = new Map<
  number,
  Array<{
    id: number;
    userId: number;
    planCode: string;
    planName: string;
    priceEgp: number;
    paymentMethod: string;
    paymentReference: string;
    status: string;
    startsAt: string;
    expiresAt: string;
  }>
>();
const userCreditsMap = new Map<number, number>();
const userCreditPurchasesMap = new Map<
  number,
  Array<{
    id: number;
    userId: number;
    packCode: string;
    creditsAdded: number;
    priceEgp: number;
    paymentMethod: string;
    paymentReference: string;
    createdAt: string;
  }>
>();
const userModelUnlocksMap = new Map<
  number,
  Array<{
    id: number;
    modelId: number;
    creditsSpent: number;
    unlockedAt: string;
  }>
>();
const contactMessagesList: Array<{
  id: number;
  name: string;
  phone: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}> = [];

function isSafeCatalogImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= 900_000;
  }
  return false;
}

let seqCounter = 5000;
function nextSeqId() {
  seqCounter += 1;
  return seqCounter;
}

async function hydrateCatalogFromD1(env?: EdgeWorkerEnv): Promise<void> {
  if (!env?.DB || catalogHydratedFromD1) return;
  catalogHydratedFromD1 = true;
  try {
    await env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS admin_catalog_state (id INTEGER PRIMARY KEY CHECK (id = 1), state_json TEXT NOT NULL, updated_at TEXT NOT NULL)'
    ).run();
    const row = await env.DB.prepare(
      'SELECT state_json FROM admin_catalog_state WHERE id = 1 LIMIT 1'
    ).first<{ state_json: string }>();
    if (!row?.state_json) return;
    const parsed = JSON.parse(row.state_json) as Partial<typeof catalog>;
    if (Array.isArray(parsed.courses)) catalog.courses = parsed.courses;
    if (Array.isArray(parsed.lessons)) catalog.lessons = parsed.lessons;
    if (Array.isArray(parsed.brands)) catalog.brands = parsed.brands;
    if (Array.isArray(parsed.serverServices)) catalog.serverServices = parsed.serverServices;
    if (Array.isArray(parsed.storeCategories)) catalog.storeCategories = parsed.storeCategories;
    if (Array.isArray(parsed.storeServices)) catalog.storeServices = parsed.storeServices;
    if (Array.isArray(parsed.bvModels)) catalog.bvModels = parsed.bvModels;
    if (Array.isArray(parsed.bvBoards)) catalog.bvBoards = parsed.bvBoards;
    const maxExisting = Math.max(
      5000,
      ...catalog.courses.map((x) => Number(x.id) || 0),
      ...catalog.lessons.map((x) => Number(x.id) || 0),
      ...catalog.brands.map((x) => Number(x.id) || 0),
      ...catalog.serverServices.map((x) => Number(x.id) || 0),
      ...catalog.storeCategories.map((x) => Number(x.id) || 0),
      ...catalog.storeServices.map((x) => Number(x.id) || 0),
      ...catalog.bvModels.map((x) => Number(x.id) || 0),
      ...catalog.bvBoards.map((x) => Number(x.id) || 0)
    );
    if (maxExisting > seqCounter) {
      seqCounter = maxExisting;
    }
  } catch {
    // Graceful fallback to initial in-memory catalog
  }
}

async function persistCatalogToD1(env?: EdgeWorkerEnv): Promise<void> {
  if (!env?.DB) return;
  try {
    await env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS admin_catalog_state (id INTEGER PRIMARY KEY CHECK (id = 1), state_json TEXT NOT NULL, updated_at TEXT NOT NULL)'
    ).run();
    const compactState = {
      courses: catalog.courses,
      lessons: catalog.lessons,
      brands: catalog.brands,
      serverServices: catalog.serverServices,
      storeCategories: catalog.storeCategories,
      storeServices: catalog.storeServices,
      bvModels: catalog.bvModels,
      bvBoards: catalog.bvBoards.map((b) => ({
        ...b,
        boardJson: b.boardJson && b.boardJson.length > 50000 ? '' : b.boardJson,
      })),
    };
    await env.DB.prepare(
      'INSERT OR REPLACE INTO admin_catalog_state (id, state_json, updated_at) VALUES (1, ?, ?)'
    )
      .bind(JSON.stringify(compactState), new Date().toISOString())
      .run();
  } catch {
    // Best-effort persistence in Worker isolate
  }
}

// Devices added by this build that must reach the live catalog even though the
// live state in D1 was snapshotted before they existed.
const SEED_DEVICE_TARGETS: SeedMergeTarget[] = [
  { brandSlug: 'samsung', modelSlug: 'galaxy-a12' },
  { brandSlug: 'apple', modelSlug: 'iphone-11-pro' },
];

let catalogSeedDevicesMerged = false;

async function ensureSeedDevices(env?: EdgeWorkerEnv): Promise<void> {
  if (catalogSeedDevicesMerged) return;
  catalogSeedDevicesMerged = true;
  try {
    const seeds = buildInitialCatalog();
    const result = mergeSeedDevices(
      catalog,
      seeds,
      SEED_DEVICE_TARGETS,
      new Date().toISOString()
    );
    if (!result.changed) return;
    if (result.maxId > seqCounter) seqCounter = result.maxId;
    console.log('[catalog-seed] merged devices', JSON.stringify(result));
    await persistCatalogToD1(env);
  } catch {
    // Serve the hydrated catalog unchanged if the merge fails.
  }
}

// `/api/boardviews/boards/<brand>/<model>` resolves to that model's primary
// board, so links generated at build time never depend on a board id the live
// catalog may not have.
function resolveBoardIdFromSlugPath(pathname: string): string | null {
  const m = pathname.match(/^\/api\/boardviews\/boards\/(.+)$/);
  if (!m) return null;
  let raw = m[1];
  try {
    raw = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const parts = raw.split('/');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [brandSlug, modelSlug] = parts;
  const brand = catalog.brands.find((b) => b.slug === brandSlug);
  if (!brand) return null;
  const model = catalog.bvModels.find((x) => x.brandId === brand.id && x.slug === modelSlug);
  if (!model) return null;
  const board = catalog.bvBoards.find(
    (b) => b.modelId === model.id && b.isPublished && b.status !== 'draft'
  );
  return board ? String(board.id) : null;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function textResponse(body: string, contentType: string, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': contentType,
      ...(extraHeaders || {}),
    },
  });
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const raw = await request.json();
    return raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function getViewerKey(request: Request, user: VerifiedEdgeUser | null): string {
  if (user) return `u:${user.id}`;
  const ip =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'guest';
  return `g:${ip}`;
}

function getOrSyncEdgeUser(verified: VerifiedEdgeUser): VerifiedEdgeUser {
  const existing = userProfiles.get(verified.uid);
  if (existing) {
    existing.email = verified.email;
    existing.role = verified.role;
    return existing;
  }
  userProfiles.set(verified.uid, verified);
  return verified;
}

function getOrCreateEdgeWallet(userId: number) {
  let entry = userWallets.get(userId);
  if (!entry) {
    entry = {
      wallet: {
        id: userId,
        userId,
        balanceEgp: 0,
        updatedAt: new Date().toISOString(),
      },
      transactions: [],
    };
    userWallets.set(userId, entry);
  }
  return entry;
}

function getSeededNotesForModel(model: BvModelRecord): BvNoteRecord[] {
  const existing = modelNotesMap.get(model.id);
  if (existing && existing.length > 0) return existing;

  const brand = catalog.brands.find((b) => b.id === model.brandId);
  const { displayName, modelNumber } = extractModelInfo(model.name, model.slug);
  const specs = deriveHardwareSpecs(
    brand?.slug || 'samsung',
    model.chipset,
    model.year,
    modelNumber
  );

  const seeded: BvNoteRecord[] = [
    {
      id: model.id * 10 + 1,
      modelId: model.id,
      userId: null,
      authorName: 'م. أحمد الشافعي',
      authorRole: 'محاضر هارد وير معتمد',
      pinTag: 'PMIC / الباور',
      title: `ممانعة خط التغذية الرئيسي على ${displayName}`,
      content: `عند توقف الجهاز عن الإقلاع بسحبة ثابتة 60mA على الباور سبلاي، افحص خط التغذية المغذي من ${specs.pmic} وتأكد من عدم وجود تسريب في مكثفات خط VPH_PWR بجوار المعالج.`,
      createdAt: nowIso,
    },
    {
      id: model.id * 10 + 2,
      modelId: model.id,
      userId: null,
      authorName: 'م. كريم عبد الرحمن',
      authorRole: 'خبير تشخيص البوردة',
      pinTag: 'الشحن والبيانات',
      title: 'مسار الشحن السريع وخطوط USB D+/D-',
      content: `في أعطال الشحن البطئ أو عدم تعرف الكمبيوتر، راجع مقاومات التوالي على مسار البيانات وفحص منظم ${specs.chargingIc} قبل استبدال فلاتة الشحن.`,
      createdAt: nowIso,
    },
  ];
  modelNotesMap.set(model.id, seeded);
  return seeded;
}

function getEdgeAccessStatus(user: VerifiedEdgeUser | null, viewerKey: string) {
  const today = new Date().toISOString().slice(0, 10);
  const dailyKey = `${viewerKey}:${today}`;
  const viewedSet = dailyViewsByKey.get(dailyKey) ?? new Set<number>();
  const viewedBoardIdsToday = Array.from(viewedSet);
  const usedToday = viewedBoardIdsToday.length;

  const isAdmin = user?.role === 'admin';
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

  if (user) {
    const subs = userSubsMap.get(user.id) ?? [];
    const active = subs.find(
      (s) => s.status === 'active' && new Date(String(s.expiresAt)).getTime() > Date.now()
    );
    if (active) {
      const diff = new Date(String(active.expiresAt)).getTime() - Date.now();
      activeSubscription = {
        id: Number(active.id),
        planCode: String(active.planCode),
        planName: String(active.planName),
        priceEgp: Number(active.priceEgp),
        paymentMethod: String(active.paymentMethod),
        paymentReference: String(active.paymentReference),
        status: String(active.status),
        startsAt: String(active.startsAt),
        expiresAt: String(active.expiresAt),
        daysRemaining: Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24))),
      };
    }
    creditsBalance = userCreditsMap.get(user.id) ?? 0;
    unlockedModelIds = (userModelUnlocksMap.get(user.id) ?? []).map((u) => u.modelId);
  }

  const hasUnlimitedDaily = isAdmin || Boolean(activeSubscription);

  return {
    isAuthenticated: Boolean(user),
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
    dailyKey,
  };
}

function buildEdgeConnectivityDoc(board: BvBoardRecord, model: BvModelRecord, brand: BrandRecord): BoardviewDocument {
  if (board.boardJson) {
    try {
      const parsed = JSON.parse(board.boardJson) as BoardviewDocument;
      if (parsed && Array.isArray(parsed.components)) {
        return parsed;
      }
    } catch {
      // fall through to seed generator
    }
  }
  const info = extractModelInfo(model.name, model.slug);
  const isA12 = brand.slug === 'samsung' && model.slug === 'galaxy-a12';
  const isIphone11Pro = brand.slug === 'apple' && model.slug === 'iphone-11-pro';
  if (isIphone11Pro) {
    return buildConnectivityDocumentFromSeed({
      boardId: board.id,
      brandName: brand.nameEn || brand.name,
      brandSlug: brand.slug,
      modelName: info.displayName,
      modelSlug: model.slug,
      boardVersion: board.boardVersion,
      payload: buildIphone11ProConnectivityPayload(),
      schematicBlocks: [],
    });
  }
  return buildConnectivityDocumentFromSeed({
    boardId: board.id,
    brandName: brand.nameEn || brand.name,
    brandSlug: brand.slug,
    modelName: info.displayName,
    modelSlug: model.slug,
    boardVersion: board.boardVersion,
    ...(isA12
      ? {
          payload: buildA12ConnectivityPayload(),
          schematicBlocks: buildA12SchematicBlocks(),
        }
      : {}),
  });
}

function buildDynamicSitemapXml(origin: string): string {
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

  for (const c of catalog.courses) {
    urls.push({ loc: `${origin}/courses/${c.slug}`, priority: '0.85', changefreq: 'weekly' });
  }
  for (const cat of catalog.storeCategories.filter((c) => c.isActive)) {
    urls.push({ loc: `${origin}/services/${cat.slug}`, priority: '0.8', changefreq: 'weekly' });
  }
  const brandSlugById = new Map(catalog.brands.map((b) => [b.id, b.slug]));
  for (const b of catalog.brands) {
    urls.push({
      loc: `${origin}/boardviews/${b.slug}`,
      priority: '0.9',
      changefreq: 'daily',
      lastmod: today,
    });
  }
  for (const m of catalog.bvModels.filter((m) => m.isPublished)) {
    const bSlug = brandSlugById.get(m.brandId);
    if (!bSlug) continue;
    urls.push({
      loc: `${origin}/boardviews/${bSlug}/${m.slug}`,
      priority: '0.8',
      changefreq: 'weekly',
      lastmod: m.updatedAt.slice(0, 10),
    });
  }

  const escapeXml = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n${
          u.lastmod ? `    <lastmod>${u.lastmod}</lastmod>\n` : ''
        }    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n')}\n</urlset>`;
}

interface EdgeAssetsBinding {
  fetch(request: Request): Promise<Response>;
}

interface EdgeCatalogInputField {
  name: string;
  type: string;
  required?: boolean;
  min?: number | string | null;
  max?: number | string | null;
  options?: string[];
}

interface EdgeCatalogService extends CatalogServiceSpec {
  id: number;
  section_id: number;
  name: string;
  price_egp: number;
  price_egp_form_total: number;
  price_usd: number;
  delivery_time?: string | null;
  input_fields: EdgeCatalogInputField[];
}

interface EdgeWorkerEnv {
  DB?: D1Database;
  ADMIN_SETUP_TOKEN?: string;
  APP_URL?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
}

interface EdgeWorkerCtx {
  waitUntil?(promise: Promise<unknown>): void;
}

async function requireEdgePermission(
  env: EdgeWorkerEnv | undefined,
  d1User: AuthUserRecord | null,
  allowedKeys: string[]
): Promise<{ ok: true } | { ok: false; response: Response }> {
  let lastFail: { ok: false; response: Response } | null = null;
  for (const key of allowedKeys) {
    const res = await requirePermission(env, d1User, key);
    if (res.ok) return { ok: true };
    lastFail = res;
  }
  return lastFail!;
}

const EDGE_STORE_PAYMENT_METHODS = new Set([
  'vodafone_cash',
  'instapay',
  'fawry',
  'card',
  'wallet',
]);

let edgeCatalogLookup: Map<number, EdgeCatalogService> | null = null;

async function getEdgeCatalogService(
  catalogServiceId: number,
  requestUrl: string,
  assets?: EdgeAssetsBinding
): Promise<EdgeCatalogService | null> {
  if (!edgeCatalogLookup) {
    try {
      const assetReq = new Request(
        new URL('/data/services-catalog.json', requestUrl).toString()
      );
      const res = assets ? await assets.fetch(assetReq) : await fetch(assetReq);
      if (!res.ok) return null;
      const raw = (await res.json()) as { services?: EdgeCatalogService[] };
      const map = new Map<number, EdgeCatalogService>();
      for (const s of raw.services ?? []) {
        if (Number(s.price_egp) > 0) {
          map.set(Number(s.id), s);
        }
      }
      edgeCatalogLookup = map;
    } catch {
      return null;
    }
  }
  return edgeCatalogLookup.get(catalogServiceId) ?? null;
}

export async function handleStandaloneApi(
  request: Request,
  assets?: EdgeAssetsBinding,
  env?: EdgeWorkerEnv,
  ctx?: EdgeWorkerCtx
): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    const isSensitiveRoute =
      path.startsWith('/api/auth/') || path.startsWith('/api/admin/');
    if (isSensitiveRoute) {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        },
      });
    }
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });
  }

  // Board-viewer zoom diagnostics (see src/worker/zoomDiag.ts)
  const zoomDiagResponse = await handleZoomDiag(request, env?.DB);
  if (zoomDiagResponse) {
    return zoomDiagResponse;
  }

  // Accounts, RBAC, Sessions & Audit Log endpoints
  const authApiResponse = await handleAuthApi(request, env);
  if (authApiResponse) {
    return authApiResponse;
  }

  if (path === '/robots.txt' && method === 'GET') {
    return textResponse(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        `Sitemap: ${url.origin}/sitemap.xml`,
      ].join('\n'),
      'text/plain; charset=utf-8'
    );
  }

  if (path === '/sitemap.xml' && method === 'GET') {
    return textResponse(
      buildDynamicSitemapXml(url.origin),
      'application/xml; charset=utf-8'
    );
  }

  // Health check
  if (path === '/api/health' && method === 'GET') {
    return jsonResponse({ ok: true, brand: 'Soft Empire', mode: 'cloudflare-worker' });
  }

  await hydrateCatalogFromD1(env);
  await ensureSeedDevices(env);

  // SVG & Board JSON Assets
  const brandSvgMatch = path.match(/^\/api\/boardviews\/assets\/brand\/([^/]+)$/);
  if (brandSvgMatch && method === 'GET') {
    return textResponse(
      renderBrandSvg(decodeURIComponent(brandSvgMatch[1])),
      'image/svg+xml; charset=utf-8',
      200,
      { 'Cache-Control': 'public, max-age=86400' }
    );
  }

  const modelSvgMatch = path.match(/^\/api\/boardviews\/assets\/model\/([^/]+)\/([^/]+)$/);
  if (modelSvgMatch && method === 'GET') {
    return textResponse(
      renderModelSvg(
        decodeURIComponent(modelSvgMatch[1]),
        decodeURIComponent(modelSvgMatch[2])
      ),
      'image/svg+xml; charset=utf-8',
      200,
      { 'Cache-Control': 'public, max-age=86400' }
    );
  }

  const boardDataMatch = path.match(/^\/api\/boardviews\/data\/([^/]+)\/([^/]+)\/([^/]+)$/);
  if (boardDataMatch && method === 'GET') {
    return jsonResponse({
      brand: decodeURIComponent(boardDataMatch[1]),
      model: decodeURIComponent(boardDataMatch[2]),
      board: decodeURIComponent(boardDataMatch[3]).replace(/\.json$/i, ''),
      layers: ['top', 'bottom', 'rails'],
      railsCount: 42,
      testPointsCount: 18,
      readyForViewer: true,
    });
  }

  // Public Courses
  if (path === '/api/courses' && method === 'GET') {
    const search = (url.searchParams.get('search') || '').trim().toLowerCase();
    const category = url.searchParams.get('category') || 'all';
    const filtered = catalog.courses
      .filter((c) => (category === 'all' ? true : c.category === category))
      .filter((c) =>
        !search
          ? true
          : c.title.toLowerCase().includes(search) ||
            c.shortDesc.toLowerCase().includes(search)
      )
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);

    const data = filtered.map((course) => {
      const courseLessons = catalog.lessons.filter((l) => l.courseId === course.id);
      return {
        ...course,
        lessonsCount: courseLessons.length,
        totalMinutes: courseLessons.reduce((acc, item) => acc + item.durationMinutes, 0),
      };
    });
    return jsonResponse(data);
  }

  const courseSlugMatch = path.match(/^\/api\/courses\/([^/]+)$/);
  if (courseSlugMatch && method === 'GET') {
    const slug = decodeURIComponent(courseSlugMatch[1]);
    const course = catalog.courses.find((c) => c.slug === slug);
    if (!course) {
      return jsonResponse({ error: 'الكورس غير موجود' }, 404);
    }
    const courseLessons = catalog.lessons
      .filter((l) => l.courseId === course.id)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
    return jsonResponse({ ...course, lessons: courseLessons });
  }

  const downloadMatch = path.match(/^\/api\/resources\/download\/(\d+)\/(\d+)$/);
  if (downloadMatch && method === 'GET') {
    const lessonId = Number(downloadMatch[1]);
    const index = Number(downloadMatch[2]);
    const lesson = catalog.lessons.find((l) => l.id === lessonId);
    if (!lesson) return jsonResponse({ error: 'الدرس غير موجود' }, 404);
    let parsed: Array<{ title: string; fileType: string; size: string }> = [];
    try {
      parsed = JSON.parse(lesson.resourcesJson || '[]');
    } catch {
      parsed = [];
    }
    const resource = parsed[index];
    if (!resource) return jsonResponse({ error: 'الملف المرفق غير موجود' }, 404);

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

    return textResponse(content, 'text/plain; charset=utf-8', 200, {
      'Content-Disposition': `attachment; filename="soft-empire-lesson-${lessonId}-file-${index + 1}.txt"`,
    });
  }

  // Public Brands & Servers
  if (path === '/api/brands' && method === 'GET') {
    const gated = await gateCheck('servicePages', request, env);
    if (gated) return gated;
    const sorted = [...catalog.brands].sort(
      (a, b) => a.sortOrder - b.sortOrder || a.id - b.id
    );
    const data = sorted.map((b) => ({
      ...b,
      servicesCount: catalog.serverServices.filter((s) => s.brandId === b.id).length,
    }));
    return jsonResponse(data);
  }

  const brandSlugMatch = path.match(/^\/api\/brands\/([^/]+)$/);
  if (brandSlugMatch && method === 'GET') {
    const gated = await gateCheck('servicePages', request, env);
    if (gated) return gated;
    const slug = decodeURIComponent(brandSlugMatch[1]);
    const brand = catalog.brands.find((b) => b.slug === slug);
    if (!brand) return jsonResponse({ error: 'الماركة غير موجودة' }, 404);
    const services = catalog.serverServices
      .filter((s) => s.brandId === brand.id)
      .sort((a, b) => Number(b.isPopular) - Number(a.isPopular) || a.id - b.id);
    return jsonResponse({ ...brand, services });
  }

  if (path === '/api/servers' && method === 'GET') {
    const gated = await gateCheck('servicePages', request, env);
    if (gated) return gated;
    const brandSlug = url.searchParams.get('brand') || 'all';
    const serviceType = url.searchParams.get('type') || 'all';
    const search = (url.searchParams.get('search') || '').trim().toLowerCase();

    const brandById = new Map(catalog.brands.map((b) => [b.id, b]));
    const brandBySlug = new Map(catalog.brands.map((b) => [b.slug, b]));

    let rows = [...catalog.serverServices];
    if (brandSlug !== 'all') {
      const target = brandBySlug.get(brandSlug);
      if (!target) return jsonResponse([]);
      rows = rows.filter((s) => s.brandId === target.id);
    }
    if (serviceType !== 'all') {
      rows = rows.filter((s) => s.serviceType === serviceType);
    }
    if (search) {
      rows = rows.filter(
        (s) =>
          s.name.toLowerCase().includes(search) ||
          s.description.toLowerCase().includes(search)
      );
    }
    rows.sort((a, b) => Number(b.isPopular) - Number(a.isPopular) || a.id - b.id);

    return jsonResponse(
      rows.map((row) => {
        const brand = brandById.get(row.brandId);
        return {
          ...row,
          brandName: brand?.name ?? '',
          brandNameAr: brand?.nameAr ?? '',
          brandSlug: brand?.slug ?? '',
          brandAccent: brand?.accentColor ?? '#2F6BFF',
        };
      })
    );
  }

  // Contact form
  if (path === '/api/contact' && method === 'POST') {
    const body = await readJsonBody(request);
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const subject = String(body.subject || '').trim();
    const message = String(body.message || '').trim();
    if (!name || !phone || !subject || !message) {
      return jsonResponse(
        { error: 'يرجى استكمال الاسم ورقم الهاتف والموضوع والرسالة' },
        400
      );
    }
    const created = {
      id: nextSeqId(),
      name,
      phone,
      email: body.email ? String(body.email).trim() : '',
      subject,
      message,
      createdAt: new Date().toISOString(),
    };
    contactMessagesList.unshift(created);
    return jsonResponse(created, 201);
  }

  // Public Store Catalog
  if (path === '/api/store/categories' && method === 'GET') {
    const gated = await gateCheck('servicePages', request, env);
    if (gated) return gated;
    const cats = [...catalog.storeCategories].sort(
      (a, b) => a.sortOrder - b.sortOrder || a.id - b.id
    );
    return jsonResponse(
      cats.map((c) => ({
        ...c,
        servicesCount: catalog.storeServices.filter((s) => s.categoryId === c.id).length,
      }))
    );
  }

  if (path === '/api/store/services' && method === 'GET') {
    const gated = await gateCheck('servicePages', request, env);
    if (gated) return gated;
    const categorySlug = url.searchParams.get('category') || 'all';
    const brand = (url.searchParams.get('brand') || 'all').trim().toLowerCase();
    const serviceType = url.searchParams.get('type') || 'all';
    const minPriceRaw = url.searchParams.get('minPrice');
    const maxPriceRaw = url.searchParams.get('maxPrice');
    const minPrice = minPriceRaw !== null && minPriceRaw !== '' ? Number(minPriceRaw) : undefined;
    const maxPrice = maxPriceRaw !== null && maxPriceRaw !== '' ? Number(maxPriceRaw) : undefined;
    const delivery = url.searchParams.get('delivery') || 'all';
    const sort = url.searchParams.get('sort') || 'popular';
    const search = (url.searchParams.get('search') || '').trim().toLowerCase();

    const catBySlug = new Map(catalog.storeCategories.map((c) => [c.slug, c]));
    const catById = new Map(catalog.storeCategories.map((c) => [c.id, c]));

    let rows = [...catalog.storeServices];
    if (categorySlug !== 'all') {
      const cat = catBySlug.get(categorySlug);
      if (!cat) return jsonResponse([]);
      rows = rows.filter((s) => s.categoryId === cat.id);
    }
    if (brand !== 'all') {
      rows = rows.filter((s) => s.brandName.toLowerCase().includes(brand));
    }
    if (serviceType !== 'all') {
      rows = rows.filter((s) => s.serviceType === serviceType);
    }
    if (minPrice !== undefined && !Number.isNaN(minPrice)) {
      rows = rows.filter((s) => s.priceEgp >= minPrice);
    }
    if (maxPrice !== undefined && !Number.isNaN(maxPrice)) {
      rows = rows.filter((s) => s.priceEgp <= maxPrice);
    }
    if (delivery === 'instant') {
      rows = rows.filter((s) => s.deliveryMinutes <= 15);
    } else if (delivery === 'fast') {
      rows = rows.filter((s) => s.deliveryMinutes <= 360);
    }
    if (search) {
      rows = rows.filter(
        (s) =>
          s.name.toLowerCase().includes(search) ||
          s.shortDesc.toLowerCase().includes(search) ||
          s.brandName.toLowerCase().includes(search)
      );
    }

    rows.sort((a, b) => {
      if (sort === 'cheapest') return a.priceEgp - b.priceEgp || a.id - b.id;
      if (sort === 'fastest') return a.deliveryMinutes - b.deliveryMinutes || a.id - b.id;
      return Number(b.isPopular) - Number(a.isPopular) || a.id - b.id;
    });

    return jsonResponse(
      rows.map((row) => {
        const cat = catById.get(row.categoryId);
        return {
          ...row,
          categorySlug: cat?.slug ?? '',
          categoryName: cat?.name ?? '',
        };
      })
    );
  }

  const storeServiceMatch = path.match(/^\/api\/store\/services\/(\d+)$/);
  if (storeServiceMatch && method === 'GET') {
    const gated = await gateCheck('servicePages', request, env);
    if (gated) return gated;
    const id = Number(storeServiceMatch[1]);
    const service = catalog.storeServices.find((s) => s.id === id);
    if (!service) return jsonResponse({ error: 'الخدمة غير موجودة' }, 404);
    const cat = catalog.storeCategories.find((c) => c.id === service.categoryId);
    return jsonResponse({
      ...service,
      categorySlug: cat?.slug ?? '',
      categoryName: cat?.name ?? '',
    });
  }

  // Boardviews Public Catalog Routes
  if (path === '/api/boardviews/plans' && method === 'GET') {
    return jsonResponse({
      plans: BOARDVIEW_PLANS,
      creditPacks: BOARDVIEW_CREDIT_PACKS,
      paymentMethods: ALLOWED_PAYMENT_METHODS,
    });
  }

  if (path === '/api/boardviews/brands' && method === 'GET') {
    const publishedModels = catalog.bvModels.filter((m) => m.isPublished);
    const sorted = [...catalog.brands].sort(
      (a, b) => a.sortOrder - b.sortOrder || a.id - b.id
    );
    return jsonResponse(
      sorted.map((brand) => {
        const brandModels = publishedModels.filter((m) => m.brandId === brand.id);
        const totalBoards = brandModels.reduce((sum, m) => sum + m.boardsCount, 0);
        return {
          ...brand,
          modelsCount: brandModels.length,
          boardsCount: totalBoards,
        };
      })
    );
  }

  if (path === '/api/boardviews/overview' && method === 'GET') {
    const publishedModels = catalog.bvModels
      .filter((m) => m.isPublished)
      .sort((a, b) => b.year - a.year || b.id - a.id);
    const publishedBoards = catalog.bvBoards
      .filter((b) => b.isPublished && b.status !== 'draft')
      .sort((a, b) => a.id - b.id);

    const brandById = new Map(catalog.brands.map((b) => [b.id, b]));
    const primaryBoardByModelId = new Map<number, BvBoardRecord>();
    for (const board of publishedBoards) {
      if (!primaryBoardByModelId.has(board.modelId)) {
        primaryBoardByModelId.set(board.modelId, board);
      }
    }

    const enrichedBrands = catalog.brands
      .map((brand) => {
        const brandModels = publishedModels.filter((m) => m.brandId === brand.id);
        const totalBoards = brandModels.reduce((sum, m) => sum + m.boardsCount, 0);
        return {
          ...brand,
          modelsCount: brandModels.length,
          boardsCount: totalBoards,
          isEgyptPopular: EGYPT_POPULAR_SLUGS.includes(brand.slug),
        };
      })
      .sort((a, b) => {
        const aPop = EGYPT_POPULAR_SLUGS.indexOf(a.slug);
        const bPop = EGYPT_POPULAR_SLUGS.indexOf(b.slug);
        if (aPop !== -1 && bPop !== -1) return aPop - bPop;
        if (aPop !== -1) return -1;
        if (bPop !== -1) return 1;
        return a.sortOrder - b.sortOrder;
      });

    const formatModelCard = (m: BvModelRecord, baseScore = 0) => {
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
        viewsCount: baseScore,
      };
    };

    const latestModels = publishedModels.slice(0, 10).map((m) => formatModelCard(m));
    const mostViewedModels = [...publishedModels]
      .sort((a, b) => {
        const aFeat = FEATURED_REPAIR_SLUGS.indexOf(a.slug);
        const bFeat = FEATURED_REPAIR_SLUGS.indexOf(b.slug);
        const aScore = (aFeat !== -1 ? 100 - aFeat * 5 : 0) + a.year;
        const bScore = (bFeat !== -1 ? 100 - bFeat * 5 : 0) + b.year;
        return bScore - aScore;
      })
      .slice(0, 8)
      .map((m, idx) => formatModelCard(m, Math.max(120, 480 - idx * 42)));

    return jsonResponse({
      stats: {
        brandsCount: enrichedBrands.length,
        modelsCount: publishedModels.length,
        boardsCount: publishedBoards.length,
      },
      brands: enrichedBrands,
      latestModels,
      mostViewedModels,
    });
  }

  if (path === '/api/boardviews/search' && method === 'GET') {
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    if (!q) return jsonResponse({ brands: [], models: [] });

    const publishedModels = catalog.bvModels.filter((m) => m.isPublished);
    const brandMap = new Map(catalog.brands.map((b) => [b.id, b]));

    const matchedBrands = catalog.brands
      .filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.nameAr.toLowerCase().includes(q) ||
          b.nameEn.toLowerCase().includes(q) ||
          b.slug.toLowerCase().includes(q)
      )
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .slice(0, 5)
      .map((b) => ({
        ...b,
        modelsCount: publishedModels.filter((m) => m.brandId === b.id).length,
      }));

    const matchedModels = publishedModels
      .filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.series.toLowerCase().includes(q) ||
          m.chipset.toLowerCase().includes(q) ||
          m.slug.toLowerCase().includes(q)
      )
      .sort((a, b) => b.year - a.year || a.name.localeCompare(b.name, 'en'))
      .slice(0, 8)
      .map((m) => {
        const brand = brandMap.get(m.brandId);
        return {
          ...m,
          brandSlug: brand?.slug ?? '',
          brandNameAr: brand?.nameAr ?? '',
          brandNameEn: brand?.nameEn || brand?.name || '',
          brandAccent: brand?.accentColor ?? '#2F6BFF',
        };
      });

    return jsonResponse({ brands: matchedBrands, models: matchedModels });
  }

  const bvBrandModelsMatch = path.match(/^\/api\/boardviews\/brands\/([^/]+)\/models$/);
  if (bvBrandModelsMatch && method === 'GET') {
    const brandSlug = decodeURIComponent(bvBrandModelsMatch[1]).trim().toLowerCase();
    const brand = catalog.brands.find((b) => b.slug === brandSlug);
    if (!brand) return jsonResponse({ error: 'الماركة غير موجودة' }, 404);

    const search = (url.searchParams.get('search') || '').trim().toLowerCase();
    const series = url.searchParams.get('series') || 'all';
    const chipset = url.searchParams.get('chipset') || 'all';
    const sortMode = url.searchParams.get('sort') || 'latest';
    const yearParam = url.searchParams.get('year');
    const year =
      yearParam && yearParam !== '' && yearParam !== 'all' ? Number(yearParam) : undefined;

    const allBrandModels = catalog.bvModels
      .filter((m) => m.brandId === brand.id && m.isPublished)
      .sort((a, b) => b.year - a.year || a.name.localeCompare(b.name, 'en'));

    const publishedBoards = catalog.bvBoards
      .filter((b) => b.isPublished && b.status !== 'draft')
      .sort((a, b) => a.id - b.id);
    const boardByModelId = new Map<number, BvBoardRecord>();
    for (const b of publishedBoards) {
      if (!boardByModelId.has(b.modelId)) boardByModelId.set(b.modelId, b);
    }

    const seriesOptions = Array.from(new Set(allBrandModels.map((m) => m.series)));
    const yearOptions = Array.from(new Set(allBrandModels.map((m) => m.year))).sort(
      (a, b) => b - a
    );
    const chipsetOptions = Array.from(new Set(allBrandModels.map((m) => m.chipset))).sort();

    const filtered = allBrandModels
      .filter((m) => (series === 'all' ? true : m.series === series))
      .filter((m) => (year && Number.isInteger(year) ? m.year === year : true))
      .filter((m) => (chipset === 'all' ? true : m.chipset === chipset))
      .map((m, idx) => {
        const { displayName, modelNumber } = extractModelInfo(m.name, m.slug);
        const primaryBoard = boardByModelId.get(m.id);
        const featIdx = FEATURED_REPAIR_SLUGS.indexOf(m.slug);
        const baseViews =
          (featIdx !== -1 ? 420 - featIdx * 35 : 180 - idx * 8) + (m.year % 100);
        return {
          ...m,
          displayName,
          modelNumber,
          accessLevel: primaryBoard?.accessLevel ?? 'free',
          primaryBoardId: primaryBoard?.id ?? null,
          viewsCount: Math.max(45, baseViews),
        };
      })
      .filter((m) => {
        if (!search) return true;
        return (
          m.name.toLowerCase().includes(search) ||
          m.displayName.toLowerCase().includes(search) ||
          m.modelNumber.toLowerCase().includes(search) ||
          m.chipset.toLowerCase().includes(search) ||
          m.series.toLowerCase().includes(search)
        );
      });

    filtered.sort((a, b) => {
      if (sortMode === 'alpha') return a.displayName.localeCompare(b.displayName, 'en');
      if (sortMode === 'popular') return b.viewsCount - a.viewsCount || b.year - a.year;
      return b.year - a.year || a.displayName.localeCompare(b.displayName, 'en');
    });

    return jsonResponse({
      brand,
      models: filtered,
      totalModelsCount: allBrandModels.length,
      seriesOptions,
      yearOptions,
      chipsetOptions,
    });
  }

  // Model Detail (must not collide with /brands/:brand/models)
  const bvModelDetailMatch = path.match(/^\/api\/boardviews\/brands\/([^/]+)\/([^/]+)$/);
  if (bvModelDetailMatch && method === 'GET') {
    const brandSlug = decodeURIComponent(bvModelDetailMatch[1]).trim().toLowerCase();
    const modelSlug = decodeURIComponent(bvModelDetailMatch[2]).trim().toLowerCase();
    const brand = catalog.brands.find((b) => b.slug === brandSlug);
    if (!brand) return jsonResponse({ error: 'الموديل غير موجود' }, 404);

    const brandModels = catalog.bvModels
      .filter((m) => m.brandId === brand.id && m.isPublished)
      .sort((a, b) => b.year - a.year || a.name.localeCompare(b.name, 'en'));

    const currentIdx = brandModels.findIndex((m) => m.slug === modelSlug);
    if (currentIdx === -1) return jsonResponse({ error: 'الموديل غير موجود' }, 404);

    const model = brandModels[currentIdx];
    const { displayName, modelNumber } = extractModelInfo(model.name, model.slug);
    const specs = deriveHardwareSpecs(brand.slug, model.chipset, model.year, modelNumber);

    const prevRaw = currentIdx > 0 ? brandModels[currentIdx - 1] : null;
    const nextRaw =
      currentIdx < brandModels.length - 1 ? brandModels[currentIdx + 1] : null;

    const prevModel = prevRaw
      ? { slug: prevRaw.slug, ...extractModelInfo(prevRaw.name, prevRaw.slug), year: prevRaw.year }
      : null;
    const nextModel = nextRaw
      ? { slug: nextRaw.slug, ...extractModelInfo(nextRaw.name, nextRaw.slug), year: nextRaw.year }
      : null;

    const modelBoards = catalog.bvBoards
      .filter((b) => b.modelId === model.id && b.isPublished && b.status !== 'draft')
      .sort((a, b) => a.id - b.id)
      .map((b, idx) => {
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
          id: b.id,
          modelId: b.modelId,
          boardVersion: b.boardVersion,
          sideViews: b.sideViews,
          status: b.status,
          accessLevel: b.accessLevel,
          dataUrl: b.dataUrl,
          updatedAt: b.updatedAt,
          availableViews,
          dataSize: `${sizeMb.toFixed(1)} MB`,
          lastUpdated: `${model.year >= 2024 ? '2025-02' : '2024-11'}-${String(
            10 + ((model.id + idx * 3) % 18)
          )}`,
        };
      });

    const notes = getSeededNotesForModel(model);

    const publishedBoards = catalog.bvBoards.filter((b) => b.isPublished && b.status !== 'draft');
    const boardByModelId = new Map<number, BvBoardRecord>();
    for (const b of publishedBoards) {
      if (!boardByModelId.has(b.modelId)) boardByModelId.set(b.modelId, b);
    }

    const relatedModels = brandModels
      .filter((m) => m.id !== model.id)
      .sort((a, b) => {
        const aSame = a.series === model.series ? 1 : 0;
        const bSame = b.series === model.series ? 1 : 0;
        return bSame - aSame || b.year - a.year;
      })
      .slice(0, 6)
      .map((m) => {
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

    return jsonResponse({
      brand,
      model: {
        ...model,
        displayName,
        modelNumber,
        ...specs,
      },
      boards: modelBoards,
      notes,
      prevModel,
      nextModel,
      relatedModels,
    });
  }

  // Device Circuits & Circuit Sections
  const deviceCircuitsMatch = path.match(/^\/api\/boardviews\/devices\/(\d+)\/circuits$/);
  if (deviceCircuitsMatch && method === 'GET') {
    const boardId = Number(deviceCircuitsMatch[1]);
    const board = catalog.bvBoards.find((b) => b.id === boardId && b.isPublished && b.status !== 'draft');
    if (!board) return jsonResponse({ error: 'الجهاز أو اللوحة غير موجودة' }, 404);
    const model = catalog.bvModels.find((m) => m.id === board.modelId);
    const brand = model ? catalog.brands.find((b) => b.id === model.brandId) : undefined;
    if (!model || !brand) return jsonResponse({ error: 'الجهاز أو اللوحة غير موجودة' }, 404);

    const doc = buildEdgeConnectivityDoc(board, model, brand);
    const info = extractModelInfo(model.name, model.slug);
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

    return jsonResponse({
      board: {
        id: board.id,
        modelId: board.modelId,
        boardVersion: board.boardVersion,
        accessLevel: board.accessLevel,
        status: board.status,
      },
      model: {
        id: model.id,
        name: model.name,
        displayName: info.displayName,
        modelNumber: info.modelNumber,
        slug: model.slug,
        chipset: model.chipset,
        year: model.year,
        imageUrl: model.imageUrl,
      },
      brand: {
        id: brand.id,
        slug: brand.slug,
        name: brand.name,
        nameAr: brand.nameAr,
        nameEn: brand.nameEn || brand.name,
        accentColor: brand.accentColor,
      },
      circuits: [...circuitsList].sort((a, b) => a.sortOrder - b.sortOrder),
      totalComponentsCount: doc.components.length,
    });
  }

  const circuitSectionsMatch = path.match(/^\/api\/boardviews\/devices\/(\d+)\/circuits\/([^/]+)$/);
  if (circuitSectionsMatch && method === 'GET') {
    const boardId = Number(circuitSectionsMatch[1]);
    const circuitSlug = decodeURIComponent(circuitSectionsMatch[2]).trim().toLowerCase();
    const board = catalog.bvBoards.find((b) => b.id === boardId && b.isPublished && b.status !== 'draft');
    if (!board) return jsonResponse({ error: 'الدائرة المطلوبة غير موجودة' }, 404);
    const model = catalog.bvModels.find((m) => m.id === board.modelId);
    const brand = model ? catalog.brands.find((b) => b.id === model.brandId) : undefined;
    if (!model || !brand) return jsonResponse({ error: 'الدائرة المطلوبة غير موجودة' }, 404);

    const doc = buildEdgeConnectivityDoc(board, model, brand);
    const info = extractModelInfo(model.name, model.slug);
    const circuit = (doc.circuits ?? []).find((c) => c.slug === circuitSlug);
    if (!circuit) return jsonResponse({ error: 'الدائرة المطلوبة غير موجودة' }, 404);

    const matchingSections = (doc.sections ?? [])
      .filter((s) => s.circuitSlug === circuitSlug)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const sectionCards: CircuitSectionCard[] = matchingSections.map((sec) => {
      const secComps = doc.components.filter(
        (c) => c.sectionSlug === sec.slug || String(c.sectionId) === String(sec.id)
      );
      const keyComps = secComps
        .filter(
          (c) =>
            c.isKey ||
            c.kind === 'ic' ||
            c.kind === 'bga' ||
            c.kind === 'connector' ||
            c.kind === 'inductor'
        )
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
          for (const l of computeOrthogonalNetTraces(pts)) {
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

    return jsonResponse({
      board: {
        id: board.id,
        boardVersion: board.boardVersion,
        accessLevel: board.accessLevel,
      },
      model: {
        id: model.id,
        displayName: info.displayName,
        modelNumber: info.modelNumber,
        slug: model.slug,
        chipset: model.chipset,
      },
      brand: {
        slug: brand.slug,
        nameAr: brand.nameAr,
        nameEn: brand.nameEn || brand.name,
        accentColor: brand.accentColor,
      },
      circuit,
      sections: sectionCards,
    });
  }

  // Verify user auth if provided (D1 session cookie first, then optional Firebase Bearer fallback)
  const d1Session = await authenticateD1Session(request, env);
  const d1User: AuthUserRecord | null = d1Session ? d1Session.user : null;
  let currentUser: VerifiedEdgeUser | null = null;
  if (d1User) {
    currentUser = getOrSyncEdgeUser({
      id: toNumericBridgeId(d1User.id),
      uid: `d1:${d1User.id}`,
      email: d1User.email,
      displayName: d1User.name,
      phone: '',
      role: d1User.role === 'admin' ? 'admin' : 'student',
      createdAt: new Date().toISOString(),
    });
  } else {
    const verifiedUser = await verifyFirebaseBearerToken(
      request.headers.get('authorization')
    );
    currentUser = verifiedUser ? getOrSyncEdgeUser(verifiedUser) : null;
  }
  const viewerKey = getViewerKey(request, currentUser);

  // Access status
  if (path === '/api/boardviews/access-status' && method === 'GET') {
    const status = getEdgeAccessStatus(currentUser, viewerKey);
    return jsonResponse({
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
  }

  // Single Board Viewer Detail
  const boardSlugId = resolveBoardIdFromSlugPath(path);
  const boardDetailMatch = boardSlugId
    ? ([path, boardSlugId] as unknown as RegExpMatchArray)
    : path.match(/^\/api\/boardviews\/boards\/(\d+)$/);
  if (boardDetailMatch && method === 'GET') {
    const boardId = Number(boardDetailMatch[1]);
    const isAdmin = currentUser?.role === 'admin';
    const board = catalog.bvBoards.find(
      (b) => b.id === boardId && (isAdmin || (b.isPublished && b.status !== 'draft'))
    );
    if (!board) return jsonResponse({ error: 'المخطط غير موجود' }, 404);
    const model = catalog.bvModels.find((m) => m.id === board.modelId);
    if (!model) return jsonResponse({ error: 'المخطط غير موجود' }, 404);
    const brand = catalog.brands.find((b) => b.id === model.brandId) ?? null;

    const status = getEdgeAccessStatus(currentUser, viewerKey);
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

    const level = (board.accessLevel || 'free').toLowerCase();
    const subCode = status.activeSubscription?.planCode;
    const hasModelUnlock = status.unlockedModelIds.includes(model.id);
    const subCovers =
      status.isAdmin ||
      subCode === 'yearly_vip' ||
      (subCode === 'monthly_pro' && (level === 'free' || level === 'pro'));

    if (!subCovers && !hasModelUnlock) {
      if (level === 'free') {
        const alreadyViewed = status.viewedBoardIdsToday.includes(board.id);
        if (!alreadyViewed && status.usedToday >= FREE_DAILY_VIEW_LIMIT) {
          return jsonResponse(
            {
              error: `وصلت إلى الحد اليومي المجاني (${FREE_DAILY_VIEW_LIMIT} مخططات يومياً). اشترك في باقة Pro أو VIP للمشاهدة بلا حدود.`,
              code: 'DAILY_LIMIT_REACHED',
              requiredLevel: 'pro',
              modelId: model.id,
              boardVersion: board.boardVersion,
              accessStatus: publicStatus,
            },
            403
          );
        }
        const recordUsage = url.searchParams.get('consume') !== '0';
        if (!alreadyViewed && recordUsage) {
          const set = dailyViewsByKey.get(status.dailyKey) ?? new Set<number>();
          set.add(board.id);
          dailyViewsByKey.set(status.dailyKey, set);
          publicStatus.usedToday = set.size;
          publicStatus.remainingToday = Math.max(0, FREE_DAILY_VIEW_LIMIT - set.size);
        }
      } else {
        return jsonResponse(
          {
            error:
              level === 'vip'
                ? 'هذا المخطط مخصص لمشتركي باقة VIP السنوية، أو يمكنك فتح الموديل بشكل دائم باستخدام 1 رصيد موديلات.'
                : 'هذا المخطط متاح لمشتركي باقة Pro / VIP، أو يمكنك فتح الموديل بشكل دائم باستخدام 1 رصيد موديلات.',
            code: 'PAYWALL_REQUIRED',
            requiredLevel: level,
            modelId: model.id,
            boardVersion: board.boardVersion,
            accessStatus: publicStatus,
          },
          403
        );
      }
    }

    const siblingBoards = catalog.bvBoards
      .filter((b) => b.modelId === model.id && (isAdmin || b.isPublished))
      .sort((a, b) => a.id - b.id)
      .map((b) => ({
        id: b.id,
        modelId: b.modelId,
        boardVersion: b.boardVersion,
        sideViews: b.sideViews,
        status: b.status,
        accessLevel: b.accessLevel,
        dataUrl: b.dataUrl,
      }));

    const connectivityDoc = brand ? buildEdgeConnectivityDoc(board, model, brand) : null;

    return jsonResponse({
      board,
      model,
      brand,
      siblingBoards,
      connectivityDoc,
      accessStatus: publicStatus,
    });
  }

  // Guest Checkout & Public Order Tracking (No Authentication Required)
  if (path === '/api/orders' && method === 'POST') {
    const body = await readJsonBody(request);
    const serviceId = Number(body.serviceId);
    if (!Number.isInteger(serviceId) || serviceId <= 0) {
      return jsonResponse({ error: 'معرف الخدمة غير صالح.' }, 400);
    }

    const serviceSpec = await getEdgeCatalogService(serviceId, request.url, assets);
    if (!serviceSpec) {
      return jsonResponse({ error: 'الخدمة غير موجودة أو غير متاحة حالياً.' }, 404);
    }

    const validation = validateAndNormalizeGuestOrderInput(body, serviceSpec);
    if (validation.ok === false) {
      return jsonResponse({ error: validation.error }, validation.status);
    }
    const { data } = validation;

    const clientIp =
      request.headers.get('cf-connecting-ip') ||
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      'unknown';

    const nowMs = Date.now();
    const oneHourAgoMs = nowMs - 60 * 60 * 1000;
    if (clientIp !== 'unknown') {
      const recentHits = (guestOrderIpTimestamps.get(clientIp) ?? []).filter(
        (ts) => ts >= oneHourAgoMs
      );
      if (recentHits.length >= 5) {
        guestOrderIpTimestamps.set(clientIp, recentHits);
        return jsonResponse(
          {
            error:
              'تم الوصول للحد الأقصى للطلبات من هذا الاتصال (5 طلبات في الساعة). حاول لاحقاً.',
          },
          429
        );
      }
      recentHits.push(nowMs);
      guestOrderIpTimestamps.set(clientIp, recentHits);
    }

    let openCount = 0;
    const tenMinutesAgoMs = nowMs - 10 * 60 * 1000;
    for (const existing of guestOrdersByRef.values()) {
      if (
        existing.whatsapp === data.whatsapp &&
        (existing.status === 'awaiting_transfer' || existing.status === 'awaiting_review')
      ) {
        openCount += 1;
      }
      if (
        existing.service.id === serviceId &&
        existing.whatsapp === data.whatsapp &&
        existing.transferReference === data.transferReference &&
        new Date(existing.createdAt).getTime() >= tenMinutesAgoMs
      ) {
        return jsonResponse(
          {
            error: `تم إرسال نفس الطلب بالفعل برقم ${existing.ref} خلال الدقائق الماضية.`,
          },
          409
        );
      }
    }

    if (openCount >= 3) {
      return jsonResponse(
        {
          error:
            'لديك 3 طلبات مفتوحة بالفعل قيد المراجعة على هذا الرقم. يرجى انتظار مراجعتها أولاً.',
        },
        429
      );
    }

    let ref = generateRandomOrderRef();
    for (let attempt = 0; attempt < 5 && guestOrdersByRef.has(ref); attempt += 1) {
      ref = generateRandomOrderRef();
    }
    const lookupToken = generateLookupToken();
    const nowIso = new Date(nowMs).toISOString();
    const initialStatus: GuestOrderStatus = 'awaiting_review';
    const record: GuestOrderRecord = {
      ref,
      lookupToken,
      createdAt: nowIso,
      updatedAt: nowIso,
      status: initialStatus,
      statusHistory: [
        {
          status: initialStatus,
          note: 'تم تسجيل الطلب واستلام بيانات التحويل',
          at: nowIso,
        },
      ],
      service: data.serviceMeta,
      qty: data.qty,
      total: data.total,
      method: data.method,
      methodAccount: data.methodAccount,
      fields: data.fields,
      whatsapp: data.whatsapp,
      transferReference: data.transferReference,
      transferSubmittedAt: nowIso,
      notes: '',
      clientIp,
    };

    guestOrdersByRef.set(ref, record);

    const telegramPromise = sendTelegramOrderNotification(record, {
      botToken: env?.TELEGRAM_BOT_TOKEN,
      chatId: env?.TELEGRAM_CHAT_ID,
    });
    if (ctx?.waitUntil) {
      ctx.waitUntil(telegramPromise);
    } else {
      void telegramPromise;
    }

    return jsonResponse(
      {
        ref: record.ref,
        lookupToken: record.lookupToken,
        status: record.status,
        statusLabel: GUEST_ORDER_STATUS_LABELS[record.status],
        serviceTitle: record.service.title,
        qty: record.qty,
        total: record.total,
        method: record.method,
        methodAccount: record.methodAccount,
        whatsappMasked: maskEgyptianWhatsapp(record.whatsapp),
        createdAt: record.createdAt,
      },
      201
    );
  }

  if (path === '/api/orders/lookup' && method === 'POST') {
    const body = await readJsonBody(request);
    const ref = String(body.ref || '').trim().toUpperCase();
    const normalizedWhatsapp = normalizeEgyptianWhatsappE164(
      String(body.whatsapp || '')
    );
    if (!ref || !normalizedWhatsapp) {
      return jsonResponse({ error: 'مفيش طلب بالبيانات دي' }, 404);
    }
    const order = guestOrdersByRef.get(ref);
    if (!order || order.whatsapp !== normalizedWhatsapp) {
      return jsonResponse({ error: 'مفيش طلب بالبيانات دي' }, 404);
    }
    return jsonResponse(serializeGuestOrderForPublicLookup(order));
  }

  const guestOrderGetMatch = path.match(/^\/api\/orders\/([^/]+)$/);
  if (guestOrderGetMatch && method === 'GET') {
    const ref = decodeURIComponent(guestOrderGetMatch[1]).trim().toUpperCase();
    const token = (url.searchParams.get('k') || '').trim();
    const order = guestOrdersByRef.get(ref);
    if (!order || !timingSafeEqualStr(order.lookupToken, token)) {
      return jsonResponse({ error: 'الطلب غير موجود' }, 404);
    }
    return jsonResponse(serializeGuestOrderForPolling(order));
  }

  // Require Authentication below this line
  if (!currentUser) {
    return jsonResponse({ error: 'يرجى تسجيل الدخول للمتابعة' }, 401);
  }

  // Enforce Origin match for cookie-authenticated mutating requests
  if (
    d1User &&
    method !== 'GET' &&
    method !== 'HEAD' &&
    !verifySameOrigin(request, env)
  ) {
    return jsonResponse(
      { error: 'طلب غير مصرح به: مصدر الطلب غير مطابق للموقع' },
      403
    );
  }

  // Auth User Profile & Student Dashboard
  if (path === '/api/me' && method === 'GET') {
    return jsonResponse({ user: currentUser });
  }

  if (path === '/api/me' && method === 'PATCH') {
    const body = await readJsonBody(request);
    if (typeof body.displayName === 'string' && body.displayName.trim()) {
      currentUser.displayName = body.displayName.trim();
    }
    if (typeof body.phone === 'string') {
      currentUser.phone = body.phone.trim();
    }
    return jsonResponse({ user: currentUser });
  }

  if (path === '/api/dashboard' && method === 'GET') {
    const enrolls = userEnrollments.get(currentUser.id) ?? [];
    const progressRows = userProgress.get(currentUser.id) ?? [];
    const courseMap = new Map(catalog.courses.map((c) => [c.id, c]));

    const enrolledCourses = enrolls
      .map((e) => {
        const course = courseMap.get(e.courseId);
        if (!course) return null;
        const cLessons = catalog.lessons.filter((l) => l.courseId === course.id);
        const completedIds = progressRows
          .filter((p) => p.courseId === course.id && p.completed)
          .map((p) => p.lessonId);
        const completedSet = new Set(completedIds);
        const total = cLessons.length;
        const completedCount = cLessons.filter((l) => completedSet.has(l.id)).length;
        return {
          enrollmentId: e.id,
          enrolledAt: e.enrolledAt,
          course,
          totalLessons: total,
          completedLessons: completedCount,
          progressPercent: total > 0 ? Math.round((completedCount / total) * 100) : 0,
          completedLessonIds: completedIds,
        };
      })
      .filter(Boolean);

    return jsonResponse({
      enrolledCourses,
      completedLessonIds: progressRows.filter((p) => p.completed).map((p) => p.lessonId),
    });
  }

  if (path === '/api/enrollments' && method === 'POST') {
    const body = await readJsonBody(request);
    const courseId = Number(body.courseId);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return jsonResponse({ error: 'معرف الكورس غير صالح' }, 400);
    }
    const list = userEnrollments.get(currentUser.id) ?? [];
    let existing = list.find((e) => e.courseId === courseId);
    if (!existing) {
      existing = {
        id: nextSeqId(),
        userId: currentUser.id,
        courseId,
        status: 'active',
        enrolledAt: new Date().toISOString(),
      };
      list.push(existing);
      userEnrollments.set(currentUser.id, list);
    }
    return jsonResponse(existing, 201);
  }

  if (path === '/api/progress' && method === 'POST') {
    const body = await readJsonBody(request);
    const courseId = Number(body.courseId);
    const lessonId = Number(body.lessonId);
    const completed = Boolean(body.completed);
    if (!Number.isInteger(courseId) || !Number.isInteger(lessonId)) {
      return jsonResponse({ error: 'بيانات الدرس غير صالحة' }, 400);
    }
    const list = userProgress.get(currentUser.id) ?? [];
    const idx = list.findIndex((p) => p.lessonId === lessonId);
    const entry = {
      userId: currentUser.id,
      courseId,
      lessonId,
      completed,
      completedAt: new Date().toISOString(),
    };
    if (idx >= 0) list[idx] = entry;
    else list.push(entry);
    userProgress.set(currentUser.id, list);
    return jsonResponse(entry);
  }

  // Store Authenticated Routes
  if (path === '/api/store/wallet' && method === 'GET') {
    return jsonResponse(getOrCreateEdgeWallet(currentUser.id));
  }

  if (path === '/api/store/wallet/topup' && method === 'POST') {
    const body = await readJsonBody(request);
    const amountEgp = Number(body.amountEgp);
    const paymentMethod = String(body.paymentMethod || 'فودافون كاش');
    if (!Number.isInteger(amountEgp) || amountEgp < 50 || amountEgp > 50000) {
      return jsonResponse(
        { error: 'مبلغ الشحن يجب أن يكون بين 50 و 50,000 ج.م' },
        400
      );
    }
    const entry = getOrCreateEdgeWallet(currentUser.id);
    entry.wallet.balanceEgp += amountEgp;
    entry.wallet.updatedAt = new Date().toISOString();
    const tx = {
      id: nextSeqId(),
      walletId: entry.wallet.id,
      userId: currentUser.id,
      type: 'topup',
      amountEgp,
      paymentMethod,
      description: `شحن رصيد المحفظة عبر ${paymentMethod}`,
      status: 'completed',
      createdAt: new Date().toISOString(),
    };
    entry.transactions.unshift(tx);
    return jsonResponse({ wallet: entry.wallet, transaction: tx }, 201);
  }

  if (path === '/api/store/orders' && method === 'GET') {
    return jsonResponse(userOrders.get(currentUser.id) ?? []);
  }

  if (path === '/api/store/orders' && method === 'POST') {
    const body = await readJsonBody(request);
    if (!body.ownershipConfirmed) {
      return jsonResponse(
        { error: 'يجب الموافقة على إقرار ملكية الجهاز أو التفويض.' },
        400
      );
    }

    const paymentMethod = String(body.paymentMethod || 'vodafone_cash');
    if (!EDGE_STORE_PAYMENT_METHODS.has(paymentMethod)) {
      return jsonResponse({ error: 'وسيلة الدفع المختارة غير مدعومة.' }, 400);
    }

    const sanitizedInputs: Record<string, string> = {};
    if (body.inputValues && typeof body.inputValues === 'object') {
      for (const [k, v] of Object.entries(body.inputValues as Record<string, unknown>)) {
        const cleanK = String(k).trim().slice(0, 120);
        const cleanV = String(v ?? '').trim().slice(0, 1000);
        if (cleanK && cleanV) sanitizedInputs[cleanK] = cleanV;
      }
    }

    const catalogServiceId = Number(body.catalogServiceId);
    let orderServiceId: number | null = null;
    let serviceName = '';
    let categorySlug = '';
    let finalPriceEgp = 0;
    let finalPriceUsd = '0';

    if (Number.isInteger(catalogServiceId) && catalogServiceId > 0) {
      const catSrv = await getEdgeCatalogService(
        catalogServiceId,
        request.url,
        assets
      );
      if (!catSrv) {
        return jsonResponse({ error: 'الخدمة المطلوبة غير موجودة.' }, 400);
      }
      for (const field of catSrv.input_fields || []) {
        const val = (sanitizedInputs[field.name] ?? '').trim();
        if (field.required && !val) {
          return jsonResponse(
            { error: `يرجى تعبئة الحقل المطلوب: ${field.name}` },
            400
          );
        }
        if (field.type === 'number' && val !== '') {
          const num = Number(val);
          if (!Number.isFinite(num)) {
            return jsonResponse(
              { error: `القيمة المدخلة في ${field.name} غير صالحة.` },
              400
            );
          }
          if (
            field.min !== null &&
            field.min !== undefined &&
            field.min !== '' &&
            num < Number(field.min)
          ) {
            return jsonResponse(
              { error: `الحد الأدنى لحقل ${field.name} هو ${field.min}.` },
              400
            );
          }
          if (
            field.max !== null &&
            field.max !== undefined &&
            field.max !== '' &&
            num > Number(field.max)
          ) {
            return jsonResponse(
              { error: `الحد الأقصى لحقل ${field.name} هو ${field.max}.` },
              400
            );
          }
        }
      }
      orderServiceId = catSrv.id;
      serviceName = catSrv.name;
      categorySlug = `section-${catSrv.section_id}`;
      finalPriceEgp = Math.max(
        1,
        Math.ceil(Number(catSrv.price_egp_form_total || catSrv.price_egp))
      );
      finalPriceUsd = String(catSrv.price_usd ?? '0');
      sanitizedInputs.catalogServiceId = String(catSrv.id);
    } else {
      const serviceId = Number(body.serviceId);
      const service = catalog.storeServices.find((s) => s.id === serviceId);
      if (!service) return jsonResponse({ error: 'الخدمة المطلوبة غير موجودة.' }, 400);
      if (service.status !== 'available') {
        return jsonResponse({ error: 'هذه الخدمة غير متاحة للطلب حالياً.' }, 400);
      }
      const cat = catalog.storeCategories.find((c) => c.id === service.categoryId);
      finalPriceEgp = service.priceEgp;
      finalPriceUsd = service.priceUsd;
      const pkgLabel = body.selectedPackageLabel
        ? String(body.selectedPackageLabel)
        : undefined;
      if (pkgLabel) {
        try {
          const meta = JSON.parse(service.metadataJson || '{}') as {
            packages?: Array<{ label: string; priceEgp: number; priceUsd: string }>;
          };
          const matched = meta.packages?.find((p) => p.label === pkgLabel);
          if (matched) {
            finalPriceEgp = matched.priceEgp;
            finalPriceUsd = matched.priceUsd;
          }
        } catch {
          // ignore
        }
      }
      orderServiceId = service.id;
      serviceName = pkgLabel ? `${service.name} (${pkgLabel})` : service.name;
      categorySlug = cat?.slug ?? '';
    }

    if (paymentMethod === 'wallet') {
      const entry = getOrCreateEdgeWallet(currentUser.id);
      if (entry.wallet.balanceEgp < finalPriceEgp) {
        return jsonResponse(
          {
            error: `رصيد المحفظة غير كافٍ (${entry.wallet.balanceEgp} ج.م). يرجى شحن المحفظة أو اختيار وسيلة دفع أخرى.`,
          },
          400
        );
      }
      entry.wallet.balanceEgp -= finalPriceEgp;
      entry.transactions.unshift({
        id: nextSeqId(),
        walletId: entry.wallet.id,
        userId: currentUser.id,
        type: 'order_payment',
        amountEgp: -finalPriceEgp,
        paymentMethod: 'wallet',
        description: `دفع طلب خدمة: ${serviceName}`,
        status: 'completed',
        createdAt: new Date().toISOString(),
      });
    }

    const order = {
      id: nextSeqId(),
      orderCode: `MTA-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`,
      userId: currentUser.id,
      serviceId: orderServiceId,
      serviceName,
      categorySlug,
      inputValuesJson: JSON.stringify(sanitizedInputs),
      paymentMethod,
      currency: body.currency === 'USD' ? 'USD' : 'EGP',
      amountEgp: finalPriceEgp,
      amountUsd: finalPriceUsd,
      status: 'pending_review',
      ownershipConfirmed: true,
      adminNotes: '',
      resultOutput: '',
      createdAt: new Date().toISOString(),
    };
    const ordersList = userOrders.get(currentUser.id) ?? [];
    ordersList.unshift(order);
    userOrders.set(currentUser.id, ordersList);
    return jsonResponse(order, 201);
  }

  // Boardviews User Actions (Notes, Favorites, Recent, Subscriptions, Credits)
  const notePostMatch = path.match(/^\/api\/boardviews\/brands\/([^/]+)\/([^/]+)\/notes$/);
  if (notePostMatch && method === 'POST') {
    const brandSlug = decodeURIComponent(notePostMatch[1]).toLowerCase();
    const modelSlug = decodeURIComponent(notePostMatch[2]).toLowerCase();
    const body = await readJsonBody(request);
    const title = String(body.title || '').trim();
    const content = String(body.content || '').trim();
    const pinTag = String(body.pinTag || 'عام').trim();
    if (!title || !content) {
      return jsonResponse({ error: 'يرجى كتابة عنوان الملاحظة وتفاصيلها' }, 400);
    }
    const brand = catalog.brands.find((b) => b.slug === brandSlug);
    const model = brand
      ? catalog.bvModels.find((m) => m.brandId === brand.id && m.slug === modelSlug)
      : undefined;
    if (!model) return jsonResponse({ error: 'الموديل غير موجود' }, 400);

    const existing = getSeededNotesForModel(model);
    const created: BvNoteRecord = {
      id: nextSeqId(),
      modelId: model.id,
      userId: currentUser.id,
      authorName: currentUser.displayName || currentUser.email.split('@')[0] || 'فني صيانة',
      authorRole: currentUser.role === 'admin' ? 'مهندس مشرف' : 'فني صيانة',
      pinTag,
      title,
      content,
      createdAt: new Date().toISOString(),
    };
    modelNotesMap.set(model.id, [created, ...existing]);
    return jsonResponse(created, 201);
  }

  if (path === '/api/boardviews/favorites' && method === 'GET') {
    const list = userFavorites.get(currentUser.id) ?? [];
    const modelMap = new Map(catalog.bvModels.map((m) => [m.id, m]));
    const brandMap = new Map(catalog.brands.map((b) => [b.id, b]));
    return jsonResponse(
      list
        .map((fav) => {
          const model = modelMap.get(fav.modelId);
          if (!model) return null;
          return { ...fav, model, brand: brandMap.get(model.brandId) ?? null };
        })
        .filter(Boolean)
    );
  }

  if (path === '/api/boardviews/favorites' && method === 'POST') {
    const body = await readJsonBody(request);
    const modelId = Number(body.modelId);
    const boardId = body.boardId !== undefined && body.boardId !== null ? Number(body.boardId) : null;
    if (!Number.isInteger(modelId) || modelId <= 0) {
      return jsonResponse({ error: 'معرف الموديل غير صالح' }, 400);
    }
    const list = userFavorites.get(currentUser.id) ?? [];
    const idx = list.findIndex((f) => f.modelId === modelId);
    if (idx >= 0) {
      list.splice(idx, 1);
      userFavorites.set(currentUser.id, list);
      return jsonResponse({ favorited: false, modelId });
    }
    const created = {
      id: nextSeqId(),
      userId: currentUser.id,
      modelId,
      boardId,
      createdAt: new Date().toISOString(),
    };
    list.unshift(created);
    userFavorites.set(currentUser.id, list);
    return jsonResponse({ favorited: true, modelId, favorite: created });
  }

  if (path === '/api/boardviews/recent' && method === 'GET') {
    const list = userRecentViews.get(currentUser.id) ?? [];
    const modelMap = new Map(catalog.bvModels.map((m) => [m.id, m]));
    const brandMap = new Map(catalog.brands.map((b) => [b.id, b]));
    return jsonResponse(
      list
        .map((row) => {
          const model = modelMap.get(row.modelId);
          if (!model) return null;
          return { ...row, model, brand: brandMap.get(model.brandId) ?? null };
        })
        .filter(Boolean)
    );
  }

  if (path === '/api/boardviews/recent' && method === 'POST') {
    const body = await readJsonBody(request);
    const modelId = Number(body.modelId);
    const boardId = body.boardId !== undefined && body.boardId !== null ? Number(body.boardId) : null;
    if (!Number.isInteger(modelId) || modelId <= 0) {
      return jsonResponse({ error: 'معرف الموديل غير صالح' }, 400);
    }
    const list = (userRecentViews.get(currentUser.id) ?? []).filter((r) => r.modelId !== modelId);
    const created = {
      id: nextSeqId(),
      userId: currentUser.id,
      modelId,
      boardId,
      viewedAt: new Date().toISOString(),
    };
    list.unshift(created);
    userRecentViews.set(currentUser.id, list.slice(0, 16));
    return jsonResponse(created, 201);
  }

  if (path === '/api/boardviews/subscribe' && method === 'POST') {
    const body = await readJsonBody(request);
    const planCode = String(body.planCode || '').trim();
    const paymentMethod = String(body.paymentMethod || '').trim();
    const paymentReference = String(body.paymentReference || '').trim();
    if (!isAllowedPaymentMethod(paymentMethod)) {
      return jsonResponse({ error: 'وسيلة الدفع المختارة غير مدعومة' }, 400);
    }
    const plan = BOARDVIEW_PLANS.find((p) => p.code === planCode);
    if (!plan) return jsonResponse({ error: 'خطة الاشتراك المختارة غير صالحة.' }, 400);

    if (paymentMethod === 'wallet') {
      const entry = getOrCreateEdgeWallet(currentUser.id);
      if (entry.wallet.balanceEgp < plan.priceEgp) {
        return jsonResponse({ error: 'رصيد المحفظة غير كافٍ لإتمام هذه العملية.' }, 400);
      }
      entry.wallet.balanceEgp -= plan.priceEgp;
    }

    const startsAt = new Date();
    const expiresAt = new Date(startsAt.getTime() + plan.durationDays * 86400000);
    const subs = (userSubsMap.get(currentUser.id) ?? []).map((s) => ({
      ...s,
      status: s.status === 'active' ? 'replaced' : s.status,
    }));
    const subscription = {
      id: nextSeqId(),
      userId: currentUser.id,
      planCode: plan.code,
      planName: plan.name,
      priceEgp: plan.priceEgp,
      paymentMethod,
      paymentReference:
        paymentReference || `${paymentMethod.toUpperCase()}-${Date.now().toString(36).toUpperCase()}`,
      status: 'active',
      startsAt: startsAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
    };
    subs.unshift(subscription);
    userSubsMap.set(currentUser.id, subs);
    if (plan.bonusCredits > 0) {
      userCreditsMap.set(
        currentUser.id,
        (userCreditsMap.get(currentUser.id) ?? 0) + plan.bonusCredits
      );
    }
    const accessStatus = getEdgeAccessStatus(currentUser, viewerKey);
    return jsonResponse({ subscription, accessStatus }, 201);
  }

  if (path === '/api/boardviews/credits/purchase' && method === 'POST') {
    const body = await readJsonBody(request);
    const packCode = String(body.packCode || '').trim();
    const paymentMethod = String(body.paymentMethod || '').trim();
    const paymentReference = String(body.paymentReference || '').trim();
    if (!isAllowedPaymentMethod(paymentMethod)) {
      return jsonResponse({ error: 'وسيلة الدفع المختارة غير مدعومة' }, 400);
    }
    const pack = BOARDVIEW_CREDIT_PACKS.find((p) => p.code === packCode);
    if (!pack) return jsonResponse({ error: 'باقة الرصيد المختارة غير صالحة.' }, 400);

    if (paymentMethod === 'wallet') {
      const entry = getOrCreateEdgeWallet(currentUser.id);
      if (entry.wallet.balanceEgp < pack.priceEgp) {
        return jsonResponse({ error: 'رصيد المحفظة غير كافٍ لإتمام هذه العملية.' }, 400);
      }
      entry.wallet.balanceEgp -= pack.priceEgp;
    }

    const purchase = {
      id: nextSeqId(),
      userId: currentUser.id,
      packCode: pack.code,
      creditsAdded: pack.credits,
      priceEgp: pack.priceEgp,
      paymentMethod,
      paymentReference:
        paymentReference || `${paymentMethod.toUpperCase()}-${Date.now().toString(36).toUpperCase()}`,
      createdAt: new Date().toISOString(),
    };
    const purchases = userCreditPurchasesMap.get(currentUser.id) ?? [];
    purchases.unshift(purchase);
    userCreditPurchasesMap.set(currentUser.id, purchases);

    const creditsBalance = (userCreditsMap.get(currentUser.id) ?? 0) + pack.credits;
    userCreditsMap.set(currentUser.id, creditsBalance);
    const accessStatus = getEdgeAccessStatus(currentUser, viewerKey);
    return jsonResponse({ purchase, creditsBalance, accessStatus }, 201);
  }

  const unlockMatch = path.match(/^\/api\/boardviews\/models\/(\d+)\/unlock$/);
  if (unlockMatch && method === 'POST') {
    const modelId = Number(unlockMatch[1]);
    const model = catalog.bvModels.find((m) => m.id === modelId);
    if (!model) return jsonResponse({ error: 'الموديل غير موجود.' }, 400);

    const unlocks = userModelUnlocksMap.get(currentUser.id) ?? [];
    const existing = unlocks.find((u) => u.modelId === modelId);
    if (existing) {
      return jsonResponse({
        alreadyUnlocked: true,
        unlock: existing,
        creditsBalance: userCreditsMap.get(currentUser.id) ?? 0,
        accessStatus: getEdgeAccessStatus(currentUser, viewerKey),
      });
    }
    const bal = userCreditsMap.get(currentUser.id) ?? 0;
    if (bal < 1) {
      return jsonResponse(
        {
          error:
            'لا يوجد رصيد موديلات كافٍ. يمكنك شحن باقة رصيد موديلات أو الاشتراك الشهري.',
        },
        400
      );
    }
    userCreditsMap.set(currentUser.id, bal - 1);
    const unlock = {
      id: nextSeqId(),
      modelId,
      creditsSpent: 1,
      unlockedAt: new Date().toISOString(),
    };
    unlocks.unshift(unlock);
    userModelUnlocksMap.set(currentUser.id, unlocks);
    return jsonResponse({
      alreadyUnlocked: false,
      unlock,
      creditsBalance: bal - 1,
      accessStatus: getEdgeAccessStatus(currentUser, viewerKey),
    });
  }

  if (path === '/api/boardviews/dashboard' && method === 'GET') {
    const accessRaw = getEdgeAccessStatus(currentUser, viewerKey);
    const modelMap = new Map(catalog.bvModels.map((m) => [m.id, m]));
    const brandMap = new Map(catalog.brands.map((b) => [b.id, b]));

    const unlockedModels = (userModelUnlocksMap.get(currentUser.id) ?? [])
      .map((u) => {
        const model = modelMap.get(u.modelId);
        if (!model) return null;
        const brand = brandMap.get(model.brandId);
        return {
          ...u,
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

    const favs = (userFavorites.get(currentUser.id) ?? [])
      .map((f) => {
        const m = modelMap.get(f.modelId);
        return m ? { ...f, model: m, brand: brandMap.get(m.brandId) ?? null } : null;
      })
      .filter(Boolean);

    const recents = (userRecentViews.get(currentUser.id) ?? [])
      .map((r) => {
        const m = modelMap.get(r.modelId);
        return m ? { ...r, model: m, brand: brandMap.get(m.brandId) ?? null } : null;
      })
      .filter(Boolean);

    return jsonResponse({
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
      subscriptionHistory: userSubsMap.get(currentUser.id) ?? [],
      creditPurchases: userCreditPurchasesMap.get(currentUser.id) ?? [],
      unlockedModels,
      favorites: favs,
      recentViews: recents,
      savedNotes: [],
    });
  }

  // Admin / Staff Area Endpoints (permission-gated)
  if (path.startsWith('/api/admin/')) {
    if (path === '/api/admin/orders' && method === 'GET') {
      const check = await requireEdgePermission(env, d1User, [
        'orders.view',
        'orders.edit',
      ]);
      if (check.ok === false) return check.response;
      const statusFilter = url.searchParams.get('status') || 'open';
      const list = Array.from(guestOrdersByRef.values())
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .map((r) => ({
          ref: r.ref,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
          status: r.status,
          statusLabel: GUEST_ORDER_STATUS_LABELS[r.status] || r.status,
          statusHistory: r.statusHistory,
          service: r.service,
          qty: r.qty,
          total: r.total,
          method: r.method,
          methodAccount: r.methodAccount,
          fields: r.fields,
          whatsapp: r.whatsapp,
          transferReference: r.transferReference,
          transferSubmittedAt: r.transferSubmittedAt,
          notes: r.notes,
        }));
      const filtered =
        statusFilter === 'open'
          ? list.filter((r) => OPEN_GUEST_ORDER_STATUSES.has(r.status))
          : list;
      return jsonResponse({ orders: filtered });
    }

    const adminOrderStatusMatch = path.match(/^\/api\/admin\/orders\/([^/]+)\/status$/);
    if (adminOrderStatusMatch && method === 'POST') {
      const check = await requireEdgePermission(env, d1User, ['orders.edit']);
      if (check.ok === false) return check.response;

      const ref = decodeURIComponent(adminOrderStatusMatch[1]).trim().toUpperCase();
      const order = guestOrdersByRef.get(ref);
      if (!order) {
        return jsonResponse({ error: 'الطلب غير موجود.' }, 404);
      }
      const body = await readJsonBody(request);
      const nextStatus = String(body.status || '').trim() as GuestOrderStatus;
      const note = String(body.note || '').trim();
      if (!ALLOWED_GUEST_STATUSES.has(nextStatus)) {
        return jsonResponse({ error: 'حالة الطلب غير صالحة.' }, 400);
      }
      if (nextStatus === 'rejected' && !note) {
        return jsonResponse({ error: 'يرجى كتابة سبب الرفض.' }, 400);
      }
      const nowIso = new Date().toISOString();
      const historyItem: GuestOrderStatusHistoryItem = {
        status: nextStatus,
        note: note || GUEST_ORDER_STATUS_LABELS[nextStatus],
        at: nowIso,
        by: d1User?.email || currentUser.email,
      };
      order.status = nextStatus;
      order.updatedAt = nowIso;
      if (note) order.notes = note;
      order.statusHistory = [...order.statusHistory, historyItem];

      if (d1User) {
        await recordAuditLog(env, request, {
          actorUserId: d1User.id,
          actorEmail: d1User.email,
          action: 'order.status_update',
          targetType: 'order',
          targetId: order.ref,
          details: { status: nextStatus, note },
        });
      }

      return jsonResponse({
        order: {
          ref: order.ref,
          createdAt: order.createdAt,
          updatedAt: order.updatedAt,
          status: order.status,
          statusLabel: GUEST_ORDER_STATUS_LABELS[order.status] || order.status,
          statusHistory: order.statusHistory,
          service: order.service,
          qty: order.qty,
          total: order.total,
          method: order.method,
          methodAccount: order.methodAccount,
          fields: order.fields,
          whatsapp: order.whatsapp,
          transferReference: order.transferReference,
          transferSubmittedAt: order.transferSubmittedAt,
          notes: order.notes,
        },
      });
    }

    if (path === '/api/admin/overview' && method === 'GET') {
      const check = await requireEdgePermission(env, d1User, [
        'courses.manage',
        'services.manage',
        'boardviews.manage',
        'servers.manage',
        'videos.manage',
        'maintenance.manage',
        'site_videos.manage',
        'isp_videos.manage',
        'users.manage',
        'messages.view',
      ]);
      if (check.ok === false) return check.response;

      const coursesWithMeta = catalog.courses.map((course) => {
        const cls = catalog.lessons.filter((l) => l.courseId === course.id);
        return {
          ...course,
          lessonsCount: cls.length,
          totalMinutes: cls.reduce((s, x) => s + x.durationMinutes, 0),
        };
      });
      const brandsWithCounts = catalog.brands.map((b) => ({
        ...b,
        servicesCount: catalog.serverServices.filter((s) => s.brandId === b.id).length,
      }));
      const brandById = new Map(catalog.brands.map((b) => [b.id, b]));
      const serversWithBrand = catalog.serverServices.map((s) => {
        const b = brandById.get(s.brandId);
        return {
          ...s,
          brandName: b?.name ?? '',
          brandNameAr: b?.nameAr ?? '',
          brandSlug: b?.slug ?? '',
          brandAccent: b?.accentColor ?? '#2F6BFF',
        };
      });
      return jsonResponse({
        courses: coursesWithMeta,
        lessons: catalog.lessons,
        brands: brandsWithCounts,
        servers: serversWithBrand,
        messages: contactMessagesList,
      });
    }

    if (path === '/api/admin/store/overview' && method === 'GET') {
      const check = await requireEdgePermission(env, d1User, [
        'orders.view',
        'orders.edit',
        'services.manage',
      ]);
      if (check.ok === false) return check.response;

      const cats = catalog.storeCategories.map((c) => ({
        ...c,
        servicesCount: catalog.storeServices.filter((s) => s.categoryId === c.id).length,
      }));
      const catById = new Map(catalog.storeCategories.map((c) => [c.id, c]));
      const services = catalog.storeServices.map((s) => {
        const cat = catById.get(s.categoryId);
        return {
          ...s,
          categorySlug: cat?.slug ?? '',
          categoryName: cat?.name ?? '',
        };
      });
      const allOrders: Array<Record<string, unknown>> = [];
      for (const list of userOrders.values()) allOrders.push(...list);
      return jsonResponse({ categories: cats, services, orders: allOrders });
    }

    if (path === '/api/admin/boardviews/overview' && method === 'GET') {
      const check = await requireEdgePermission(env, d1User, ['boardviews.manage']);
      if (check.ok === false) return check.response;

      const brandMap = new Map(catalog.brands.map((b) => [b.id, b]));
      const modelMap = new Map(catalog.bvModels.map((m) => [m.id, m]));
      const enrichedBrands = catalog.brands.map((b) => {
        const bModels = catalog.bvModels.filter((m) => m.brandId === b.id);
        const bModelIds = new Set(bModels.map((m) => m.id));
        const bBoards = catalog.bvBoards.filter((bd) => bModelIds.has(bd.modelId));
        return { ...b, modelsCount: bModels.length, boardsCount: bBoards.length };
      });
      const enrichedModels = catalog.bvModels.map((m) => {
        const brand = brandMap.get(m.brandId);
        const mBoards = catalog.bvBoards.filter((b) => b.modelId === m.id);
        return {
          ...m,
          brandNameEn: brand?.nameEn || brand?.name || '',
          brandNameAr: brand?.nameAr || '',
          brandSlug: brand?.slug || '',
          actualBoardsCount: mBoards.length,
          viewsCount: 0,
        };
      });
      const enrichedBoards = catalog.bvBoards.map((b) => {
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
      const usersList = Array.from(userProfiles.values());
      const today = new Date();
      const viewsPerDay = [];
      for (let i = 13; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const iso = d.toISOString().slice(0, 10);
        viewsPerDay.push({ date: iso, label: iso.slice(5), views: 0 });
      }
      return jsonResponse({
        dashboard: {
          totals: {
            brandsCount: enrichedBrands.length,
            modelsCount: enrichedModels.length,
            publishedModelsCount: enrichedModels.filter((m) => m.isPublished).length,
            draftModelsCount: enrichedModels.filter((m) => !m.isPublished).length,
            boardsCount: enrichedBoards.length,
            publishedBoardsCount: enrichedBoards.filter((b) => b.isPublished && b.status !== 'draft').length,
            draftBoardsCount: enrichedBoards.filter((b) => !b.isPublished || b.status === 'draft').length,
            totalUsers: usersList.length,
            newUsersLast30Days: usersList.length,
            totalViews: 0,
          },
          mostViewedModels: enrichedModels.slice(0, 8),
          newUsers: usersList.slice(0, 10),
          viewsPerDay,
          recentUploads: enrichedBoards.slice(0, 8),
        },
        brands: enrichedBrands,
        models: enrichedModels,
        boards: enrichedBoards,
        auditLogs: [],
      });
    }

    // Courses CRUD
    if (path === '/api/admin/courses' && method === 'POST') {
      const check = await requireEdgePermission(env, d1User, ['courses.manage']);
      if (check.ok === false) return check.response;
      const body = await readJsonBody(request);
      const slug = String(body.slug || '').trim();
      const title = String(body.title || '').trim();
      const category = String(body.category || '').trim();
      if (!slug || !title || !category) {
        return jsonResponse({ error: 'يرجى إدخال الرابط والعنوان والتصنيف' }, 400);
      }
      if (catalog.courses.some((c) => c.slug.toLowerCase() === slug.toLowerCase())) {
        return jsonResponse({ error: 'هذا الرابط (Slug) مستخدم بالفعل' }, 409);
      }
      const created: CourseRecord = {
        id: nextSeqId(),
        slug,
        title,
        category,
        shortDesc: String(body.shortDesc || '').trim(),
        description: String(body.description || '').trim(),
        duration: String(body.duration || '30 ساعة').trim(),
        level: String(body.level || 'متوسط').trim(),
        price: Math.max(0, Number(body.price) || 0),
        currency: String(body.currency || 'ج.م'),
        instructorName: String(body.instructorName || 'فريق Soft Empire').trim(),
        instructorTitle: String(body.instructorTitle || 'مدرب معتمد').trim(),
        imageUrl: String(
          body.imageUrl || '/src/assets/images/course_software_online_1796497859534.jpg'
        ).trim(),
        isFeatured: body.isFeatured !== false,
        sortOrder: catalog.courses.length + 1,
        createdAt: new Date().toISOString(),
      };
      catalog.courses.push(created);
      await persistCatalogToD1(env);
      if (d1User) {
        await recordAuditLog(env, request, {
          actorUserId: d1User.id,
          actorEmail: d1User.email,
          action: 'course.create',
          targetType: 'course',
          targetId: String(created.id),
          details: { title: created.title },
        });
      }
      return jsonResponse(created, 201);
    }

    const adminCourseMatch = path.match(/^\/api\/admin\/courses\/(\d+)$/);
    if (adminCourseMatch) {
      const courseId = Number(adminCourseMatch[1]);
      if (method === 'PUT') {
        const check = await requireEdgePermission(env, d1User, ['courses.manage']);
        if (check.ok === false) return check.response;
        const target = catalog.courses.find((c) => c.id === courseId);
        if (!target) return jsonResponse({ error: 'الكورس غير موجود' }, 404);
        const body = await readJsonBody(request);
        if (body.title !== undefined) target.title = String(body.title).trim();
        if (body.category !== undefined) target.category = String(body.category).trim();
        if (body.shortDesc !== undefined) target.shortDesc = String(body.shortDesc).trim();
        if (body.description !== undefined) target.description = String(body.description).trim();
        if (body.duration !== undefined) target.duration = String(body.duration).trim();
        if (body.level !== undefined) target.level = String(body.level).trim();
        if (body.price !== undefined) target.price = Math.max(0, Number(body.price) || 0);
        if (body.instructorName !== undefined) target.instructorName = String(body.instructorName).trim();
        if (body.instructorTitle !== undefined) target.instructorTitle = String(body.instructorTitle).trim();
        if (body.imageUrl !== undefined) target.imageUrl = String(body.imageUrl).trim();
        await persistCatalogToD1(env);
        if (d1User) {
          await recordAuditLog(env, request, {
            actorUserId: d1User.id,
            actorEmail: d1User.email,
            action: 'course.update',
            targetType: 'course',
            targetId: String(courseId),
          });
        }
        return jsonResponse(target);
      }
      if (method === 'DELETE') {
        const check = await requireEdgePermission(env, d1User, ['courses.delete']);
        if (check.ok === false) return check.response;
        const idx = catalog.courses.findIndex((c) => c.id === courseId);
        if (idx === -1) return jsonResponse({ error: 'الكورس غير موجود' }, 404);
        catalog.courses.splice(idx, 1);
        catalog.lessons = catalog.lessons.filter((l) => l.courseId !== courseId);
        await persistCatalogToD1(env);
        if (d1User) {
          await recordAuditLog(env, request, {
            actorUserId: d1User.id,
            actorEmail: d1User.email,
            action: 'course.delete',
            targetType: 'course',
            targetId: String(courseId),
          });
        }
        return jsonResponse({ ok: true, id: courseId });
      }
    }

    // Lessons CRUD
    if (path === '/api/admin/lessons' && method === 'POST') {
      const check = await requireEdgePermission(env, d1User, ['courses.manage']);
      if (check.ok === false) return check.response;
      const body = await readJsonBody(request);
      const courseId = Number(body.courseId);
      const title = String(body.title || '').trim();
      if (!courseId || !title) {
        return jsonResponse({ error: 'يرجى تحديد الكورس وعنوان الدرس' }, 400);
      }
      const created: LessonRecord = {
        id: nextSeqId(),
        courseId,
        title,
        description: String(body.description || '').trim(),
        durationMinutes: Math.max(1, Number(body.durationMinutes) || 20),
        sortOrder: Math.max(1, Number(body.sortOrder) || 1),
        videoUrl: String(
          body.videoUrl ||
            'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
        ).trim(),
        isFreePreview: Boolean(body.isFreePreview),
        resourcesJson:
          typeof body.resourcesJson === 'string'
            ? body.resourcesJson
            : JSON.stringify(body.resources || []),
      };
      catalog.lessons.push(created);
      await persistCatalogToD1(env);
      if (d1User) {
        await recordAuditLog(env, request, {
          actorUserId: d1User.id,
          actorEmail: d1User.email,
          action: 'lesson.create',
          targetType: 'lesson',
          targetId: String(created.id),
          details: { title: created.title },
        });
      }
      return jsonResponse(created, 201);
    }

    const adminLessonMatch = path.match(/^\/api\/admin\/lessons\/(\d+)$/);
    if (adminLessonMatch) {
      const lessonId = Number(adminLessonMatch[1]);
      if (method === 'PUT') {
        const check = await requireEdgePermission(env, d1User, ['courses.manage']);
        if (check.ok === false) return check.response;
        const target = catalog.lessons.find((l) => l.id === lessonId);
        if (!target) return jsonResponse({ error: 'الدرس غير موجود' }, 404);
        const body = await readJsonBody(request);
        if (body.courseId !== undefined) target.courseId = Number(body.courseId);
        if (body.title !== undefined) target.title = String(body.title).trim();
        if (body.description !== undefined) target.description = String(body.description).trim();
        if (body.durationMinutes !== undefined) target.durationMinutes = Number(body.durationMinutes);
        if (body.sortOrder !== undefined) target.sortOrder = Number(body.sortOrder);
        if (body.videoUrl !== undefined) target.videoUrl = String(body.videoUrl).trim();
        if (body.isFreePreview !== undefined) target.isFreePreview = Boolean(body.isFreePreview);
        await persistCatalogToD1(env);
        if (d1User) {
          await recordAuditLog(env, request, {
            actorUserId: d1User.id,
            actorEmail: d1User.email,
            action: 'lesson.update',
            targetType: 'lesson',
            targetId: String(lessonId),
          });
        }
        return jsonResponse(target);
      }
      if (method === 'DELETE') {
        const check = await requireEdgePermission(env, d1User, ['lessons.delete']);
        if (check.ok === false) return check.response;
        const idx = catalog.lessons.findIndex((l) => l.id === lessonId);
        if (idx === -1) return jsonResponse({ error: 'الدرس غير موجود' }, 404);
        catalog.lessons.splice(idx, 1);
        await persistCatalogToD1(env);
        if (d1User) {
          await recordAuditLog(env, request, {
            actorUserId: d1User.id,
            actorEmail: d1User.email,
            action: 'lesson.delete',
            targetType: 'lesson',
            targetId: String(lessonId),
          });
        }
        return jsonResponse({ ok: true, id: lessonId });
      }
    }

    // Catalog Brands CRUD
    if (path === '/api/admin/brands' && method === 'POST') {
      const check = await requireEdgePermission(env, d1User, ['boardviews.manage', 'services.manage']);
      if (check.ok === false) return check.response;
      const body = await readJsonBody(request);
      const slug = String(body.slug || '').trim().toLowerCase();
      const name = String(body.name || '').trim();
      const nameAr = String(body.nameAr || '').trim();
      if (!slug || !name || !nameAr) {
        return jsonResponse({ error: 'يرجى إدخال اسم الماركة باللغتين' }, 400);
      }
      if (catalog.brands.some((b) => b.slug.toLowerCase() === slug)) {
        return jsonResponse({ error: 'هذا الرابط (Slug) مستخدم بالفعل' }, 409);
      }
      const created: BrandRecord = {
        id: nextSeqId(),
        slug,
        name,
        nameAr,
        nameEn: name,
        logoUrl: `/api/boardviews/assets/brand/${slug}.svg`,
        tagline: String(body.tagline || '').trim(),
        accentColor: String(body.accentColor || '#2F6BFF').trim(),
        sortOrder: Number(body.sortOrder) || 99,
      };
      catalog.brands.push(created);
      await persistCatalogToD1(env);
      if (d1User) {
        await recordAuditLog(env, request, {
          actorUserId: d1User.id,
          actorEmail: d1User.email,
          action: 'brand.create',
          targetType: 'brand',
          targetId: String(created.id),
          details: { slug: created.slug },
        });
      }
      return jsonResponse(created, 201);
    }

    const adminBrandMatch = path.match(/^\/api\/admin\/brands\/(\d+)$/);
    if (adminBrandMatch) {
      const brandId = Number(adminBrandMatch[1]);
      if (method === 'PUT') {
        const check = await requireEdgePermission(env, d1User, ['boardviews.manage', 'services.manage']);
        if (check.ok === false) return check.response;
        const target = catalog.brands.find((b) => b.id === brandId);
        if (!target) return jsonResponse({ error: 'الماركة غير موجودة' }, 404);
        const body = await readJsonBody(request);
        if (body.name !== undefined) {
          target.name = String(body.name).trim();
          target.nameEn = target.name;
        }
        if (body.nameAr !== undefined) target.nameAr = String(body.nameAr).trim();
        if (body.tagline !== undefined) target.tagline = String(body.tagline).trim();
        if (body.accentColor !== undefined) target.accentColor = String(body.accentColor).trim();
        await persistCatalogToD1(env);
        if (d1User) {
          await recordAuditLog(env, request, {
            actorUserId: d1User.id,
            actorEmail: d1User.email,
            action: 'brand.update',
            targetType: 'brand',
            targetId: String(brandId),
          });
        }
        return jsonResponse(target);
      }
      if (method === 'DELETE') {
        const check = await requireEdgePermission(env, d1User, ['brands.delete']);
        if (check.ok === false) return check.response;
        const idx = catalog.brands.findIndex((b) => b.id === brandId);
        if (idx === -1) return jsonResponse({ error: 'الماركة غير موجودة' }, 404);
        catalog.brands.splice(idx, 1);
        const removedModelIds = new Set(catalog.bvModels.filter((m) => m.brandId === brandId).map((m) => m.id));
        catalog.bvModels = catalog.bvModels.filter((m) => m.brandId !== brandId);
        catalog.bvBoards = catalog.bvBoards.filter((b) => !removedModelIds.has(b.modelId));
        catalog.serverServices = catalog.serverServices.filter((s) => s.brandId !== brandId);
        await persistCatalogToD1(env);
        if (d1User) {
          await recordAuditLog(env, request, {
            actorUserId: d1User.id,
            actorEmail: d1User.email,
            action: 'brand.delete',
            targetType: 'brand',
            targetId: String(brandId),
          });
        }
        return jsonResponse({ ok: true, id: brandId });
      }
    }

    // Catalog Servers CRUD
    if (path === '/api/admin/servers' && method === 'POST') {
      const check = await requireEdgePermission(env, d1User, ['servers.manage', 'services.manage']);
      if (check.ok === false) return check.response;
      const body = await readJsonBody(request);
      const brandId = Number(body.brandId);
      const name = String(body.name || '').trim();
      const priceLabel = String(body.priceLabel || '').trim();
      if (!brandId || !name || !priceLabel) {
        return jsonResponse({ error: 'يرجى تحديد الماركة واسم الخدمة والسعر' }, 400);
      }
      const created: ServerServiceRecord = {
        id: nextSeqId(),
        brandId,
        name,
        description: String(body.description || '').trim(),
        serviceType: String(body.serviceType || 'FRP').trim(),
        priceLabel,
        deliveryTime: String(body.deliveryTime || 'فوري').trim(),
        isPopular: Boolean(body.isPopular),
      };
      catalog.serverServices.push(created);
      await persistCatalogToD1(env);
      if (d1User) {
        await recordAuditLog(env, request, {
          actorUserId: d1User.id,
          actorEmail: d1User.email,
          action: 'server.create',
          targetType: 'server',
          targetId: String(created.id),
          details: { name: created.name },
        });
      }
      return jsonResponse(created, 201);
    }

    const adminServerMatch = path.match(/^\/api\/admin\/servers\/(\d+)$/);
    if (adminServerMatch) {
      const serverId = Number(adminServerMatch[1]);
      if (method === 'PUT') {
        const check = await requireEdgePermission(env, d1User, ['servers.manage', 'services.manage']);
        if (check.ok === false) return check.response;
        const target = catalog.serverServices.find((s) => s.id === serverId);
        if (!target) return jsonResponse({ error: 'الخدمة غير موجودة' }, 404);
        const body = await readJsonBody(request);
        if (body.brandId !== undefined) target.brandId = Number(body.brandId);
        if (body.name !== undefined) target.name = String(body.name).trim();
        if (body.description !== undefined) target.description = String(body.description).trim();
        if (body.serviceType !== undefined) target.serviceType = String(body.serviceType).trim();
        if (body.priceLabel !== undefined) target.priceLabel = String(body.priceLabel).trim();
        if (body.deliveryTime !== undefined) target.deliveryTime = String(body.deliveryTime).trim();
        if (body.isPopular !== undefined) target.isPopular = Boolean(body.isPopular);
        await persistCatalogToD1(env);
        if (d1User) {
          await recordAuditLog(env, request, {
            actorUserId: d1User.id,
            actorEmail: d1User.email,
            action: 'server.update',
            targetType: 'server',
            targetId: String(serverId),
          });
        }
        return jsonResponse(target);
      }
      if (method === 'DELETE') {
        const check = await requireEdgePermission(env, d1User, ['servers.delete']);
        if (check.ok === false) return check.response;
        const idx = catalog.serverServices.findIndex((s) => s.id === serverId);
        if (idx === -1) return jsonResponse({ error: 'الخدمة غير موجودة' }, 404);
        catalog.serverServices.splice(idx, 1);
        await persistCatalogToD1(env);
        if (d1User) {
          await recordAuditLog(env, request, {
            actorUserId: d1User.id,
            actorEmail: d1User.email,
            action: 'server.delete',
            targetType: 'server',
            targetId: String(serverId),
          });
        }
        return jsonResponse({ ok: true, id: serverId });
      }
    }

    // Store Categories CRUD
    if (path === '/api/admin/store/categories' && method === 'POST') {
      const check = await requireEdgePermission(env, d1User, ['services.manage']);
      if (check.ok === false) return check.response;
      const body = await readJsonBody(request);
      const slug = String(body.slug || '').trim();
      const name = String(body.name || '').trim();
      if (!slug || !name) {
        return jsonResponse({ error: 'يرجى إدخال الرابط واسم القسم' }, 400);
      }
      if (catalog.storeCategories.some((c) => c.slug.toLowerCase() === slug.toLowerCase())) {
        return jsonResponse({ error: 'هذا الرابط (Slug) مستخدم بالفعل' }, 409);
      }
      const created: StoreCategoryRecord = {
        id: nextSeqId(),
        slug,
        name,
        description: String(body.description || '').trim(),
        iconName: String(body.iconName || 'ShieldOff').trim(),
        accentColor: String(body.accentColor || '#2F6BFF').trim(),
        sortOrder: Number(body.sortOrder) || 10,
        isActive: body.isActive !== false,
      };
      catalog.storeCategories.push(created);
      await persistCatalogToD1(env);
      if (d1User) {
        await recordAuditLog(env, request, {
          actorUserId: d1User.id,
          actorEmail: d1User.email,
          action: 'store.category_create',
          targetType: 'store_category',
          targetId: String(created.id),
        });
      }
      return jsonResponse(created, 201);
    }

    const adminCategoryMatch = path.match(/^\/api\/admin\/store\/categories\/(\d+)$/);
    if (adminCategoryMatch) {
      const categoryId = Number(adminCategoryMatch[1]);
      if (method === 'PUT') {
        const check = await requireEdgePermission(env, d1User, ['services.manage']);
        if (check.ok === false) return check.response;
        const target = catalog.storeCategories.find((c) => c.id === categoryId);
        if (!target) return jsonResponse({ error: 'القسم غير موجود' }, 404);
        const body = await readJsonBody(request);
        if (body.name !== undefined) target.name = String(body.name).trim();
        if (body.description !== undefined) target.description = String(body.description).trim();
        if (body.iconName !== undefined) target.iconName = String(body.iconName).trim();
        if (body.accentColor !== undefined) target.accentColor = String(body.accentColor).trim();
        if (body.isActive !== undefined) target.isActive = Boolean(body.isActive);
        await persistCatalogToD1(env);
        if (d1User) {
          await recordAuditLog(env, request, {
            actorUserId: d1User.id,
            actorEmail: d1User.email,
            action: 'store.category_update',
            targetType: 'store_category',
            targetId: String(categoryId),
          });
        }
        return jsonResponse(target);
      }
      if (method === 'DELETE') {
        const check = await requireEdgePermission(env, d1User, ['services.delete']);
        if (check.ok === false) return check.response;
        const idx = catalog.storeCategories.findIndex((c) => c.id === categoryId);
        if (idx === -1) return jsonResponse({ error: 'القسم غير موجود' }, 404);
        catalog.storeCategories.splice(idx, 1);
        catalog.storeServices = catalog.storeServices.filter((s) => s.categoryId !== categoryId);
        await persistCatalogToD1(env);
        if (d1User) {
          await recordAuditLog(env, request, {
            actorUserId: d1User.id,
            actorEmail: d1User.email,
            action: 'store.category_delete',
            targetType: 'store_category',
            targetId: String(categoryId),
          });
        }
        return jsonResponse({ ok: true, id: categoryId });
      }
    }

    // Store Services CRUD
    if (path === '/api/admin/store/services' && method === 'POST') {
      const check = await requireEdgePermission(env, d1User, ['services.manage']);
      if (check.ok === false) return check.response;
      const body = await readJsonBody(request);
      const categoryId = Number(body.categoryId);
      const name = String(body.name || '').trim();
      const priceEgp = Number(body.priceEgp);
      if (!categoryId || !name || !Number.isFinite(priceEgp) || priceEgp <= 0) {
        return jsonResponse({ error: 'يرجى تحديد القسم واسم الخدمة والسعر' }, 400);
      }
      const created: StoreServiceRecord = {
        id: nextSeqId(),
        categoryId,
        brandId: null,
        brandName: String(body.brandName || 'عام').trim(),
        name,
        shortDesc: String(body.shortDesc || '').trim(),
        fullDesc: String(body.fullDesc || body.shortDesc || '').trim(),
        serviceType: String(body.serviceType || 'خدمة رقمية').trim(),
        priceEgp,
        priceUsd: String(body.priceUsd || (priceEgp / 50).toFixed(2)),
        deliveryTime: String(body.deliveryTime || 'فوري').trim(),
        deliveryMinutes: Number(body.deliveryMinutes) || 15,
        status: String(body.status || 'available'),
        isPopular: Boolean(body.isPopular),
        requirementsJson: '["imei"]',
        notes: String(body.notes || ''),
        faqJson: '[]',
        metadataJson: '{}',
      };
      catalog.storeServices.push(created);
      await persistCatalogToD1(env);
      if (d1User) {
        await recordAuditLog(env, request, {
          actorUserId: d1User.id,
          actorEmail: d1User.email,
          action: 'store.service_create',
          targetType: 'store_service',
          targetId: String(created.id),
        });
      }
      return jsonResponse(created, 201);
    }

    if (path === '/api/admin/store/services/bulk-price' && method === 'POST') {
      const check = await requireEdgePermission(env, d1User, ['services.manage']);
      if (check.ok === false) return check.response;
      const body = await readJsonBody(request);
      const categoryId = body.categoryId ? Number(body.categoryId) : undefined;
      const mode = body.mode === 'fixed' ? 'fixed' : 'percent';
      const amount = Number(body.amount) || 0;
      let updatedCount = 0;
      for (const s of catalog.storeServices) {
        if (categoryId && s.categoryId !== categoryId) continue;
        const nextEgp =
          mode === 'percent'
            ? Math.max(10, Math.round(s.priceEgp * (1 + amount / 100)))
            : Math.max(10, Math.round(s.priceEgp + amount));
        s.priceEgp = nextEgp;
        s.priceUsd = (nextEgp / 50).toFixed(2);
        updatedCount += 1;
      }
      await persistCatalogToD1(env);
      return jsonResponse({ updatedCount });
    }

    if (path === '/api/admin/store/services/import-csv' && method === 'POST') {
      const check = await requireEdgePermission(env, d1User, ['services.manage']);
      if (check.ok === false) return check.response;
      const body = await readJsonBody(request);
      const rows = Array.isArray(body.rows) ? body.rows : [];
      const catBySlug = new Map(catalog.storeCategories.map((c) => [c.slug, c.id]));
      const fallbackCatId = catalog.storeCategories[0]?.id || 1;
      let importedCount = 0;
      for (const row of rows as Array<Record<string, unknown>>) {
        const name = String(row.name || '').trim();
        if (!name) continue;
        const priceEgp = Math.max(10, Number(row.priceEgp) || 100);
        const categoryId = catBySlug.get(String(row.categorySlug || '')) || fallbackCatId;
        catalog.storeServices.push({
          id: nextSeqId(),
          categoryId,
          brandId: null,
          brandName: String(row.brandName || 'عام').trim(),
          name,
          shortDesc: String(row.shortDesc || name).trim(),
          fullDesc: String(row.shortDesc || name).trim(),
          serviceType: String(row.serviceType || 'خدمة رقمية').trim(),
          priceEgp,
          priceUsd: (priceEgp / 50).toFixed(2),
          deliveryTime: String(row.deliveryTime || '1-24 ساعة').trim(),
          deliveryMinutes: 60,
          status: String(row.status || 'available'),
          isPopular: false,
          requirementsJson: '["imei"]',
          notes: '',
          faqJson: '[]',
          metadataJson: '{}',
        });
        importedCount += 1;
      }
      await persistCatalogToD1(env);
      return jsonResponse({ importedCount }, 201);
    }

    const adminStoreServiceMatch = path.match(/^\/api\/admin\/store\/services\/(\d+)$/);
    if (adminStoreServiceMatch) {
      const serviceId = Number(adminStoreServiceMatch[1]);
      if (method === 'PUT') {
        const check = await requireEdgePermission(env, d1User, ['services.manage']);
        if (check.ok === false) return check.response;
        const target = catalog.storeServices.find((s) => s.id === serviceId);
        if (!target) return jsonResponse({ error: 'الخدمة غير موجودة' }, 404);
        const body = await readJsonBody(request);
        if (body.categoryId !== undefined) target.categoryId = Number(body.categoryId);
        if (body.brandName !== undefined) target.brandName = String(body.brandName).trim();
        if (body.name !== undefined) target.name = String(body.name).trim();
        if (body.shortDesc !== undefined) target.shortDesc = String(body.shortDesc).trim();
        if (body.serviceType !== undefined) target.serviceType = String(body.serviceType).trim();
        if (body.priceEgp !== undefined) target.priceEgp = Number(body.priceEgp);
        if (body.priceUsd !== undefined) target.priceUsd = String(body.priceUsd);
        if (body.deliveryTime !== undefined) target.deliveryTime = String(body.deliveryTime).trim();
        if (body.status !== undefined) target.status = String(body.status);
        if (body.isPopular !== undefined) target.isPopular = Boolean(body.isPopular);
        await persistCatalogToD1(env);
        if (d1User) {
          await recordAuditLog(env, request, {
            actorUserId: d1User.id,
            actorEmail: d1User.email,
            action: 'store.service_update',
            targetType: 'store_service',
            targetId: String(serviceId),
          });
        }
        return jsonResponse(target);
      }
      if (method === 'DELETE') {
        const check = await requireEdgePermission(env, d1User, ['services.delete']);
        if (check.ok === false) return check.response;
        const idx = catalog.storeServices.findIndex((s) => s.id === serviceId);
        if (idx === -1) return jsonResponse({ error: 'الخدمة غير موجودة' }, 404);
        catalog.storeServices.splice(idx, 1);
        await persistCatalogToD1(env);
        if (d1User) {
          await recordAuditLog(env, request, {
            actorUserId: d1User.id,
            actorEmail: d1User.email,
            action: 'store.service_delete',
            targetType: 'store_service',
            targetId: String(serviceId),
          });
        }
        return jsonResponse({ ok: true, id: serviceId });
      }
    }

    // Store Orders Update
    const adminStoreOrderMatch = path.match(/^\/api\/admin\/store\/orders\/(\d+)$/);
    if (adminStoreOrderMatch && method === 'PUT') {
      const check = await requireEdgePermission(env, d1User, ['orders.edit']);
      if (check.ok === false) return check.response;
      const orderId = Number(adminStoreOrderMatch[1]);
      const body = await readJsonBody(request);
      for (const list of userOrders.values()) {
        const found = list.find((o) => Number(o.id) === orderId);
        if (found) {
          found.status = String(body.status || 'pending_review');
          if (body.adminNotes !== undefined) found.adminNotes = String(body.adminNotes);
          if (body.resultOutput !== undefined) found.resultOutput = String(body.resultOutput);
          found.updatedAt = new Date().toISOString();
          return jsonResponse(found);
        }
      }
      return jsonResponse({ error: 'الطلب غير موجود' }, 404);
    }

    // Boardviews Brands CRUD
    if (path === '/api/admin/boardviews/brands' && method === 'POST') {
      const check = await requireEdgePermission(env, d1User, ['boardviews.manage']);
      if (check.ok === false) return check.response;
      const body = await readJsonBody(request);
      const slug = String(body.slug || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-');
      const nameEn = String(body.nameEn || body.name || '').trim();
      const nameAr = String(body.nameAr || '').trim();
      const logoUrl = String(body.logoUrl || '').trim();
      if (!slug || !nameEn || !nameAr) {
        return jsonResponse({ error: 'يرجى إدخال الرابط والاسم بالعربية والإنجليزية' }, 400);
      }
      if (!isSafeCatalogImageUrl(logoUrl)) {
        return jsonResponse({ error: 'صيغة رابط أو ملف الشعار غير مدعومة' }, 400);
      }
      if (catalog.brands.some((b) => b.slug.toLowerCase() === slug)) {
        return jsonResponse({ error: 'هذا الرابط (Slug) مستخدم بالفعل' }, 409);
      }
      const created: BrandRecord = {
        id: nextSeqId(),
        slug,
        name: nameEn,
        nameAr,
        nameEn,
        logoUrl: logoUrl || `/api/boardviews/assets/brand/${slug}.svg`,
        tagline: String(body.tagline || `${nameEn} Boardviews & Schematics`).trim(),
        accentColor: String(body.accentColor || '#2F6BFF').trim(),
        sortOrder: Number(body.sortOrder) || 50,
      };
      catalog.brands.push(created);
      await persistCatalogToD1(env);
      return jsonResponse(created, 201);
    }

    const adminBvBrandMatch = path.match(/^\/api\/admin\/boardviews\/brands\/(\d+)$/);
    if (adminBvBrandMatch) {
      const id = Number(adminBvBrandMatch[1]);
      if (method === 'PUT') {
        const check = await requireEdgePermission(env, d1User, ['boardviews.manage']);
        if (check.ok === false) return check.response;
        const target = catalog.brands.find((b) => b.id === id);
        if (!target) return jsonResponse({ error: 'الماركة غير موجودة' }, 404);
        const body = await readJsonBody(request);
        if (body.logoUrl !== undefined && !isSafeCatalogImageUrl(String(body.logoUrl))) {
          return jsonResponse({ error: 'صيغة رابط أو ملف الشعار غير مدعومة' }, 400);
        }
        if (body.nameEn !== undefined) {
          target.nameEn = String(body.nameEn).trim();
          target.name = target.nameEn;
        }
        if (body.nameAr !== undefined) target.nameAr = String(body.nameAr).trim();
        if (body.logoUrl !== undefined) target.logoUrl = String(body.logoUrl).trim();
        if (body.tagline !== undefined) target.tagline = String(body.tagline).trim();
        if (body.accentColor !== undefined) target.accentColor = String(body.accentColor).trim();
        if (body.sortOrder !== undefined) target.sortOrder = Number(body.sortOrder) || 0;
        await persistCatalogToD1(env);
        return jsonResponse(target);
      }
      if (method === 'DELETE') {
        const check = await requireEdgePermission(env, d1User, ['brands.delete']);
        if (check.ok === false) return check.response;
        const idx = catalog.brands.findIndex((b) => b.id === id);
        if (idx === -1) return jsonResponse({ error: 'الماركة غير موجودة' }, 404);
        catalog.brands.splice(idx, 1);
        const removedModelIds = new Set(catalog.bvModels.filter((m) => m.brandId === id).map((m) => m.id));
        catalog.bvModels = catalog.bvModels.filter((m) => m.brandId !== id);
        catalog.bvBoards = catalog.bvBoards.filter((b) => !removedModelIds.has(b.modelId));
        catalog.serverServices = catalog.serverServices.filter((s) => s.brandId !== id);
        await persistCatalogToD1(env);
        return jsonResponse({ ok: true, id });
      }
    }

    // Boardviews Models CRUD
    if (path === '/api/admin/boardviews/models' && method === 'POST') {
      const check = await requireEdgePermission(env, d1User, ['boardviews.manage']);
      if (check.ok === false) return check.response;
      const body = await readJsonBody(request);
      const brandId = Number(body.brandId);
      const name = String(body.name || '').trim();
      const slug = String(body.slug || name)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '');
      const imageUrl = String(body.imageUrl || '').trim();
      if (!Number.isInteger(brandId) || !name || !slug) {
        return jsonResponse({ error: 'يرجى تحديد الماركة واسم الموديل والرابط' }, 400);
      }
      if (!isSafeCatalogImageUrl(imageUrl)) {
        return jsonResponse({ error: 'صيغة صورة الموديل غير مدعومة' }, 400);
      }
      const brand = catalog.brands.find((b) => b.id === brandId);
      if (!brand) return jsonResponse({ error: 'الماركة المحددة غير موجودة' }, 404);
      const created: BvModelRecord = {
        id: nextSeqId(),
        brandId,
        name,
        slug,
        series: String(body.series || 'General').trim(),
        year: Number(body.year) || new Date().getFullYear(),
        imageUrl: imageUrl || `/api/boardviews/assets/model/${brand.slug}/${slug}.svg`,
        chipset: String(body.chipset || 'Unknown SoC').trim(),
        boardsCount: 0,
        isPublished: body.isPublished !== false,
        updatedAt: new Date().toISOString(),
      };
      catalog.bvModels.push(created);
      await persistCatalogToD1(env);
      return jsonResponse(created, 201);
    }

    if (path === '/api/admin/boardviews/models/import-csv' && method === 'POST') {
      const check = await requireEdgePermission(env, d1User, ['boardviews.manage']);
      if (check.ok === false) return check.response;
      const body = await readJsonBody(request);
      const rows = Array.isArray(body.rows) ? (body.rows as Array<Record<string, unknown>>) : [];
      if (rows.length === 0) return jsonResponse({ error: 'لا توجد صفوف صالحة للاستيراد' }, 400);
      const brandBySlug = new Map(catalog.brands.map((b) => [b.slug.toLowerCase(), b]));
      let createdCount = 0;
      let updatedCount = 0;
      const skipped: string[] = [];
      for (const row of rows) {
        const b = brandBySlug.get(String(row.brandSlug || '').trim().toLowerCase());
        const rName = String(row.name || '').trim();
        if (!b || !rName) {
          skipped.push(rName || String(row.brandSlug || 'صف غير مكتمل'));
          continue;
        }
        const cleanSlug =
          String(row.slug || rName)
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9-]+/g, '-')
            .replace(/^-|-$/g, '') || '';
        const existing = catalog.bvModels.find((m) => m.brandId === b.id && m.slug === cleanSlug);
        if (existing) {
          existing.name = rName;
          existing.series = String(row.series || 'General').trim();
          existing.year = Number(row.year) || 2024;
          existing.chipset = String(row.chipset || 'Unknown SoC').trim();
          existing.isPublished = row.isPublished !== false;
          existing.updatedAt = new Date().toISOString();
          updatedCount += 1;
        } else {
          catalog.bvModels.push({
            id: nextSeqId(),
            brandId: b.id,
            name: rName,
            slug: cleanSlug,
            series: String(row.series || 'General').trim(),
            year: Number(row.year) || 2024,
            imageUrl:
              String(row.imageUrl || '').trim() ||
              `/api/boardviews/assets/model/${b.slug}/${cleanSlug}.svg`,
            chipset: String(row.chipset || 'Unknown SoC').trim(),
            boardsCount: 0,
            isPublished: row.isPublished !== false,
            updatedAt: new Date().toISOString(),
          });
          createdCount += 1;
        }
      }
      await persistCatalogToD1(env);
      return jsonResponse({ createdCount, updatedCount, skipped }, 201);
    }

    if (path === '/api/admin/boardviews/models/bulk-edit' && method === 'POST') {
      const check = await requireEdgePermission(env, d1User, ['boardviews.manage']);
      if (check.ok === false) return check.response;
      const body = await readJsonBody(request);
      const modelIds = new Set(
        Array.isArray(body.modelIds)
          ? body.modelIds.map((x: unknown) => Number(x)).filter((n: number) => Number.isInteger(n) && n > 0)
          : []
      );
      if (modelIds.size === 0) return jsonResponse({ error: 'يرجى تحديد موديل واحد على الأقل' }, 400);
      let updatedCount = 0;
      for (const m of catalog.bvModels) {
        if (!modelIds.has(m.id)) continue;
        if (typeof body.series === 'string' && body.series.trim()) m.series = body.series.trim();
        if (body.year !== undefined && body.year !== '') m.year = Number(body.year) || m.year;
        if (typeof body.chipset === 'string' && body.chipset.trim()) m.chipset = body.chipset.trim();
        if (body.isPublished !== undefined) m.isPublished = Boolean(body.isPublished);
        m.updatedAt = new Date().toISOString();
        updatedCount += 1;
      }
      await persistCatalogToD1(env);
      return jsonResponse({ updatedCount });
    }

    const adminBvModelMatch = path.match(/^\/api\/admin\/boardviews\/models\/(\d+)$/);
    if (adminBvModelMatch) {
      const id = Number(adminBvModelMatch[1]);
      if (method === 'PUT') {
        const check = await requireEdgePermission(env, d1User, ['boardviews.manage']);
        if (check.ok === false) return check.response;
        const target = catalog.bvModels.find((m) => m.id === id);
        if (!target) return jsonResponse({ error: 'الموديل غير موجود' }, 404);
        const body = await readJsonBody(request);
        if (body.imageUrl !== undefined && !isSafeCatalogImageUrl(String(body.imageUrl))) {
          return jsonResponse({ error: 'صيغة صورة الموديل غير مدعومة' }, 400);
        }
        if (body.brandId !== undefined) target.brandId = Number(body.brandId);
        if (body.name !== undefined) target.name = String(body.name).trim();
        if (body.series !== undefined) target.series = String(body.series).trim();
        if (body.year !== undefined) target.year = Number(body.year);
        if (body.chipset !== undefined) target.chipset = String(body.chipset).trim();
        if (body.imageUrl !== undefined) target.imageUrl = String(body.imageUrl).trim();
        if (body.isPublished !== undefined) target.isPublished = Boolean(body.isPublished);
        target.updatedAt = new Date().toISOString();
        await persistCatalogToD1(env);
        return jsonResponse(target);
      }
      if (method === 'DELETE') {
        const check = await requireEdgePermission(env, d1User, ['boardviews.delete']);
        if (check.ok === false) return check.response;
        const idx = catalog.bvModels.findIndex((m) => m.id === id);
        if (idx === -1) return jsonResponse({ error: 'الموديل غير موجود' }, 404);
        catalog.bvModels.splice(idx, 1);
        catalog.bvBoards = catalog.bvBoards.filter((b) => b.modelId !== id);
        await persistCatalogToD1(env);
        return jsonResponse({ ok: true, id });
      }
    }

    // Boardviews Boards CRUD
    if (path === '/api/admin/boardviews/boards' && method === 'POST') {
      const check = await requireEdgePermission(env, d1User, ['boardviews.manage']);
      if (check.ok === false) return check.response;
      const body = await readJsonBody(request);
      const modelId = Number(body.modelId);
      const boardVersion = String(body.boardVersion || '').trim();
      if (!Number.isInteger(modelId) || !boardVersion) {
        return jsonResponse({ error: 'يرجى تحديد الموديل وإصدار البوردة' }, 400);
      }
      const model = catalog.bvModels.find((m) => m.id === modelId);
      if (!model) return jsonResponse({ error: 'الموديل المحدد غير موجود' }, 404);
      const brand = catalog.brands.find((b) => b.id === model.brandId);
      const safeSlug = boardVersion.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'main';
      const created: BvBoardRecord = {
        id: nextSeqId(),
        modelId,
        boardVersion,
        sideViews: typeof body.sideViews === 'string' ? body.sideViews : '["top","bottom"]',
        status: String(body.status || 'available'),
        accessLevel: String(body.accessLevel || 'free'),
        dataUrl: `/api/boardviews/data/${brand?.slug || 'device'}/${model.slug}/${safeSlug}.json`,
        boardJson: '',
        sourceFormat: 'connectivity_v2',
        componentsCount: 28,
        netsCount: 48,
        isPublished: body.isPublished !== false && body.status !== 'draft',
        updatedAt: new Date().toISOString(),
      };
      catalog.bvBoards.push(created);
      model.boardsCount = catalog.bvBoards.filter((b) => b.modelId === modelId).length;
      await persistCatalogToD1(env);
      return jsonResponse(created, 201);
    }

    const adminBvBoardUploadMatch = path.match(/^\/api\/admin\/boardviews\/boards\/(\d+)\/upload-data$/);
    if (adminBvBoardUploadMatch && method === 'POST') {
      const check = await requireEdgePermission(env, d1User, ['boardviews.manage']);
      if (check.ok === false) return check.response;
      const boardId = Number(adminBvBoardUploadMatch[1]);
      const target = catalog.bvBoards.find((b) => b.id === boardId);
      if (!target) return jsonResponse({ error: 'نسخة المخطط غير موجودة' }, 404);
      const body = await readJsonBody(request);
      const docObj = body.document as { components?: Array<{ side?: string; pins?: Array<{ net?: string }> }> } | undefined;
      if (!docObj || typeof docObj !== 'object' || !Array.isArray(docObj.components)) {
        return jsonResponse({ error: 'ملف المخطط المحلل غير صالح' }, 400);
      }
      const sides = new Set<string>();
      const netsSet = new Set<string>();
      for (const comp of docObj.components) {
        if (comp?.side === 'top' || comp?.side === 'bottom') sides.add(comp.side);
        if (Array.isArray(comp?.pins)) {
          for (const pin of comp.pins) {
            if (pin?.net && pin.net !== 'NC' && pin.net !== 'GND') netsSet.add(String(pin.net));
          }
        }
      }
      target.boardJson = JSON.stringify(docObj);
      target.sourceFormat = String(body.sourceFormat || 'json');
      target.componentsCount = docObj.components.length;
      target.netsCount = Number(body.netsCount) || netsSet.size;
      target.sideViews = JSON.stringify(sides.size > 0 ? Array.from(sides) : ['top', 'bottom']);
      target.status = body.publish ? 'available' : 'draft';
      target.isPublished = Boolean(body.publish);
      target.updatedAt = new Date().toISOString();
      await persistCatalogToD1(env);
      return jsonResponse(target);
    }

    const adminBvBoardMatch = path.match(/^\/api\/admin\/boardviews\/boards\/(\d+)$/);
    if (adminBvBoardMatch) {
      const id = Number(adminBvBoardMatch[1]);
      if (method === 'PUT') {
        const check = await requireEdgePermission(env, d1User, ['boardviews.manage']);
        if (check.ok === false) return check.response;
        const target = catalog.bvBoards.find((b) => b.id === id);
        if (!target) return jsonResponse({ error: 'المخطط غير موجود' }, 404);
        const body = await readJsonBody(request);
        if (body.boardVersion !== undefined) target.boardVersion = String(body.boardVersion).trim();
        if (body.sideViews !== undefined) target.sideViews = String(body.sideViews);
        if (body.status !== undefined) target.status = String(body.status);
        if (body.accessLevel !== undefined) target.accessLevel = String(body.accessLevel);
        if (body.isPublished !== undefined) target.isPublished = Boolean(body.isPublished);
        target.updatedAt = new Date().toISOString();
        await persistCatalogToD1(env);
        return jsonResponse(target);
      }
      if (method === 'DELETE') {
        const check = await requireEdgePermission(env, d1User, ['boardviews.delete']);
        if (check.ok === false) return check.response;
        const idx = catalog.bvBoards.findIndex((b) => b.id === id);
        if (idx === -1) return jsonResponse({ error: 'المخطط غير موجود' }, 404);
        const removed = catalog.bvBoards[idx];
        catalog.bvBoards.splice(idx, 1);
        const model = catalog.bvModels.find((m) => m.id === removed.modelId);
        if (model) {
          model.boardsCount = catalog.bvBoards.filter((b) => b.modelId === model.id).length;
        }
        await persistCatalogToD1(env);
        return jsonResponse({ ok: true, id });
      }
    }
  }

  return jsonResponse({ error: 'المسار غير موجود' }, 404);
}
