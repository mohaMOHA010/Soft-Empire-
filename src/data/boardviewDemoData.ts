import type {
  BoardComponent,
  BoardPin,
  BoardSide,
  BoardviewDocument,
  SchematicBlock,
  ShieldCan,
} from '../types/boardview';

export interface DemoBoardPreset {
  id: string;
  boardIdHint: number;
  label: string;
  brandName: string;
  brandSlug: string;
  modelName: string;
  modelSlug: string;
  boardVersion: string;
  socName: string;
  pmicName: string;
  chargeIcName: string;
  notchType: 'l-shape' | 'sandwich' | 'dual-cut';
}

export const DEMO_BOARD_PRESETS: DemoBoardPreset[] = [
  {
    id: 'demo-s24-ultra',
    boardIdHint: 1,
    label: 'Samsung Galaxy S24 Ultra (SM-S928B)',
    brandName: 'Samsung',
    brandSlug: 'samsung',
    modelName: 'Galaxy S24 Ultra',
    modelSlug: 'galaxy-s24-ultra',
    boardVersion: 'Main Board Rev 1.0',
    socName: 'Snapdragon 8 Gen 3',
    pmicName: 'PM8550B + PMK8550',
    chargeIcName: 'SMB1396 Fast Charge',
    notchType: 'l-shape',
  },
  {
    id: 'demo-redmi-note-13-pro',
    boardIdHint: 25,
    label: 'Xiaomi Redmi Note 13 Pro+ (23090RA98G)',
    brandName: 'Xiaomi',
    brandSlug: 'xiaomi',
    modelName: 'Redmi Note 13 Pro+ 5G',
    modelSlug: 'redmi-note-13-pro-plus',
    boardVersion: 'Main Board Rev 1.0',
    socName: 'Dimensity 7200 Ultra',
    pmicName: 'MT6363 + MT6373',
    chargeIcName: 'MT6375 + SC8551',
    notchType: 'dual-cut',
  },
  {
    id: 'demo-iphone-15-pro-max',
    boardIdHint: 168,
    label: 'Apple iPhone 15 Pro Max (A3106)',
    brandName: 'Apple',
    brandSlug: 'apple',
    modelName: 'iPhone 15 Pro Max',
    modelSlug: 'iphone-15-pro-max',
    boardVersion: 'Logic Board Upper + Lower (Rev A)',
    socName: 'Apple A17 Pro',
    pmicName: '338S00946 PMIC',
    chargeIcName: 'SN2611A0 Hydra USB-C',
    notchType: 'sandwich',
  },
];

interface NetDef {
  name: string;
  diode: string;
  resistance: string;
  tone?: 'red' | 'yellow';
}

const PRIMARY_NETS: NetDef[] = [
  { name: 'VBAT', diode: '0.392', resistance: '4.2 kΩ', tone: 'red' },
  { name: 'VPH_PWR', diode: '0.365', resistance: '3.8 kΩ', tone: 'red' },
  { name: 'VDD_MAIN', diode: '0.182', resistance: '18.4 Ω', tone: 'red' },
  { name: 'VBUS_USB_IN', diode: '0.498', resistance: '12.6 kΩ', tone: 'red' },
  { name: 'PP_VDD_BOOST', diode: '0.340', resistance: '2.9 kΩ', tone: 'red' },
  { name: 'UFS_VCCQ_1V8', diode: '0.286', resistance: '420 Ω', tone: 'yellow' },
  { name: 'I2C0_SDA', diode: '0.445', resistance: '2.2 kΩ', tone: 'yellow' },
  { name: 'I2C0_SCL', diode: '0.448', resistance: '2.2 kΩ', tone: 'yellow' },
  { name: 'MIPI_DSI_D0_P', diode: '0.512', resistance: '100 Ω', tone: 'yellow' },
  { name: 'MIPI_DSI_D0_N', diode: '0.514', resistance: '100 Ω', tone: 'yellow' },
  { name: 'LCD_BL_ANODE', diode: '0.470', resistance: '8.4 kΩ', tone: 'red' },
  { name: 'CHG_STAT', diode: '0.560', resistance: '10 kΩ', tone: 'yellow' },
  { name: 'RF_ANT_MAIN', diode: '0.002', resistance: '0.4 Ω', tone: 'yellow' },
  { name: 'SPI_CLK_NFC', diode: '0.462', resistance: '1.5 kΩ', tone: 'yellow' },
  { name: 'PMIC_RESET_N', diode: '0.435', resistance: '4.7 kΩ', tone: 'yellow' },
  { name: 'GND', diode: '0.000', resistance: '0.1 Ω' },
];

