import type {
  BoardComponent,
  BoardNet,
  BoardPin,
  BoardviewDocument,
  NetKind,
} from '../types/boardview';

export interface CircuitCatalogItem {
  slug: string;
  nameAr: string;
  nameEn: string;
  icon: string;
  sortOrder: number;
}

export const CIRCUIT_CATEGORIES: CircuitCatalogItem[] = [
  { slug: 'power', nameAr: 'الطاقة', nameEn: 'PMIC / Power', icon: 'Zap', sortOrder: 1 },
  { slug: 'charging', nameAr: 'الشحن', nameEn: 'Charging', icon: 'BatteryCharging', sortOrder: 2 },
  { slug: 'cpu-memory', nameAr: 'المعالج والذاكرة', nameEn: 'CPU & Memory', icon: 'Cpu', sortOrder: 3 },
  { slug: 'display', nameAr: 'الشاشة والإضاءة', nameEn: 'Display & Backlight', icon: 'Monitor', sortOrder: 4 },
  { slug: 'audio', nameAr: 'الصوت', nameEn: 'Audio', icon: 'Volume2', sortOrder: 5 },
  { slug: 'rf-network', nameAr: 'الشبكة والإشارة', nameEn: 'RF / Network', icon: 'Signal', sortOrder: 6 },
  { slug: 'wifi-bt', nameAr: 'الواي فاي والبلوتوث', nameEn: 'Wi-Fi & Bluetooth', icon: 'Wifi', sortOrder: 7 },
  { slug: 'cameras', nameAr: 'الكاميرات', nameEn: 'Cameras', icon: 'Camera', sortOrder: 8 },
  { slug: 'sensors', nameAr: 'الحساسات', nameEn: 'Sensors', icon: 'Compass', sortOrder: 9 },
  { slug: 'fingerprint', nameAr: 'بصمة', nameEn: 'Fingerprint', icon: 'Fingerprint', sortOrder: 10 },
  { slug: 'usb-connectors', nameAr: 'USB والـ Connectors', nameEn: 'USB & Connectors', icon: 'Usb', sortOrder: 11 },
  { slug: 'vibration', nameAr: 'الاهتزاز', nameEn: 'Vibration', icon: 'Vibrate', sortOrder: 12 },
];

export interface TracePoint {
  x: number;
  y: number;
}

export type OrthogonalPolyline = TracePoint[];

/**
 * Derives clean orthogonal (Manhattan-routed) PCB trace polylines connecting a set of pin coordinates
 * via a Manhattan Minimum Spanning Tree (Prim's algorithm). Strictly 90-degree segments, no diagonals.
 *
 * The MST below is O(n^3) in the number of distinct pin points. A ground plane net on a modern
 * board (iPhone 11 Pro: GND = 3560 pins) costs ~50s of blocked main thread for a result that is
 * never drawn (GND is skipped by the renderer) and would be unreadable spaghetti anyway. Nets
 * beyond MAX_TRACE_POINTS are therefore left unrouted instead of freezing the viewer.
 */
export const MAX_TRACE_POINTS = 240;

