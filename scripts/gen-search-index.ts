/**
 * Builds the technical search index the site search reads.
 *
 * Everything a technician types has to resolve against something real: a fault
 * chain, a part row, a board component, a net, or a model. This script walks the
 * sources we actually hold (the translated guides, the board payloads, the model
 * catalog) and writes one compact JSON document to
 * `public/assets/search/technical-index.json`, loaded lazily the first time the
 * search sheet opens.
 *
 * Run it after any change to a guide, the board payloads, or the model catalog:
 *   node_modules/.bin/esbuild scripts/gen-search-index.ts --bundle --platform=node \
 *     --format=esm --loader:.json=json --outfile=/tmp/gen-search-index.mjs
 *   node /tmp/gen-search-index.mjs
 */
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { BOARDVIEW_GUIDE_INDEX } from '../src/data/boardviewGuides';
import { MODELS_BY_BRAND, MODEL_NUMBER_MAP, BRAND_META_SEEDS } from '../src/data/boardviewsCatalogData';
import { buildA12ConnectivityPayload } from '../src/data/a12ConnectivityData';
import { buildIphone11ProConnectivityPayload } from '../src/data/iphone11ProConnectivityData';
import { descArOf, kindArOf, BOARD_KIND_AR } from '../src/lib/guidePartsAr';
import type { GuideDoc } from '../src/types/guide';

export type SearchType = 'fault' | 'part' | 'net' | 'model';

export interface IndexEntry {
  id: string;
  type: SearchType;
  /** Model key `brand/model`, or the entry's own key for a model row. */
  model: string;
  title: string;
  sub: string;
  preview?: string;
  url: string;
  kw: string;
}

export interface ModelEntry {
  key: string;
  brand: string;
  brandAr: string;
  title: string;
  hasGuide: boolean;
  boardId: number | null;
  url: string;
  aliases: string[];
}

/** Board ids as served by /api/boardviews/boards/<id>. */
const BOARD_IDS: Record<string, number> = {
  'samsung/galaxy-a12': 21,
  'apple/iphone-11-pro': 187,
};

/**
 * Colloquial symptom words a technician actually types, mapped onto the chain
 * that covers them. These are a search layer only: each line points at content
 * that exists. Nothing here claims coverage the guide does not have.
 */
const SYMPTOMS: Record<string, string> = {
  'fl-01': 'مش بيفتح مبيشتغلش الجهاز ميت مش بيفتح خالص مفيش استجابة power on',
  'fl-02': 'بيقف على اللوجو مش بيكمل بوت ريستارت فشل التشغيل initial',
  'fl-03': 'بيفصل نت مفيش شبكة لا توجد خدمة الشبكة فاصلة مفيش تغطية no service',
  'fl-04': 'مش بيقرا شريحة الشريحة مش بتقرا سيم شريحة sim',
  'fl-05': 'الميموري مش بتقرا الكارت مش بيتقرا ميموري كارد t-flash',
  'fl-06': 'جهد الشحن مدخل الشحن مش بيشحن مبيشحنش الشحن واقف مش بيشحن بالكيبل الشاحن مش شغال not charging charging',
  'fl-07': 'otg مش شغال الفلاشة مش بتقرا usb otg',
  'fl-08': 'حساس الإمساك مش شغال الشاشة بتطفي عند الودن grip',
  'fl-09': 'حساس التسارع الدوران مش شغال الشاشة مش بتلف accelerometer',
  'fl-10': 'البصمة مش شغالة حساس البصمة بصمة الاصبع fingerprint',
  'fl-11': 'المايك مش شغال محدش سامعني الصوت مش بيروح مايك mic',
  'fl-12': 'المايك التاني الصوت مش بيروح في الفيديو المايك الثاني',
  'fl-13': 'الصوت واطي السماعة واطية صوت واطي السماعة مش شغالة speaker',
  'fl-14': 'سماعة الأذن واطية صوت المكالمة واطي receiver',
  'fl-15': 'كهربا الشاشة تغذية الشاشة بيمد الشاشة الشاشة سودا الشاشة مش بتشتغل مفيش صورة شاشة سوداء الشاشة مطفية no display display',
  'fl-16': 'الكاميرا سودا الكاميرا مش شغالة الكاميرا الخلفية سودا camera',
  'fl-17': 'الكاميرا الأمامية سودا كاميرا السيلفي مش شغالة front camera',
  'fl-18': 'اللمس مش شغال التاتش مش بيستجيب شاشة اللمس tsp touch',
  'fl-19': 'الموتور مش شغال الهزاز مش شغال مش بيهتز motor',
  'fl-20': 'الواي فاي مش شغال البلوتوث مش شغال واي فاي wifi bt',
  'fl-21': 'gps مش شغال تحديد الموقع مش شغال',
  'fl-22': 'nfc مش شغال',
  'fl-23': 'راديو مش شغال fm',
  'fl-24': 'شبكة ضعيفة استقبال ضعيف prx',
  'fl-25': 'شبكة ضعيفة استقبال tdd',
  'fl-26': 'استقبال التنوع drx',
  'fl-27': 'إرسال ضعيف tx',
  'fl-28': 'إرسال ضعيف tdd tx',
};

