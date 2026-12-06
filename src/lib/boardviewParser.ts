import type {
  BoardComponent,
  BoardPin,
  BoardSide,
  BoardviewDocument,
  ComponentKind,
  SchematicBlock,
  ShieldCan,
} from '../types/boardview';

export interface BoardviewValidationReport {
  isValid: boolean;
  detectedFormat: 'json' | 'asc' | 'bv' | 'cad' | 'fz' | 'csv';
  componentsCount: number;
  pinsCount: number;
  netsCount: number;
  topComponentsCount: number;
  bottomComponentsCount: number;
  unnamedPinsCount: number;
  duplicateDesignators: string[];
  errors: string[];
  warnings: string[];
  topNets: Array<{ net: string; pinsCount: number }>;
}

export interface BoardviewParseResult {
  document: BoardviewDocument | null;
  report: BoardviewValidationReport;
}

function inferKind(designator: string, explicitKind?: string): ComponentKind {
  if (explicitKind) {
    const k = explicitKind.toLowerCase().trim();
    if (
      k === 'bga' ||
      k === 'ic' ||
      k === 'inductor' ||
      k === 'capacitor' ||
      k === 'resistor' ||
      k === 'connector' ||
      k === 'diode' ||
      k === 'testpoint'
    ) {
      return k;
    }
  }
  const d = designator.toUpperCase();
  if (d.startsWith('U') || d.startsWith('IC')) return 'bga';
  if (d.startsWith('J') || d.startsWith('CN') || d.startsWith('CON') || d.startsWith('FPC'))
    return 'connector';
  if (d.startsWith('L')) return 'inductor';
  if (d.startsWith('R')) return 'resistor';
  if (d.startsWith('D') || d.startsWith('ZD') || d.startsWith('TVS')) return 'diode';
  if (d.startsWith('TP')) return 'testpoint';
  return 'capacitor';
}

function inferSide(raw?: string): BoardSide {
  const s = (raw || '').toLowerCase().trim();
  if (s === 'bottom' || s === 'bot' || s === 'b' || s === '2' || s === 'down') {
    return 'bottom';
  }
  return 'top';
}

function defaultDimensions(kind: ComponentKind): { w: number; h: number } {
  switch (kind) {
    case 'bga':
      return { w: 120, h: 120 };
    case 'ic':
      return { w: 72, h: 56 };
    case 'connector':
      return { w: 130, h: 42 };
    case 'inductor':
      return { w: 34, h: 30 };
    case 'testpoint':
      return { w: 16, h: 16 };
    case 'diode':
      return { w: 22, h: 14 };
    default:
      return { w: 18, h: 10 };
  }
}

function normalizeCoordinates(components: BoardComponent[]): BoardComponent[] {
  if (components.length === 0) return components;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const c of components) {
    minX = Math.min(minX, c.x);
    minY = Math.min(minY, c.y);
    maxX = Math.max(maxX, c.x + c.w);
    maxY = Math.max(maxY, c.y + c.h);
  }

  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);

  const needsScale =
    minX < 80 || maxX > 1490 || minY < 80 || maxY > 860 || spanX < 350 || spanY < 220;

  if (!needsScale) return components;

  const targetW = 1240;
  const targetH = 660;
  const scale = Math.min(targetW / spanX, targetH / spanY);
  const offsetX = 180 + (targetW - spanX * scale) / 2 - minX * scale;
  const offsetY = 150 + (targetH - spanY * scale) / 2 - minY * scale;

  return components.map((c) => {
    const nx = Math.round(c.x * scale + offsetX);
    const ny = Math.round(c.y * scale + offsetY);
    const nw = Math.max(12, Math.round(c.w * scale));
    const nh = Math.max(10, Math.round(c.h * scale));
    return {
      ...c,
      x: nx,
      y: ny,
      w: nw,
      h: nh,
      pins: c.pins.map((p) => ({
        ...p,
        rx: Math.round(p.rx * scale),
        ry: Math.round(p.ry * scale),
        rw: Math.max(5, Math.round(p.rw * scale)),
        rh: Math.max(5, Math.round(p.rh * scale)),
      })),
    };
  });
}