function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeBgaPins(
  componentId: string,
  designator: string,
  w: number,
  h: number,
  cols: number,
  rows: number,
  priorityNets: NetDef[],
  rand: () => number
): BoardPin[] {
  const pins: BoardPin[] = [];
  const marginX = 14;
  const marginY = 14;
  const cellW = (w - marginX * 2) / cols;
  const cellH = (h - marginY * 2) / rows;
  const pinW = Math.min(cellW * 0.72, 13);
  const pinH = Math.min(cellH * 0.72, 13);
  const rowLetters = 'ABCDEFGHJKLMNPRTUVWY';

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Leave central thermal die zone sparser on large BGAs
      const isCenter =
        rows >= 10 &&
        cols >= 10 &&
        r >= Math.floor(rows * 0.34) &&
        r <= Math.floor(rows * 0.66) &&
        c >= Math.floor(cols * 0.34) &&
        c <= Math.floor(cols * 0.66);

      if (isCenter && (r + c) % 2 === 1) continue;

      const pinNumber = `${rowLetters[r % rowLetters.length]}${c + 1}`;
      const idx = r * cols + c;
      let netDef: NetDef;
      if (idx < priorityNets.length * 2) {
        netDef = priorityNets[idx % priorityNets.length];
      } else if (rand() < 0.28) {
        netDef = PRIMARY_NETS[PRIMARY_NETS.length - 1]; // GND
      } else {
        netDef = PRIMARY_NETS[Math.floor(rand() * (PRIMARY_NETS.length - 1))];
      }

      pins.push({
        id: `${componentId}-${pinNumber}`,
        componentId,
        designator,
        pinNumber,
        net: netDef.name,
        rx: marginX + c * cellW + (cellW - pinW) / 2,
        ry: marginY + r * cellH + (cellH - pinH) / 2,
        rw: pinW,
        rh: pinH,
        diodeValue: netDef.diode,
        resistanceValue: netDef.resistance,
        badgeTone: netDef.tone,
      });
    }
  }
  return pins;
}

function makeTwoPinComponent(
  id: string,
  designator: string,
  kind: 'capacitor' | 'resistor' | 'inductor' | 'diode',
  side: BoardSide,
  x: number,
  y: number,
  w: number,
  h: number,
  value: string,
  pkg: string,
  description: string,
  netA: NetDef,
  netB: NetDef,
  vertical: boolean
): BoardComponent {
  const pins: BoardPin[] = vertical
    ? [
        {
          id: `${id}-1`,
          componentId: id,
          designator,
          pinNumber: '1',
          net: netA.name,
          rx: 2,
          ry: 2,
          rw: w - 4,
          rh: h * 0.34,
          diodeValue: netA.diode,
          resistanceValue: netA.resistance,
          badgeTone: netA.tone,
        },
        {
          id: `${id}-2`,
          componentId: id,
          designator,
          pinNumber: '2',
          net: netB.name,
          rx: 2,
          ry: h * 0.64,
          rw: w - 4,
          rh: h * 0.34,
          diodeValue: netB.diode,
          resistanceValue: netB.resistance,
          badgeTone: netB.tone,
        },
      ]
    : [
        {
          id: `${id}-1`,
          componentId: id,
          designator,
          pinNumber: '1',
          net: netA.name,
          rx: 2,
          ry: 2,
          rw: w * 0.34,
          rh: h - 4,
          diodeValue: netA.diode,
          resistanceValue: netA.resistance,
          badgeTone: netA.tone,
        },
        {
          id: `${id}-2`,
          componentId: id,
          designator,
          pinNumber: '2',
          net: netB.name,
          rx: w * 0.64,
          ry: 2,
          rw: w * 0.34,
          rh: h - 4,
          diodeValue: netB.diode,
          resistanceValue: netB.resistance,
          badgeTone: netB.tone,
        },
      ];

  return {
    id,
    designator,
    kind,
    side,
    x,
    y,
    w,
    h,
    value,
    package: pkg,
    description,
    pins,
  };
}