/** Words that belong to a part or net rather than to a chain. */
const PART_SYNONYMS: Record<string, string> = {
  CONNECTOR: 'كونكتور كونيكتور وصلة',
  IC: 'آيسي ايسي شريحة',
  INDUCTOR: 'ملف كويل',
  'C-CERAMIC,CHIP': 'مكثف كابسيتر',
  'R-CHIP': 'مقاومة ريزيستور',
  'DIODE-TVS': 'ديود حماية',
  'DIODE-SCHOTTKY': 'ديود شوتكي',
  OSC: 'كريستالة مذبذب',
  MIC: 'مايك ميكروفون',
  'FILTER-SAW': 'فلتر',
};

const NET_SYNONYMS: Record<string, string> = {
  BAT_THERM: 'بيسخن سخونة يسخن حرارة البطارية حساس حرارة',
  VSN_5P9: 'الجهد السالب للشاشة كهربا الشاشة تغذية الشاشة',
  VPH_PWR: 'التغذية الرئيسية خط البطارية',
  VBUS: 'جهد الشاحن مدخل الشحن 5v 9v',
};

/** Display-power wording a technician uses, attached to the parts that carry it. */
const DESIGNATOR_SYNONYMS: Record<string, string> = {
  C6016: 'كهربا الشاشة تغذية الشاشة بيمد الشاشة',
  C6020: 'كهربا الشاشة تغذية الشاشة بيمد الشاشة',
  C6026: 'كهربا الشاشة تغذية الشاشة بيمد الشاشة',
  U6001: 'كهربا الشاشة تغذية الشاشة بيمد الشاشة آيسي الشاشة',
  C6028: 'مدخل الشحن جهد الشحن منين بيجي الشحن',
  C6029: 'مدخل الشحن جهد الشحن منين بيجي الشحن',
};

const brandArOf = (slug: string) =>
  BRAND_META_SEEDS.find((b) => b.slug === slug)?.nameAr ?? slug;

function truncate(text: string, max: number): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

/** One line a technician can act on, taken from the chain's own first real step. */
function chainPreview(steps: Array<{ q?: string; measures?: string[]; designators?: string[] }>): string | undefined {
  if (!Array.isArray(steps) || !steps.length) return undefined;
  const withBoth = steps.find((s) => (s.measures?.length ?? 0) > 0 && (s.designators?.length ?? 0) > 0);
  const withDesignator = steps.find((s) => (s.designators?.length ?? 0) > 0);
  const step = withBoth ?? withDesignator ?? steps[0];
  return truncate(step.q ?? '', 80);
}

const models: ModelEntry[] = [];
const entries: IndexEntry[] = [];
const modelNumbers = new Map(Object.entries(MODEL_NUMBER_MAP));

for (const brand of Object.keys(MODELS_BY_BRAND)) {
  for (const m of MODELS_BY_BRAND[brand]) {
    const key = `${brand}/${m.slug}`;
    const guide = BOARDVIEW_GUIDE_INDEX[key];
    const number = modelNumbers.get(m.slug);
    const aliases = [m.name, m.slug, m.series, number, number?.replace(/^SM-/, '')].filter(
      (v): v is string => Boolean(v)
    );
    models.push({
      key,
      brand,
      brandAr: brandArOf(brand),
      title: m.name,
      hasGuide: Boolean(guide),
      boardId: BOARD_IDS[key] ?? null,
      url: `/boardviews/${brand}/${m.slug}`,
      aliases,
    });
    entries.push({
      id: `model:${key}`,
      type: 'model',
      model: key,
      title: m.name,
      sub: `${brandArOf(brand)} · ${m.series} · ${m.year}${guide ? ' · فيه دليل عربي' : ''}`,
      url: `/boardviews/${brand}/${m.slug}`,
      kw: aliases.join(' '),
    });
  }
}