function buildAutoSchematicBlocks(components: BoardComponent[]): SchematicBlock[] {
  const major = components
    .filter((c) => c.kind === 'bga' || c.kind === 'ic' || c.kind === 'connector')
    .slice(0, 6);

  const sourceList = major.length > 0 ? major : components.slice(0, 4);
  return sourceList.map((comp, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 110 + col * 500;
    const y = 90 + row * 430;
    const blockPins = comp.pins.slice(0, 6).map((p, pIdx) => ({
      pinNumber: p.pinNumber,
      net: p.net,
      side: (pIdx % 2 === 0 ? 'left' : 'right') as 'left' | 'right',
      diodeValue: p.diodeValue,
    }));
    const rowsCount = Math.max(2, Math.ceil(blockPins.length / 2));
    return {
      id: `sch-${comp.id}`,
      designator: comp.designator,
      title: comp.value || comp.designator,
      subtitle: comp.package || comp.kind.toUpperCase(),
      x,
      y,
      w: 360,
      h: 95 + rowsCount * 44,
      accent: idx % 2 === 0 ? '#2F6BFF' : '#22D3EE',
      pins: blockPins,
    };
  });
}

function buildReportAndDocument(
  detectedFormat: BoardviewValidationReport['detectedFormat'],
  rawComponents: BoardComponent[],
  meta: {
    boardId: string;
    brandName: string;
    brandSlug: string;
    modelName: string;
    modelSlug: string;
    boardVersion: string;
    shieldCans?: ShieldCan[];
    schematicBlocks?: SchematicBlock[];
    notchType?: 'l-shape' | 'sandwich' | 'dual-cut';
  },
  extraErrors: string[],
  extraWarnings: string[]
): BoardviewParseResult {
  const errors = [...extraErrors];
  const warnings = [...extraWarnings];

  if (rawComponents.length === 0) {
    errors.push('لم يتم العثور على أي مكونات (Components) صالحة داخل الملف.');
  }

  const seenDesignators = new Set<string>();
  const duplicateSet = new Set<string>();
  let pinsCount = 0;
  let unnamedPinsCount = 0;
  let topCount = 0;
  let bottomCount = 0;
  const netCounts = new Map<string, number>();

  for (const comp of rawComponents) {
    const key = `${comp.designator}:${comp.side}`;
    if (seenDesignators.has(key)) {
      duplicateSet.add(comp.designator);
    } else {
      seenDesignators.add(key);
    }
    if (comp.side === 'top') topCount++;
    else bottomCount++;

    for (const pin of comp.pins) {
      pinsCount++;
      const netTrim = (pin.net || '').trim();
      if (!netTrim || netTrim === 'NC' || netTrim === 'UNNAMED') {
        unnamedPinsCount++;
      } else {
        netCounts.set(netTrim, (netCounts.get(netTrim) ?? 0) + 1);
      }
    }
  }

  if (pinsCount === 0 && rawComponents.length > 0) {
    warnings.push('تم تحليل المكونات بدون أرجل (Pins) — لن تعمل خطوط تتبع المسارات حتى إضافة الأرجل.');
  }
  if (duplicateSet.size > 0) {
    warnings.push(
      `توجد رموز مكونات مكررة على نفس الوجه: ${Array.from(duplicateSet).slice(0, 6).join(', ')}`
    );
  }
  if (unnamedPinsCount > 0) {
    warnings.push(`يوجد ${unnamedPinsCount} رجل غير مسماة أو NC داخل الملف.`);
  }

  const normalized = normalizeCoordinates(rawComponents);
  const topNets = Array.from(netCounts.entries())
    .filter(([name]) => name !== 'GND')
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([net, pinsCount]) => ({ net, pinsCount }));

  const isValid = errors.length === 0 && normalized.length > 0;
  const doc: BoardviewDocument | null = isValid
    ? {
        id: meta.boardId,
        brandName: meta.brandName,
        brandSlug: meta.brandSlug,
        modelName: meta.modelName,
        modelSlug: meta.modelSlug,
        boardVersion: meta.boardVersion,
        width: 1600,
        height: 980,
        notchType: meta.notchType ?? 'l-shape',
        shieldCans: meta.shieldCans ?? [],
        components: normalized,
        schematicBlocks:
          meta.schematicBlocks && meta.schematicBlocks.length > 0
            ? meta.schematicBlocks
            : buildAutoSchematicBlocks(normalized),
      }
    : null;

  return {
    document: doc,
    report: {
      isValid,
      detectedFormat,
      componentsCount: normalized.length,
      pinsCount,
      netsCount: netCounts.size,
      topComponentsCount: topCount,
      bottomComponentsCount: bottomCount,
      unnamedPinsCount,
      duplicateDesignators: Array.from(duplicateSet),
      errors,
      warnings,
      topNets,
    },
  };
}