function makeConnectorComponent(
  id: string,
  designator: string,
  side: BoardSide,
  x: number,
  y: number,
  w: number,
  h: number,
  pinCount: number,
  value: string,
  description: string,
  nets: NetDef[],
  rand: () => number
): BoardComponent {
  const pins: BoardPin[] = [];
  const half = Math.ceil(pinCount / 2);
  const horizontal = w >= h;
  const padGap = 4;

  for (let i = 0; i < pinCount; i++) {
    const row = i < half ? 0 : 1;
    const col = i < half ? i : i - half;
    const netDef =
      i < nets.length
        ? nets[i]
        : i % 4 === 0
        ? PRIMARY_NETS[PRIMARY_NETS.length - 1]
        : PRIMARY_NETS[Math.floor(rand() * (PRIMARY_NETS.length - 1))];

    if (horizontal) {
      const cellW = (w - 12) / half;
      const pw = Math.max(4, cellW - 2);
      const ph = (h - 14) / 2;
      pins.push({
        id: `${id}-${i + 1}`,
        componentId: id,
        designator,
        pinNumber: String(i + 1),
        net: netDef.name,
        rx: 6 + col * cellW + 1,
        ry: row === 0 ? 5 : h - 5 - ph,
        rw: pw,
        rh: ph,
        diodeValue: netDef.diode,
        resistanceValue: netDef.resistance,
        badgeTone: netDef.tone,
      });
    } else {
      const cellH = (h - 12) / half;
      const ph = Math.max(4, cellH - padGap / 2);
      const pw = (w - 14) / 2;
      pins.push({
        id: `${id}-${i + 1}`,
        componentId: id,
        designator,
        pinNumber: String(i + 1),
        net: netDef.name,
        rx: row === 0 ? 5 : w - 5 - pw,
        ry: 6 + col * cellH + 1,
        rw: pw,
        rh: ph,
        diodeValue: netDef.diode,
        resistanceValue: netDef.resistance,
        badgeTone: netDef.tone,
      });
    }
  }

  return {
    id,
    designator,
    kind: 'connector',
    side,
    x,
    y,
    w,
    h,
    value,
    package: `FPC-${pinCount}`,
    description,
    pins,
  };
}