const boardPayloads: Record<string, ReturnType<typeof buildA12ConnectivityPayload>> = {
  'samsung/galaxy-a12': buildA12ConnectivityPayload(),
  'apple/iphone-11-pro': buildIphone11ProConnectivityPayload(),
};

const guideDocs: Record<string, GuideDoc> = {};
for (const [key, entry] of Object.entries(BOARDVIEW_GUIDE_INDEX)) {
  const file = `public/assets/guides/${key}/guide.json`;
  guideDocs[key] = JSON.parse(readFileSync(file, 'utf8')) as GuideDoc;
  void entry;
}

for (const [key, doc] of Object.entries(guideDocs)) {
  const boardId = BOARD_IDS[key] ?? null;
  const [brand] = key.split('/');
  const modelTitle = models.find((m) => m.key === key)?.title ?? key;
  const onBoard = new Set((doc.partList?.onBoard ?? []).map((d) => d.toUpperCase()));

  for (const section of doc.sections) {
    for (const topic of section.topics) {
      if (topic.kind === 'fault' && topic.chain) {
        const steps = topic.chain.steps ?? [];
        const designators = steps.flatMap((s) => s.designators ?? []);
        const measures = steps.flatMap((s) => s.measures ?? []);
        entries.push({
          id: `fault:${key}:${topic.id}`,
          type: 'fault',
          model: key,
          title: topic.title,
          sub: `${modelTitle.split(' (')[0]} · ${section.title}`,
          preview: chainPreview(steps),
          url: `/boardviews/${key}?tab=guide#guide-${topic.anchor}`,
          kw: [
            topic.title,
            topic.titleEn ?? '',
            topic.manual ?? '',
            ...steps.flatMap((s) => [s.q, s.ok ?? '', s.not ?? '']),
            topic.chain.note ?? '',
            ...(topic.figures ?? []).map((f) => f.caption),
            SYMPTOMS[topic.id] ?? '',
          ].join(' '),
        });
        void designators;
        void measures;
        continue;
      }

      if (topic.kind === 'component' && topic.component) {
        const c = topic.component;
        entries.push({
          id: `comp:${key}:${c.designator}`,
          type: 'part',
          model: key,
          title: `${c.designator} · ${c.nameAr}`,
          sub: `${modelTitle.split(' (')[0]} · ${c.kindAr}`,
          preview: truncate(c.role, 90),
          url: boardId
            ? `/boardviews/viewer/${boardId}?comp=${encodeURIComponent(c.designator)}`
            : `/boardviews/${key}?tab=guide#guide-${topic.anchor}`,
          kw: [
            c.designator,
            c.nameAr,
            c.kindAr,
            c.role,
            c.caveat,
            c.measure ?? '',
            ...c.probe.flatMap((p) => [p.net, p.why]),
            ...c.faults.flatMap((f) => [f.symptom, f.measure, f.decision, ...f.causes]),
            PART_SYNONYMS[c.kindAr] ?? '',
          ].join(' '),
        });
        for (const fault of c.faults) {
          entries.push({
            id: `fault:${key}:${fault.id}`,
            type: 'fault',
            model: key,
            title: `${c.designator} — ${truncate(fault.symptom, 70)}`,
            sub: `${modelTitle.split(' (')[0]} · عطل على ${c.designator}`,
            preview: truncate(fault.measure, 90),
            url: `/boardviews/${key}?tab=guide#guide-${topic.anchor}`,
            kw: [fault.symptom, fault.measure, fault.decision, ...fault.causes, c.designator, c.nameAr].join(' '),
          });
        }
      }
    }
  }

  // The board payload carries the technician-facing Arabic function of a designator.
  const payloadForParts = boardPayloads[key];
  const boardComp = new Map<string, { designator: string; kind: string; value: string; description: string; pins?: Array<{ net: string }> }>();
  for (const comp of payloadForParts?.components ?? []) {
    boardComp.set(comp.designator.toUpperCase(), comp as never);
  }
  const seenDesignators = new Set<string>();

  // Part-list rows: one entry per designator, so a tapped result opens that
  // exact part instead of a sibling that happens to share its part code.
  for (const row of doc.partList?.rows ?? []) {
    const codes = (row.designators ?? []).map((d) => d.trim().split(/\s+/)[0]).filter(Boolean);
    const ar = descArOf(row.desc);
    const sub = `${modelTitle.split(' (')[0]} · ${ar ?? row.desc}${ar ? ` (${row.desc})` : ''}`;
    const rowKw = [row.code, row.desc, ar ?? '', PART_SYNONYMS[row.desc] ?? ''].join(' ');

    if (!codes.length) {
      entries.push({
        id: `part:${key}:${row.code}`,
        type: 'part',
        model: key,
        title: row.code,
        sub,
        preview: 'بدون تصميم في قائمة القطع — الكود بس',
        url: `/boardviews/${key}?tab=guide&part=${encodeURIComponent(row.code)}`,
        kw: rowKw,
      });
      continue;
    }

    for (const code of codes) {
      seenDesignators.add(code.toUpperCase());
      const board = boardComp.get(code.toUpperCase());
      const boardText = board && !/^[A-Za-z]+ — \d/.test(board.description) ? board.description : '';
      entries.push({
        id: `part:${key}:${row.code}:${code}`,
        type: 'part',
        model: key,
        title: `${code} · ${row.code}`,
        sub,
        preview: boardText || board?.value || row.desc,
        url:
          boardId && onBoard.has(code.toUpperCase())
            ? `/boardviews/viewer/${boardId}?comp=${encodeURIComponent(code)}`
            : `/boardviews/part/${key}/${encodeURIComponent(code)}`,
        kw: [
          rowKw,
          code,
          boardText,
          board?.value ?? '',
          BOARD_KIND_AR[board?.kind ?? ''] ?? '',
          ...(board?.pins ?? []).map((pin) => pin.net),
          DESIGNATOR_SYNONYMS[code] ?? '',
        ].join(' '),
      });
    }
  }

  // Board components with no part-list row (the payload is the only place they exist).
  for (const comp of payloadForParts?.components ?? []) {
    if (seenDesignators.has(comp.designator.toUpperCase())) continue;
    if (!comp.description || comp.description.startsWith('قطعة من ملف البوردفيو')) continue;
    entries.push({
      id: `comp:${key}:${comp.designator}`,
      type: 'part',
      model: key,
      title: `${comp.designator} · ${comp.value}`,
      sub: `${modelTitle.split(' (')[0]} · ${BOARD_KIND_AR[comp.kind] ?? comp.kind}`,
      preview: comp.description,
      url: boardId
        ? `/boardviews/viewer/${boardId}?comp=${encodeURIComponent(comp.designator)}`
        : `/boardviews/${key}`,
      kw: [
        comp.designator,
        comp.value,
        comp.description,
        BOARD_KIND_AR[comp.kind] ?? '',
        ...(comp.pins ?? []).map((p) => p.net),
        DESIGNATOR_SYNONYMS[comp.designator] ?? '',
      ].join(' '),
    });
  }

  // Nets and rails, straight from the board payload the viewer draws.
  const payload = boardPayloads[key];
  if (payload) {
    const netDesignators = new Map<string, string[]>();
    for (const comp of payload.components) {
      for (const pin of comp.pins ?? []) {
        const list = netDesignators.get(pin.net) ?? [];
        if (!list.includes(comp.designator)) list.push(comp.designator);
        netDesignators.set(pin.net, list);
      }
    }
    for (const net of payload.nets) {
      const comps = netDesignators.get(net.name) ?? [];
      if (net.name === 'GND' || /^NET\d+$/.test(net.name)) continue;
      const alias = NET_SYNONYMS[net.name] ?? '';
      const isTherm = net.name === 'BAT_THERM';
      entries.push({
        id: `net:${key}:${net.name}`,
        type: 'net',
        model: key,
        title: net.name,
        sub: isTherm
          ? `${modelTitle.split(' (')[0]} · حساس حرارة البطارية NTC — مفيش سلسلة عطل مخصصة للسخونة في دليل ${modelTitle.split(' (')[0]}`
          : `${modelTitle.split(' (')[0]} · مسار على ${comps.length} قطعة${comps.length ? ` (${comps.slice(0, 3).join('، ')})` : ''}`,
        preview: net.description,
        url: boardId ? `/boardviews/viewer/${boardId}?net=${encodeURIComponent(net.name)}` : `/boardviews/${key}`,
        kw: [net.name, net.description, alias, ...comps.slice(0, 8)].join(' '),
      });
    }
  }

  void brand;
}