export function computeOrthogonalNetTraces(
  points: TracePoint[]
): OrthogonalPolyline[] {
  if (points.length < 2) return [];

  // Deduplicate exact overlapping points
  const unique: TracePoint[] = [];
  const seen = new Set<string>();
  for (const p of points) {
    const key = `${Math.round(p.x)}:${Math.round(p.y)}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push({ x: Math.round(p.x), y: Math.round(p.y) });
    }
  }
  if (unique.length < 2) return [];
  if (unique.length > MAX_TRACE_POINTS) return [];

  const n = unique.length;
  const visited = new Array<boolean>(n).fill(false);
  visited[0] = true;
  const edges: Array<[TracePoint, TracePoint]> = [];

  for (let step = 1; step < n; step++) {
    let bestU = -1;
    let bestV = -1;
    let bestDist = Infinity;

    for (let u = 0; u < n; u++) {
      if (!visited[u]) continue;
      for (let v = 0; v < n; v++) {
        if (visited[v]) continue;
        const dist =
          Math.abs(unique[u].x - unique[v].x) +
          Math.abs(unique[u].y - unique[v].y);
        if (dist < bestDist) {
          bestDist = dist;
          bestU = u;
          bestV = v;
        }
      }
    }

    if (bestU !== -1 && bestV !== -1) {
      visited[bestV] = true;
      edges.push([unique[bestU], unique[bestV]]);
    }
  }

  return edges.map(([a, b], idx) => {
    if (a.x === b.x || a.y === b.y) {
      return [a, b];
    }
    // Alternate between mid-X Z-routing and clean L-bend for uncluttered PCB bus appearance
    if (Math.abs(a.x - b.x) >= Math.abs(a.y - b.y)) {
      const midX = Math.round((a.x + b.x) / 2) + (idx % 2 === 0 ? 0 : 4);
      return [a, { x: midX, y: a.y }, { x: midX, y: b.y }, b];
    }
    const midY = Math.round((a.y + b.y) / 2) + (idx % 2 === 0 ? 0 : 4);
    return [a, { x: a.x, y: midY }, { x: b.x, y: midY }, b];
  });
}

export type PowerChainStageId = 'source' | 'inductor' | 'capacitor' | 'load';

export interface PowerChainStage {
  stage: PowerChainStageId;
  titleAr: string;
  items: Array<{
    component: BoardComponent;
    pin: BoardPin;
  }>;
}

const SOURCE_DESIGNATORS = new Set(['J7001', 'J8001', 'U202']);

export function inferNetKind(netName: string, nets?: BoardNet[]): NetKind {
  const found = nets?.find((n) => n.name === netName);
  if (found) return found.kind;
  const upper = netName.toUpperCase();
  if (upper === 'GND' || upper.startsWith('GND_') || upper === 'VSS') {
    return 'ground';
  }
  if (
    upper.startsWith('VBUS') ||
    upper.startsWith('VBAT') ||
    upper.startsWith('VPH') ||
    upper.startsWith('VDD') ||
    upper.startsWith('VSW') ||
    upper.startsWith('VIO') ||
    upper.startsWith('VEMC') ||
    upper.startsWith('VSYS') ||
    upper.startsWith('LCD_ELV') ||
    upper.startsWith('LCD_BL') ||
    upper.startsWith('LCD_VIO') ||
    upper.includes('PWR') ||
    upper.startsWith('BL_SW')
  ) {
    return 'power';
  }
  return 'signal';
}

function classifyPowerStage(
  netName: string,
  comp: BoardComponent
): PowerChainStageId {
  const upperNet = netName.toUpperCase();
  const des = comp.designator.toUpperCase();

  if (comp.kind === 'inductor' || comp.kind === 'diode') {
    return 'inductor';
  }
  if (
    comp.kind === 'capacitor' ||
    comp.kind === 'resistor' ||
    comp.kind === 'testpoint'
  ) {
    return 'capacitor';
  }
  if (comp.kind === 'connector') {
    if (upperNet.startsWith('VBUS') || upperNet.startsWith('VBAT')) {
      return 'source';
    }
    return 'load';
  }

  // IC / BGA classification by rail hierarchy
  if (SOURCE_DESIGNATORS.has(des)) {
    return 'source';
  }
  if (des === 'U201' && (upperNet === 'VPH_PWR' || upperNet === 'VBAT' || upperNet === 'CHG_LX')) {
    return 'source';
  }
  if (
    des === 'U301' &&
    (upperNet.startsWith('VSW_') ||
      upperNet.startsWith('VDD_') ||
      upperNet.startsWith('VIO') ||
      upperNet.startsWith('VEMC'))
  ) {
    return 'source';
  }
  if (
    des === 'U302' &&
    (upperNet === 'LCD_VIO_1V8' || upperNet === 'VEMC_3V0')
  ) {
    return 'source';
  }
  if (des === 'U303' && upperNet === 'VDDQ_1V1') {
    return 'source';
  }
  if (
    des === 'U401' &&
    (upperNet.startsWith('LCD_ELV') || upperNet === 'LCD_BL_ANODE' || upperNet === 'BL_SW')
  ) {
    return 'source';
  }
  return 'load';
}

export function buildPowerPathChain(
  netName: string,
  doc: BoardviewDocument
): PowerChainStage[] | null {
  const kind = inferNetKind(netName, doc.nets);
  if (kind !== 'power') return null;

  const buckets: Record<PowerChainStageId, Array<{ component: BoardComponent; pin: BoardPin }>> = {
    source: [],
    inductor: [],
    capacitor: [],
    load: [],
  };

  for (const comp of doc.components) {
    const matchingPin = comp.pins.find((p) => p.net === netName);
    if (!matchingPin) continue;
    const stage = classifyPowerStage(netName, comp);
    buckets[stage].push({ component: comp, pin: matchingPin });
  }

  const ordered: PowerChainStage[] = [
    { stage: 'source', titleAr: 'مصدر التغذية', items: buckets.source },
    { stage: 'inductor', titleAr: 'ملف / دايود', items: buckets.inductor },
    { stage: 'capacitor', titleAr: 'مكثفات ومقاومات', items: buckets.capacitor },
    { stage: 'load', titleAr: 'الحِمل (IC / FPC)', items: buckets.load },
  ];

  const nonEmpty = ordered.filter((s) => s.items.length > 0);
  return nonEmpty.length > 0 ? nonEmpty : null;
}