export function buildBoardviewDocument(params: {
  boardId: string | number;
  brandName?: string;
  brandSlug?: string;
  modelName?: string;
  modelSlug?: string;
  boardVersion?: string;
}): BoardviewDocument {
  const numericSeed =
    typeof params.boardId === 'number'
      ? params.boardId
      : params.boardId
          .split('')
          .reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17);

  const preset =
    DEMO_BOARD_PRESETS.find((p) => p.id === String(params.boardId)) ??
    DEMO_BOARD_PRESETS[Math.abs(numericSeed) % DEMO_BOARD_PRESETS.length];

  const brandName = params.brandName || preset.brandName;
  const brandSlug = params.brandSlug || preset.brandSlug;
  const modelName = params.modelName || preset.modelName;
  const modelSlug = params.modelSlug || preset.modelSlug;
  const boardVersion = params.boardVersion || preset.boardVersion;

  const rand = seededRandom(numericSeed * 7919 + 101);
  const width = 1600;
  const height = 980;

  const shieldCans: ShieldCan[] = [
    { id: 'SH1', label: 'SH1 · SoC & RAM EMI SHIELD', side: 'top', x: 380, y: 150, w: 410, h: 370 },
    { id: 'SH2', label: 'SH2 · PMIC & POWER RAIL SHIELD', side: 'top', x: 835, y: 150, w: 340, h: 350 },
    { id: 'SH3', label: 'SH3 · RF TRANSCEIVER & FEM', side: 'top', x: 1215, y: 165, w: 260, h: 320 },
    { id: 'SH4', label: 'SH4 · NAND & CHARGING SHIELD', side: 'bottom', x: 420, y: 185, w: 460, h: 330 },
    { id: 'SH5', label: 'SH5 · DISPLAY & AUDIO SHIELD', side: 'bottom', x: 930, y: 185, w: 380, h: 310 },
  ];

  const components: BoardComponent[] = [];

  // 1. Major BGA & IC Packages (Top Side)
  components.push({
    id: 'U100',
    designator: 'U100',
    kind: 'bga',
    side: 'top',
    x: 425,
    y: 195,
    w: 290,
    h: 270,
    value: preset.socName,
    package: 'BGA-784 PoP',
    description: 'المعالج المركزي والذاكرة العشوائية المدمجة PoP — قلب منظومة التشغيل والبيانات.',
    ballGrid: { cols: 16, rows: 14 },
    pins: makeBgaPins('U100', 'U100', 290, 270, 16, 14, PRIMARY_NETS.slice(0, 12), rand),
  });

  components.push({
    id: 'U201',
    designator: 'U201',
    kind: 'bga',
    side: 'top',
    x: 870,
    y: 185,
    w: 175,
    h: 165,
    value: preset.pmicName,
    package: 'WLCSP-120',
    description: 'آيسي الباور الرئيسي PMIC المسؤول عن توليد خطوط تغذية المعالج والذاكرة.',
    ballGrid: { cols: 10, rows: 10 },
    pins: makeBgaPins('U201', 'U201', 175, 165, 10, 10, PRIMARY_NETS.slice(0, 10), rand),
  });

  components.push({
    id: 'U301',
    designator: 'U301',
    kind: 'bga',
    side: 'top',
    x: 1065,
    y: 195,
    w: 92,
    h: 92,
    value: preset.chargeIcName,
    package: 'WLCSP-64',
    description: 'منظم الشحن السريع وإدارة مسار VBUS_USB_IN وحماية الجهد الزائد.',
    ballGrid: { cols: 8, rows: 8 },
    pins: makeBgaPins('U301', 'U301', 92, 92, 8, 8, [PRIMARY_NETS[0], PRIMARY_NETS[1], PRIMARY_NETS[3], PRIMARY_NETS[11]], rand),
  });

  components.push({
    id: 'U401',
    designator: 'U401',
    kind: 'bga',
    side: 'top',
    x: 1245,
    y: 205,
    w: 120,
    h: 120,
    value: 'RF5520 Transceiver',
    package: 'BGA-96',
    description: 'معالج الترددات اللاسلكية لشبكات 4G / 5G واستقبال الإشارة.',
    ballGrid: { cols: 9, rows: 9 },
    pins: makeBgaPins('U401', 'U401', 120, 120, 9, 9, [PRIMARY_NETS[12], PRIMARY_NETS[1], PRIMARY_NETS[14]], rand),
  });

  components.push({
    id: 'U501',
    designator: 'U501',
    kind: 'ic',
    side: 'top',
    x: 1245,
    y: 365,
    w: 96,
    h: 72,
    value: 'SKY58255 PA',
    package: 'QFN-42',
    description: 'مكبر إشارة الشبكة الرئيسي Front-End Module.',
    ballGrid: { cols: 6, rows: 5 },
    pins: makeBgaPins('U501', 'U501', 96, 72, 6, 5, [PRIMARY_NETS[12], PRIMARY_NETS[0]], rand),
  });

  // 2. Major BGA & IC Packages (Bottom Side)
  components.push({
    id: 'U601',
    designator: 'U601',
    kind: 'bga',
    side: 'bottom',
    x: 470,
    y: 225,
    w: 210,
    h: 185,
    value: 'UFS 4.0 NAND 256GB',
    package: 'FBGA-153',
    description: 'الذاكرة الداخلية للتخزين UFS عالية السرعة.',
    ballGrid: { cols: 12, rows: 10 },
    pins: makeBgaPins('U601', 'U601', 210, 185, 12, 10, [PRIMARY_NETS[5], PRIMARY_NETS[1], PRIMARY_NETS[2]], rand),
  });

  components.push({
    id: 'U701',
    designator: 'U701',
    kind: 'bga',
    side: 'bottom',
    x: 965,
    y: 225,
    w: 115,
    h: 105,
    value: 'S2DOS05 OLED PMIC',
    package: 'WLCSP-48',
    description: 'دائرة تغذية الشاشة وإضاءة OLED وتوليد جهد ELVDD / ELVSS.',
    ballGrid: { cols: 7, rows: 6 },
    pins: makeBgaPins('U701', 'U701', 115, 105, 7, 6, [PRIMARY_NETS[8], PRIMARY_NETS[9], PRIMARY_NETS[10], PRIMARY_NETS[6], PRIMARY_NETS[7]], rand),
  });

  components.push({
    id: 'U801',
    designator: 'U801',
    kind: 'ic',
    side: 'bottom',
    x: 1125,
    y: 230,
    w: 95,
    h: 82,
    value: 'CS35L41 Audio Amp',
    package: 'WLCSP-36',
    description: 'مكبر الصوت الذكي وكوديك السماعة السفلية.',
    ballGrid: { cols: 6, rows: 5 },
    pins: makeBgaPins('U801', 'U801', 95, 82, 6, 5, [PRIMARY_NETS[1], PRIMARY_NETS[6], PRIMARY_NETS[7]], rand),
  });

  // 3. Connectors (FPC & USB-C & Battery)
  components.push(
    makeConnectorComponent(
      'J6001',
      'J6001',
      'top',
      175,
      205,
      62,
      260,
      36,
      'OLED Display 36-Pin',
      'كونكتور الشاشة واللمس الرئيسي — يحمل خطوط MIPI_DSI والإضاءة.',
      [PRIMARY_NETS[8], PRIMARY_NETS[9], PRIMARY_NETS[10], PRIMARY_NETS[6], PRIMARY_NETS[7], PRIMARY_NETS[1]],
      rand
    )
  );

  components.push(
    makeConnectorComponent(
      'J7001',
      'J7001',
      'top',
      165,
      595,
      195,
      58,
      24,
      'Sub-Board / USB-C FPC',
      'كونكتور فلاتة الشحن السفلية والمايك والشبكة.',
      [PRIMARY_NETS[3], PRIMARY_NETS[0], PRIMARY_NETS[11], PRIMARY_NETS[12]],
      rand
    )
  );

  components.push(
    makeConnectorComponent(
      'J8001',
      'J8001',
      'top',
      1055,
      640,
      115,
      64,
      10,
      'Battery FPC 10-Pin',
      'كونكتور البطارية الرئيسي — يحمل مسار VBAT وخطوط تحسس الحرارة.',
      [PRIMARY_NETS[0], PRIMARY_NETS[0], PRIMARY_NETS[1], PRIMARY_NETS[15]],
      rand
    )
  );

  components.push(
    makeConnectorComponent(
      'J4001',
      'J4001',
      'bottom',
      205,
      210,
      58,
      210,
      30,
      'Main Camera 50MP FPC',
      'كونكتور الكاميرا الخلفية الرئيسية وخطوط MIPI CSI.',
      [PRIMARY_NETS[5], PRIMARY_NETS[6], PRIMARY_NETS[7], PRIMARY_NETS[2]],
      rand
    )
  );

  // 4. Key Power Inductors around PMIC & Charging IC
  const inductorCoords: Array<[number, number, string, NetDef, NetDef, BoardSide]> = [
    [875, 385, 'L501', PRIMARY_NETS[2], PRIMARY_NETS[1], 'top'],
    [935, 385, 'L502', PRIMARY_NETS[2], PRIMARY_NETS[1], 'top'],
    [995, 385, 'L503', PRIMARY_NETS[4], PRIMARY_NETS[1], 'top'],
    [1065, 340, 'L504', PRIMARY_NETS[1], PRIMARY_NETS[3], 'top'],
    [1065, 395, 'L505', PRIMARY_NETS[0], PRIMARY_NETS[1], 'top'],
    [875, 445, 'L506', PRIMARY_NETS[5], PRIMARY_NETS[1], 'top'],
    [935, 445, 'L507', PRIMARY_NETS[10], PRIMARY_NETS[1], 'top'],
    [975, 380, 'L601', PRIMARY_NETS[10], PRIMARY_NETS[1], 'bottom'],
    [1035, 380, 'L602', PRIMARY_NETS[4], PRIMARY_NETS[1], 'bottom'],
  ];

  for (const [lx, ly, des, netA, netB, side] of inductorCoords) {
    components.push(
      makeTwoPinComponent(
        des,
        des,
        'inductor',
        side,
        lx,
        ly,
        44,
        34,
        '1.0uH / 4.5A',
        '2520 Power Coil',
        `ملف خفض الجهد Buck Coil على مسار ${netA.name}.`,
        netA,
        netB,
        false
      )
    );
  }

  // 5. Key Named Repair Capacitors & Resistors (C511, R104, etc.)
  const keyPassives: Array<[string, 'capacitor' | 'resistor', BoardSide, number, number, NetDef, NetDef]> = [
    ['C511', 'capacitor', 'top', 770, 210, PRIMARY_NETS[2], PRIMARY_NETS[15]],
    ['C512', 'capacitor', 'top', 770, 245, PRIMARY_NETS[1], PRIMARY_NETS[15]],
    ['C513', 'capacitor', 'top', 770, 280, PRIMARY_NETS[0], PRIMARY_NETS[15]],
    ['C514', 'capacitor', 'top', 1140, 560, PRIMARY_NETS[0], PRIMARY_NETS[15]],
    ['C701', 'capacitor', 'top', 270, 550, PRIMARY_NETS[3], PRIMARY_NETS[15]],
    ['R104', 'resistor', 'top', 355, 225, PRIMARY_NETS[6], PRIMARY_NETS[1]],
    ['R105', 'resistor', 'top', 355, 255, PRIMARY_NETS[7], PRIMARY_NETS[1]],
    ['R201', 'resistor', 'top', 825, 490, PRIMARY_NETS[14], PRIMARY_NETS[1]],
    ['C801', 'capacitor', 'bottom', 920, 390, PRIMARY_NETS[10], PRIMARY_NETS[15]],
  ];

  for (const [des, kind, side, x, y, nA, nB] of keyPassives) {
    components.push(
      makeTwoPinComponent(
        des,
        des,
        kind,
        side,
        x,
        y,
        24,
        14,
        kind === 'capacitor' ? '10uF / 6.3V' : '2.2 kΩ 1%',
        '0402',
        kind === 'capacitor'
          ? `مكثف تنعيم وحماية رئيسي على مسار ${nA.name}.`
          : `مقاومة رفع / ربط إشارة على مسار ${nA.name}.`,
        nA,
        nB,
        false
      )
    );
  }

  // 6. Test Points (Top & Bottom)
  for (let i = 0; i < 18; i++) {
    const side: BoardSide = i < 12 ? 'top' : 'bottom';
    const netDef = PRIMARY_NETS[i % (PRIMARY_NETS.length - 1)];
    const des = `TP${101 + i}`;
    const tx = 290 + (i % 9) * 125;
    const ty = i < 9 ? 730 : 790;
    components.push({
      id: des,
      designator: des,
      kind: 'testpoint',
      side,
      x: tx,
      y: ty,
      w: 22,
      h: 22,
      value: `Test Point · ${netDef.name}`,
      package: 'TP-1.0mm',
      description: `نقطة فحص وممانعة مباشرة على مسار ${netDef.name}.`,
      pins: [
        {
          id: `${des}-1`,
          componentId: des,
          designator: des,
          pinNumber: '1',
          net: netDef.name,
          rx: 2,
          ry: 2,
          rw: 18,
          rh: 18,
          diodeValue: netDef.diode,
          resistanceValue: netDef.resistance,
          badgeTone: netDef.tone,
        },
      ],
    });
  }

  // 7. Dense SMD Array (1,250+ scale components for realistic 60fps stress benchmark)
  // Carefully positioned in clean non-overlapping PCB lanes across Top & Bottom
  const gndNet = PRIMARY_NETS[PRIMARY_NETS.length - 1];
  let capSeq = 1000;
  let resSeq = 1000;

  const smdZones: Array<{
    side: BoardSide;
    x0: number;
    y0: number;
    cols: number;
    rows: number;
    stepX: number;
    stepY: number;
  }> = [
    { side: 'top', x0: 270, y0: 140, cols: 5, rows: 18, stepX: 20, stepY: 16 },
    { side: 'top', x0: 425, y0: 485, cols: 16, rows: 11, stepX: 22, stepY: 18 },
    { side: 'top', x0: 845, y0: 515, cols: 14, rows: 7, stepX: 22, stepY: 18 },
    { side: 'top', x0: 1215, y0: 515, cols: 11, rows: 12, stepX: 22, stepY: 18 },
    { side: 'top', x0: 385, y0: 710, cols: 26, rows: 4, stepX: 24, stepY: 18 },
    { side: 'bottom', x0: 300, y0: 170, cols: 6, rows: 18, stepX: 20, stepY: 16 },
    { side: 'bottom', x0: 455, y0: 445, cols: 18, rows: 14, stepX: 22, stepY: 18 },
    { side: 'bottom', x0: 935, y0: 445, cols: 16, rows: 14, stepX: 22, stepY: 18 },
  ];

  for (const zone of smdZones) {
    for (let r = 0; r < zone.rows; r++) {
      for (let c = 0; c < zone.cols; c++) {
        if (rand() < 0.14) continue; // Realistic routing gaps
        const isCap = rand() < 0.64;
        const vertical = (r + c) % 3 === 0;
        const w = vertical ? 11 : 17;
        const h = vertical ? 17 : 11;
        const x = zone.x0 + c * zone.stepX;
        const y = zone.y0 + r * zone.stepY;
        const netA = PRIMARY_NETS[Math.floor(rand() * (PRIMARY_NETS.length - 1))];
        const netB = isCap ? gndNet : PRIMARY_NETS[Math.floor(rand() * (PRIMARY_NETS.length - 1))];
        const des = isCap ? `C${capSeq++}` : `R${resSeq++}`;

        components.push(
          makeTwoPinComponent(
            des,
            des,
            isCap ? 'capacitor' : 'resistor',
            zone.side,
            x,
            y,
            w,
            h,
            isCap ? (rand() < 0.5 ? '100nF' : '1uF') : rand() < 0.5 ? '10 kΩ' : '0 Ω',
            '0201',
            isCap
              ? `مكثف ترشيح 0201 مرتبط بمسار ${netA.name}.`
              : `مقاومة ربط/حماية 0201 على مسار ${netA.name}.`,
            netA,
            netB,
            vertical
          )
        );
      }
    }
  }

  // 8. Schematic Mode Subsystem Blocks
  const schematicBlocks: SchematicBlock[] = [
    {
      id: 'SCH-USB',
      designator: 'J7001',
      title: 'USB-C & Sub-Board FPC',
      subtitle: 'مدخل الشحن السريع والبيانات',
      x: 120,
      y: 160,
      w: 260,
      h: 220,
      accent: '#22D3EE',
      pins: [
        { pinNumber: 'A4/B9', net: 'VBUS_USB_IN', side: 'right', diodeValue: '0.498' },
        { pinNumber: '12', net: 'CHG_STAT', side: 'right', diodeValue: '0.560' },
        { pinNumber: '18', net: 'RF_ANT_MAIN', side: 'right', diodeValue: '0.002' },
        { pinNumber: '1/2', net: 'GND', side: 'right', diodeValue: '0.000' },
      ],
    },
    {
      id: 'SCH-CHG',
      designator: 'U301',
      title: preset.chargeIcName,
      subtitle: 'دائرة الشحن وإدارة البطارية',
      x: 490,
      y: 150,
      w: 280,
      h: 250,
      accent: '#2F6BFF',
      pins: [
        { pinNumber: 'A1', net: 'VBUS_USB_IN', side: 'left', diodeValue: '0.498' },
        { pinNumber: 'B3', net: 'CHG_STAT', side: 'left', diodeValue: '0.560' },
        { pinNumber: 'C2', net: 'VBAT', side: 'right', diodeValue: '0.392' },
        { pinNumber: 'D4', net: 'VPH_PWR', side: 'right', diodeValue: '0.365' },
      ],
    },
    {
      id: 'SCH-PMIC',
      designator: 'U201',
      title: preset.pmicName,
      subtitle: 'وحدة الطاقة الرئيسية PMIC',
      x: 890,
      y: 140,
      w: 290,
      h: 310,
      accent: '#38BDF8',
      pins: [
        { pinNumber: 'A2', net: 'VPH_PWR', side: 'left', diodeValue: '0.365' },
        { pinNumber: 'C4', net: 'VDD_MAIN', side: 'right', diodeValue: '0.182' },
        { pinNumber: 'D1', net: 'PP_VDD_BOOST', side: 'right', diodeValue: '0.340' },
        { pinNumber: 'E6', net: 'UFS_VCCQ_1V8', side: 'right', diodeValue: '0.286' },
        { pinNumber: 'F2', net: 'PMIC_RESET_N', side: 'left', diodeValue: '0.435' },
      ],
    },
    {
      id: 'SCH-SOC',
      designator: 'U100',
      title: preset.socName,
      subtitle: 'المعالج المركزي والذاكرة PoP',
      x: 1290,
      y: 140,
      w: 290,
      h: 360,
      accent: '#8B5CF6',
      pins: [
        { pinNumber: 'A1', net: 'VDD_MAIN', side: 'left', diodeValue: '0.182' },
        { pinNumber: 'B4', net: 'UFS_VCCQ_1V8', side: 'left', diodeValue: '0.286' },
        { pinNumber: 'C7', net: 'I2C0_SDA', side: 'left', diodeValue: '0.445' },
        { pinNumber: 'C8', net: 'I2C0_SCL', side: 'left', diodeValue: '0.448' },
        { pinNumber: 'H2', net: 'MIPI_DSI_D0_P', side: 'left', diodeValue: '0.512' },
      ],
    },
    {
      id: 'SCH-BAT',
      designator: 'J8001',
      title: 'Battery Connector',
      subtitle: 'مدخل البطارية ومسار VBAT',
      x: 490,
      y: 470,
      w: 270,
      h: 170,
      accent: '#10B981',
      pins: [
        { pinNumber: '1/2', net: 'VBAT', side: 'right', diodeValue: '0.392' },
        { pinNumber: '5', net: 'I2C0_SDA', side: 'right', diodeValue: '0.445' },
        { pinNumber: '9/10', net: 'GND', side: 'right', diodeValue: '0.000' },
      ],
    },
    {
      id: 'SCH-DISP',
      designator: 'J6001 / U701',
      title: 'OLED Display & Backlight',
      subtitle: 'دائرة الشاشة والإضاءة',
      x: 890,
      y: 500,
      w: 290,
      h: 220,
      accent: '#EC4899',
      pins: [
        { pinNumber: '3', net: 'LCD_BL_ANODE', side: 'left', diodeValue: '0.470' },
        { pinNumber: '12', net: 'MIPI_DSI_D0_P', side: 'right', diodeValue: '0.512' },
        { pinNumber: '14', net: 'MIPI_DSI_D0_N', side: 'right', diodeValue: '0.514' },
        { pinNumber: '22', net: 'I2C0_SCL', side: 'right', diodeValue: '0.448' },
      ],
    },
  ];

  return {
    id: String(params.boardId),
    brandName,
    brandSlug,
    modelName,
    modelSlug,
    boardVersion,
    width,
    height,
    notchType: preset.notchType,
    shieldCans,
    components,
    schematicBlocks,
  };
}