export function parseBoardviewContent(
  rawText: string,
  fileName: string,
  meta: {
    boardId: string;
    brandName: string;
    brandSlug: string;
    modelName: string;
    modelSlug: string;
    boardVersion: string;
  }
): BoardviewParseResult {
  const trimmed = rawText.trim();
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!trimmed) {
    return buildReportAndDocument('json', [], meta, ['الملف فارغ ولا يحتوي على بيانات.'], []);
  }

  // 1. JSON Format
  if (ext === 'json' || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const rawList = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.components)
        ? parsed.components
        : [];

      const components: BoardComponent[] = rawList.map((item, idx) => {
        const rec = item as Record<string, unknown>;
        const designator = String(rec.designator || rec.name || rec.ref || `C${idx + 1}`).trim();
        const kind = inferKind(designator, typeof rec.kind === 'string' ? rec.kind : undefined);
        const side = inferSide(typeof rec.side === 'string' ? rec.side : undefined);
        const defDim = defaultDimensions(kind);
        const w = Number(rec.w ?? rec.width) || defDim.w;
        const h = Number(rec.h ?? rec.height) || defDim.h;
        const x = Number(rec.x) || 220 + (idx % 10) * 110;
        const y = Number(rec.y) || 180 + Math.floor(idx / 10) * 90;
        const compId = String(rec.id || `${side}-${designator}-${idx}`);

        const rawPins = Array.isArray(rec.pins) ? rec.pins : [];
        const pins: BoardPin[] = rawPins.map((p, pIdx) => {
          const pRec = p as Record<string, unknown>;
          const pinNumber = String(pRec.pinNumber ?? pRec.pin ?? pRec.num ?? pIdx + 1);
          const rw = Number(pRec.rw) || Math.min(12, Math.max(7, w / 3));
          const rh = Number(pRec.rh) || Math.min(12, Math.max(7, h / 3));
          const rx =
            pRec.rx !== undefined
              ? Number(pRec.rx)
              : pRec.x !== undefined
              ? Number(pRec.x) - x
              : 4 + (pIdx % 4) * (rw + 4);
          const ry =
            pRec.ry !== undefined
              ? Number(pRec.ry)
              : pRec.y !== undefined
              ? Number(pRec.y) - y
              : 4 + Math.floor(pIdx / 4) * (rh + 4);
          const diodeValue =
            typeof pRec.diodeValue === 'string'
              ? pRec.diodeValue
              : typeof pRec.diode === 'string'
              ? pRec.diode
              : undefined;
          return {
            id: String(pRec.id || `${compId}-p-${pinNumber}-${pIdx}`),
            componentId: compId,
            designator,
            pinNumber,
            net: String(pRec.net || pRec.signal || 'NC').trim(),
            rx,
            ry,
            rw,
            rh,
            diodeValue,
            resistanceValue:
              typeof pRec.resistanceValue === 'string' ? pRec.resistanceValue : undefined,
            badgeTone:
              pRec.badgeTone === 'red' || pRec.badgeTone === 'yellow'
                ? pRec.badgeTone
                : diodeValue
                ? 'yellow'
                : undefined,
          };
        });

        return {
          id: compId,
          designator,
          kind,
          side,
          x,
          y,
          w,
          h,
          value: String(rec.value || rec.part || designator),
          package: String(rec.package || kind.toUpperCase()),
          description: String(rec.description || `${designator} (${kind})`),
          pins,
          ballGrid:
            kind === 'bga'
              ? { cols: Math.max(4, Math.ceil(Math.sqrt(pins.length || 16))), rows: Math.max(4, Math.ceil(Math.sqrt(pins.length || 16))) }
              : undefined,
        };
      });

      return buildReportAndDocument(
        'json',
        components,
        {
          ...meta,
          shieldCans: Array.isArray(parsed.shieldCans)
            ? (parsed.shieldCans as ShieldCan[])
            : undefined,
          schematicBlocks: Array.isArray(parsed.schematicBlocks)
            ? (parsed.schematicBlocks as SchematicBlock[])
            : undefined,
          notchType:
            parsed.notchType === 'sandwich' || parsed.notchType === 'dual-cut'
              ? parsed.notchType
              : 'l-shape',
        },
        errors,
        warnings
      );
    } catch (err) {
      errors.push(
        `صيغة ملف JSON غير صالحة: ${err instanceof Error ? err.message : 'خطأ في التحليل'}`
      );
      return buildReportAndDocument('json', [], meta, errors, warnings);
    }
  }

  // 2. Text-based Boardview Formats (.asc, .bv, .cad, .fz, .csv, .txt)
  const detectedFormat: BoardviewValidationReport['detectedFormat'] =
    ext === 'asc' || ext === 'bv' || ext === 'cad' || ext === 'fz' || ext === 'csv'
      ? ext
      : trimmed.includes('PART ') || trimmed.includes('PIN ')
      ? 'asc'
      : 'csv';

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && !l.startsWith('//'));

  const compMap = new Map<string, BoardComponent>();
  const orphanPins: Array<{
    designator: string;
    pinNumber: string;
    net: string;
    x: number;
    y: number;
    side: BoardSide;
    diodeValue?: string;
  }> = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Skip CSV header row
    if (
      i === 0 &&
      /^(component|designator|part|ref)/i.test(line) &&
      /(pin|net)/i.test(line)
    ) {
      continue;
    }

    // PART / COMP keyword line: PART U100 420 260 140 140 top bga Snapdragon
    const upper = line.toUpperCase();
    if (upper.startsWith('PART ') || upper.startsWith('COMP ')) {
      const cols = line.split(/[\s,;]+/).filter(Boolean);
      const designator = cols[1];
      if (!designator) continue;
      const x = Number(cols[2]) || 240;
      const y = Number(cols[3]) || 220;
      const side = inferSide(cols[6] || cols[4]);
      const kind = inferKind(designator, cols[7]);
      const def = defaultDimensions(kind);
      const w = Number(cols[4]) > 5 ? Number(cols[4]) : def.w;
      const h = Number(cols[5]) > 5 ? Number(cols[5]) : def.h;
      const value = cols.slice(8).join(' ') || designator;
      const id = `${side}-${designator}`;
      compMap.set(id, {
        id,
        designator,
        kind,
        side,
        x,
        y,
        w,
        h,
        value,
        package: kind.toUpperCase(),
        description: `${designator} - ${value}`,
        pins: [],
      });
      continue;
    }

    // PIN keyword line: PIN U100 A1 VPH_PWR 430 272 top 0.365
    if (upper.startsWith('PIN ')) {
      const cols = line.split(/[\s,;]+/).filter(Boolean);
      const designator = cols[1];
      const pinNumber = cols[2] || '1';
      const net = cols[3] || 'NC';
      const px = Number(cols[4]) || 0;
      const py = Number(cols[5]) || 0;
      const side = inferSide(cols[6]);
      const diodeValue = cols[7];
      if (designator) {
        orphanPins.push({ designator, pinNumber, net, x: px, y: py, side, diodeValue });
      }
      continue;
    }

    // Delimited CSV / FZ / CAD row: Designator,Pin,Net,X,Y,Side,Diode,Value
    const cols = line.split(/[,;\t]+/).map((c) => c.trim());
    if (cols.length >= 3) {
      const designator = cols[0];
      const pinNumber = cols[1] || '1';
      const net = cols[2] || 'NC';
      const px = Number(cols[3]) || 250 + (i % 12) * 90;
      const py = Number(cols[4]) || 200 + Math.floor(i / 12) * 65;
      const side = inferSide(cols[5]);
      const diodeValue = cols[6] || undefined;
      orphanPins.push({ designator, pinNumber, net, x: px, y: py, side, diodeValue });
    }
  }

  // Group pins into components (creating bounding boxes if PART lines weren't provided)
  const groupedPins = new Map<string, typeof orphanPins>();
  for (const p of orphanPins) {
    const key = `${p.side}-${p.designator}`;
    const list = groupedPins.get(key) ?? [];
    list.push(p);
    groupedPins.set(key, list);
  }

  for (const [key, pinList] of groupedPins.entries()) {
    let comp = compMap.get(key);
    if (!comp) {
      const first = pinList[0];
      const kind = inferKind(first.designator);
      const def = defaultDimensions(kind);
      const xs = pinList.map((p) => p.x);
      const ys = pinList.map((p) => p.y);
      const minPx = Math.min(...xs);
      const maxPx = Math.max(...xs);
      const minPy = Math.min(...ys);
      const maxPy = Math.max(...ys);

      const x = minPx - 10;
      const y = minPy - 10;
      const w = Math.max(def.w, maxPx - minPx + 28);
      const h = Math.max(def.h, maxPy - minPy + 28);

      comp = {
        id: key,
        designator: first.designator,
        kind,
        side: first.side,
        x,
        y,
        w,
        h,
        value: first.designator,
        package: kind.toUpperCase(),
        description: `${first.designator} (${pinList.length} pins)`,
        pins: [],
      };
      compMap.set(key, comp);
    }

    pinList.forEach((p, idx) => {
      const padW = comp!.kind === 'bga' ? 10 : 12;
      const padH = comp!.kind === 'bga' ? 10 : 12;
      const rx = Math.max(2, Math.min(comp!.w - padW - 2, p.x - comp!.x));
      const ry = Math.max(2, Math.min(comp!.h - padH - 2, p.y - comp!.y));
      comp!.pins.push({
        id: `${comp!.id}-p-${p.pinNumber}-${idx}`,
        componentId: comp!.id,
        designator: comp!.designator,
        pinNumber: p.pinNumber,
        net: p.net,
        rx,
        ry,
        rw: padW,
        rh: padH,
        diodeValue: p.diodeValue,
        badgeTone: p.diodeValue ? 'red' : undefined,
      });
    });
  }

  const components = Array.from(compMap.values());
  return buildReportAndDocument(detectedFormat, components, meta, errors, warnings);
}

