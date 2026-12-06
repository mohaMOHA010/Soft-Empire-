export type BoardSide = 'top' | 'bottom';
export type ViewerMode = 'pcb' | 'schematic';
export type ViewerTool = 'select' | 'pan';
export type NetKind = 'power' | 'ground' | 'signal';

export type ComponentKind =
  | 'bga'
  | 'ic'
  | 'inductor'
  | 'capacitor'
  | 'resistor'
  | 'connector'
  | 'diode'
  | 'testpoint'
  | 'oscillator';

export interface BoardSectionBBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BoardNet {
  id: string;
  name: string;
  description: string;
  kind: NetKind;
}

export interface BoardCircuitMeta {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  icon: string;
  sortOrder: number;
  sectionsCount: number;
  componentsCount: number;
}

export interface BoardSectionMeta {
  id: string;
  circuitId: string;
  circuitSlug: string;
  slug: string;
  nameAr: string;
  description?: string;
  bbox: BoardSectionBBox;
  sortOrder: number;
}

export interface BoardPin {
  id: string;
  componentId: string;
  designator: string;
  pinNumber: string;
  netId?: string;
  net: string;
  netKind?: NetKind;
  rx: number;
  ry: number;
  rw: number;
  rh: number;
  x?: number;
  y?: number;
  diodeValue?: string;
  resistanceValue?: string;
  refValue?: string;
  badgeTone?: 'red' | 'yellow';
}

export interface BoardComponent {
  id: string;
  designator: string;
  kind: ComponentKind;
  side: BoardSide;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
  value: string;
  package: string;
  description: string;
  sectionId?: string | null;
  sectionSlug?: string | null;
  circuitSlug?: string | null;
  isKey?: boolean;
  pins: BoardPin[];
  ballGrid?: { cols: number; rows: number };
}

export interface ShieldCan {
  id: string;
  label: string;
  side: BoardSide;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SchematicBlock {
  id: string;
  designator: string;
  title: string;
  subtitle: string;
  x: number;
  y: number;
  w: number;
  h: number;
  accent: string;
  pins: Array<{
    pinNumber: string;
    net: string;
    side: 'left' | 'right';
    diodeValue?: string;
  }>;
}

export interface BoardviewDocument {
  id: string;
  brandName: string;
  brandSlug: string;
  modelName: string;
  modelSlug: string;
  boardVersion: string;
  width: number;
  height: number;
  notchType: 'l-shape' | 'sandwich' | 'dual-cut';
  shieldCans: ShieldCan[];
  components: BoardComponent[];
  schematicBlocks: SchematicBlock[];
  circuits?: BoardCircuitMeta[];
  sections?: BoardSectionMeta[];
  nets?: BoardNet[];
}

export interface DeviceCircuitsResponse {
  board: {
    id: number;
    modelId: number;
    boardVersion: string;
    accessLevel: string;
    status: string;
  };
  model: {
    id: number;
    name: string;
    displayName: string;
    modelNumber: string;
    slug: string;
    chipset: string;
    year: number;
    imageUrl: string;
  };
  brand: {
    id: number;
    slug: string;
    name: string;
    nameAr: string;
    nameEn: string;
    accentColor: string;
  };
  circuits: BoardCircuitMeta[];
  totalComponentsCount: number;
}

export interface CircuitSectionCard {
  id: number | string;
  circuitId: number | string;
  slug: string;
  nameAr: string;
  description: string;
  bbox: BoardSectionBBox;
  sortOrder: number;
  componentCount: number;
  keyComponents: Array<{
    id: string;
    designator: string;
    kind: ComponentKind;
    value: string;
    package: string;
    description: string;
    side: BoardSide;
  }>;
  previewComponents: Array<{
    designator: string;
    kind: ComponentKind;
    x: number;
    y: number;
    w: number;
    h: number;
    isKey?: boolean;
  }>;
  previewTraces: Array<Array<{ x: number; y: number }>>;
}

export interface CircuitSectionsResponse {
  board: {
    id: number;
    boardVersion: string;
    accessLevel: string;
  };
  model: {
    id: number;
    displayName: string;
    modelNumber: string;
    slug: string;
    chipset: string;
  };
  brand: {
    slug: string;
    nameAr: string;
    nameEn: string;
    accentColor: string;
  };
  circuit: BoardCircuitMeta;
  sections: CircuitSectionCard[];
}

export interface ViewerLayers {
  silkscreen: boolean;
  outlines: boolean;
  pinNumbers: boolean;
  netNames: boolean;
  measurements: boolean;
  netLines: boolean;
}

export interface PinCustomData {
  diodeMeasured?: string;
  resistanceMeasured?: string;
  note?: string;
  updatedAt: string;
}

export interface BoardBookmark {
  id: string;
  targetType: 'component' | 'pin' | 'net';
  label: string;
  sublabel: string;
  side: BoardSide;
  x: number;
  y: number;
  componentId?: string;
  pinId?: string;
  netName?: string;
  createdAt: string;
}

export interface SavedViewState {
  scale: number;
  x: number;
  y: number;
  rotation: 0 | 90 | 180 | 270;
  side: BoardSide;
  mode: ViewerMode;
  layers: ViewerLayers;
}