const stamp = new Date().toISOString();
// Public assets are served with a one-year immutable cache, so every generated
// file is requested with this stamp; regenerating changes it and busts the cache.
mkdirSync('src/generated', { recursive: true });
writeFileSync(
  'src/generated/assetVersion.ts',
  `// Generated by scripts/gen-search-index.ts — do not edit by hand.\nexport const ASSET_VERSION = '${stamp}';\n`
);

const out = {
  version: 1,
  generatedAt: stamp,
  models,
  entries,
};

mkdirSync('public/assets/search', { recursive: true });
const json = JSON.stringify(out);
writeFileSync('public/assets/search/technical-index.json', json);
console.log(
  `entries ${entries.length} · models ${models.length} · ${(json.length / 1024).toFixed(0)} KB`
);

/* ------------------------------------------------------------------ *
 * Part cards: everything the diagnostic card needs about one designator,
 * assembled here so the viewer does not have to load a whole guide to
 * answer "what is this part and what does it do when it fails".
 * ------------------------------------------------------------------ */

export interface PartCardFacts {
  designator: string;
  kind: string;
  package: string;
  side: string;
  value: string;
  description: string;
  partCode?: string;
  partDescEn?: string;
  circuitAr?: string;
  sectionAr?: string;
  chains: Array<{ model: string; id: string; anchor: string; title: string; steps: number[] }>;
  siblings: Array<{ designator: string; code: string; desc: string }>;
  /** Pins are read from the board document at render time, not duplicated here. */
  pins?: Array<{ number: string; net: string; refValue?: string }>;
  guide?: {
    nameAr: string;
    kindAr: string;
    role: string;
    caveat: string;
    probe: Array<{ pin: string; net: string; why: string }>;
    faults: Array<{ id: string; symptom: string; causes: string[]; measure: string; decision: string }>;
  };
}