export const SAMPLE_BOARDVIEW_FILES: Array<{
  id: string;
  label: string;
  fileName: string;
  format: string;
  content: string;
}> = [
  {
    id: 'sample-asc',
    label: 'نموذج Landrex (.asc)',
    fileName: 'galaxy_a55_power_rail.asc',
    format: 'ASC',
    content: `# Landrex / OpenBoardView Sample Export
PART U100 420 260 150 150 top bga Exynos_1480
PART U201 760 280 96 96 top ic S2MPU15_PMIC
PART U305 1020 270 76 76 top ic SMB1396_Charger
PART L503 770 430 38 30 top inductor 1.0uH_Buck
PART C511 840 435 20 12 top capacitor 22uF_6.3V
PART J400 1080 560 140 46 top connector FPC_Battery_Display
PART TP101 660 320 16 16 bottom testpoint TP_VPH_PWR
PIN U100 A1 VDD_MAIN 434 276 top 0.182
PIN U100 A2 VPH_PWR 464 276 top 0.365
PIN U100 B1 I2C0_SDA 434 306 top 0.445
PIN U100 B2 I2C0_SCL 464 306 top 0.448
PIN U201 A1 VDD_MAIN 776 296 top 0.182
PIN U201 A2 VPH_PWR 806 296 top 0.365
PIN U201 B1 VBAT 776 326 top 0.392
PIN U201 B2 I2C0_SDA 806 326 top 0.445
PIN U305 1 VPH_PWR 1034 286 top 0.365
PIN U305 2 VBUS_USB_IN 1064 286 top 0.498
PIN U305 3 VBAT 1034 316 top 0.392
PIN L503 1 VDD_MAIN 774 438 top 0.182
PIN L503 2 VPH_PWR 794 438 top 0.365
PIN C511 1 VPH_PWR 842 437 top 0.365
PIN C511 2 GND 852 437 top 0.000
PIN J400 1 VBAT 1094 574 top 0.392
PIN J400 2 VBUS_USB_IN 1126 574 top 0.498
PIN J400 3 I2C0_SDA 1158 574 top 0.445
PIN TP101 1 VPH_PWR 664 324 bottom 0.365`,
  },
  {
    id: 'sample-csv',
    label: 'نموذج جدول أرجل (.csv)',
    fileName: 'redmi_note13_charging.csv',
    format: 'CSV',
    content: `Component,Pin,Net,X,Y,Side,Diode
U500,A1,VBUS_USB_IN,360,260,top,0.495
U500,A2,VPH_PWR,395,260,top,0.362
U500,B1,VBAT,360,295,top,0.390
C501,1,VBUS_USB_IN,480,260,top,0.495
C501,2,GND,495,260,top,0.000
L501,1,VPH_PWR,560,290,top,0.362
L501,2,VSYS_MAIN,585,290,top,0.358
J801,1,VBUS_USB_IN,760,420,top,0.495
J801,2,USB_DP,790,420,top,0.520
J801,3,USB_DM,820,420,top,0.522
U100,C4,VSYS_MAIN,620,500,bottom,0.358`,
  },
];