const partCards: Record<string, Record<string, PartCardFacts>> = {};

for (const [key, payload] of Object.entries(boardPayloads)) {
  const doc = guideDocs[key];
  const modelTitle = models.find((m) => m.key === key)?.title ?? key;
  void modelTitle;
  const circuitName = new Map((payload.circuits ?? []).map((c) => [c.slug, c.nameAr]));
  const sectionName = new Map((payload.sections ?? []).map((sec) => [sec.slug, sec.nameAr]));

  // designator -> part code + English description, straight from the part list
  const partRowByDesignator = new Map<string, { code: string; desc: string }>();
  for (const row of doc?.partList?.rows ?? []) {
    for (const raw of row.designators ?? []) {
      const code = raw.trim().split(/\s+/)[0];
      if (code) partRowByDesignator.set(code.toUpperCase(), { code: row.code, desc: row.desc });
    }
  }

  // which fault chains name this designator, and at which step
  const chainsByDesignator = new Map<string, PartCardFacts['chains']>();
  for (const section of doc?.sections ?? []) {
    for (const topic of section.topics) {
      const steps = topic.kind === 'fault' ? topic.chain?.steps ?? [] : [];
      for (const step of steps) {
        for (const d of step.designators ?? []) {
          const id = d.toUpperCase();
          const list = chainsByDesignator.get(id) ?? [];
          const existing = list.find((c) => c.id === topic.id);
          if (existing) {
            if (!existing.steps.includes(step.n)) existing.steps.push(step.n);
          } else {
            list.push({ model: key, id: topic.id, anchor: topic.anchor, title: topic.title, steps: [step.n] });
          }
          chainsByDesignator.set(id, list);
        }
      }
      if (topic.kind === 'component' && topic.component) {
        const c = topic.component;
        const id = c.designator.toUpperCase();
        const list = chainsByDesignator.get(id) ?? [];
        list.push({ model: key, id: topic.id, anchor: topic.anchor, title: topic.title, steps: [] });
        chainsByDesignator.set(id, list);
      }
    }
  }

  const byDesignator = new Map<string, PartCardFacts>();
  const codeByDesignator = new Map<string, string>();

  for (const comp of payload.components ?? []) {
    const partRow = partRowByDesignator.get(comp.designator.toUpperCase());
    if (partRow) codeByDesignator.set(comp.designator.toUpperCase(), partRow.code);
    byDesignator.set(comp.designator.toUpperCase(), {
      designator: comp.designator,
      kind: comp.kind,
      package: comp.package ?? '',
      side: comp.side ?? '',
      value: comp.value ?? '',
      description: comp.description ?? '',
      partCode: partRow?.code,
      partDescEn: partRow?.desc,
      circuitAr: circuitName.get(comp.circuitSlug ?? ''),
      sectionAr: sectionName.get(comp.sectionSlug ?? ''),
      chains: chainsByDesignator.get(comp.designator.toUpperCase()) ?? [],
      siblings: [],
    });
  }

  // Guide component cards (iPhone) carry a written role, probe list and faults.
  for (const section of doc?.sections ?? []) {
    for (const topic of section.topics) {
      if (topic.kind !== 'component' || !topic.component) continue;
      const c = topic.component;
      const id = c.designator.toUpperCase();
      const existing = byDesignator.get(id);
      const facts: PartCardFacts =
        existing ?? {
          designator: c.designator,
          kind: 'ic',
          package: '',
          side: '',
          value: '',
          description: '',
          chains: [],
          siblings: [],
          pins: [],
        };
      facts.guide = {
        nameAr: c.nameAr,
        kindAr: c.kindAr,
        role: c.role,
        caveat: c.caveat,
        probe: c.probe,
        faults: c.faults.map((f) => ({
          id: f.id,
          symptom: f.symptom,
          causes: f.causes,
          measure: f.measure,
          decision: f.decision,
        })),
      };
      byDesignator.set(id, facts);
    }
  }

  // Designators the guide names but the board payload does not draw (756 in the
  // part list, 396 on the board). Their card is honest about what is missing.
  for (const row of doc?.partList?.rows ?? []) {
    for (const raw of row.designators ?? []) {
      const code = raw.trim().split(/\s+/)[0];
      if (!code) continue;
      const id = code.toUpperCase();
      if (byDesignator.has(id)) continue;
      byDesignator.set(id, {
        designator: code,
        kind: '',
        package: '',
        side: '',
        value: '',
        description: '',
        partCode: row.code,
        partDescEn: row.desc,
        chains: chainsByDesignator.get(id) ?? [],
        siblings: [],
      });
    }
  }

  // Parts that get replaced alongside it: same circuit, from the part list.
  for (const facts of byDesignator.values()) {
    const source = (payload.components ?? []).find((c) => c.designator === facts.designator);
    const circuit = source?.circuitSlug;
    if (!circuit) continue;
    facts.siblings = (payload.components ?? [])
      .filter((c) => c.circuitSlug === circuit && c.designator !== facts.designator)
      .map((c) => {
        const row = partRowByDesignator.get(c.designator.toUpperCase());
        return row
          ? { designator: c.designator, code: row.code, desc: descArOf(row.desc) ?? row.desc }
          : null;
      })
      .filter((v): v is { designator: string; code: string; desc: string } => Boolean(v))
      .slice(0, 8);
  }

  // A card with no part code, no guide text and no chain touching it would say
  // nothing the board document does not already say, so it is not shipped.
  const kept = [...byDesignator.entries()].filter(
    ([, facts]) => Boolean(facts.partCode) || Boolean(facts.guide) || facts.chains.length > 0
  );
  partCards[key] = Object.fromEntries(kept);
}

const cardsJson = JSON.stringify({ version: 1, generatedAt: stamp, models: partCards });
writeFileSync('public/assets/search/part-cards.json', cardsJson);
console.log(
  `part cards ${Object.values(partCards).reduce((n, m) => n + Object.keys(m).length, 0)} · ${(cardsJson.length / 1024).toFixed(0)} KB`
);
