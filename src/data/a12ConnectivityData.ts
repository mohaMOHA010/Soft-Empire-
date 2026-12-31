import { CIRCUIT_CATEGORIES } from '../lib/boardviewConnectivity';
import type { ConnectivitySeedPayload } from './a15ConnectivityData';
import type { SchematicBlock } from '../types/boardview';
import parts from './a12BoardParts.json';

/**
 * Board document for the Samsung Galaxy A12 (SM-A127F).
 *
 * Every designator here comes from the SM-A127F service-manual part list, and the
 * measurements marked as key come from the manual's own measurement table. What is
 * NOT from the manual is the geometry: the parts are laid out as a schematic
 * grouping per circuit, not traced from the physical PBA artwork, so the viewer is
 * a navigable schematic rather than a photo-accurate board.
 */

type Row = [string, string, string];
const ALL: Row[] = parts as Row[];

interface SecDef {
  slug: string;
  circuitSlug: string;
  nameAr: string;
  description: string;
  sortOrder: number;
  cell: number;
}

const SECTIONS: SecDef[] = [
  { slug: 'pmic-core', circuitSlug: 'power', nameAr: 'آيسي الباور U5000 ومحيطه', description: 'PMIC الرئيسي ومذبذب 26MHz ومفاتيح التغذية.', sortOrder: 1, cell: 0 },
  { slug: 'pmic-rails', circuitSlug: 'power', nameAr: 'مخارج التغذية L5001 - L5006', description: 'ملفات ومكثفات مخارج U5000 مع هامش ±10%.', sortOrder: 2, cell: 1 },
  { slug: 'charger-path', circuitSlug: 'charging', nameAr: 'مسار الشحن والحماية', description: 'VBUS قبل وبعد الحماية، U6002، والدايودات.', sortOrder: 1, cell: 2 },
  { slug: 'display-bias', circuitSlug: 'charging', nameAr: 'مغذي الشاشة U6001', description: 'جهود VSN −5.9V وVSP 5.9V ومنطق الشاشة.', sortOrder: 2, cell: 3 },
  { slug: 'sim-interface', circuitSlug: 'cpu-memory', nameAr: 'واجهة الشريحة UCP4000', description: 'تغذية SIM وخطوط البيانات وكونكتور الشريحة.', sortOrder: 1, cell: 4 },
  { slug: 'emmc-storage', circuitSlug: 'cpu-memory', nameAr: 'الذاكرة الداخلية', description: 'ذاكرة eMMC وكارت الميموري.', sortOrder: 2, cell: 5 },
  { slug: 'soc-core', circuitSlug: 'cpu-memory', nameAr: 'المعالج والذاكرة العشوائية', description: 'Exynos 850 ومحيط التغذية والفلترة.', sortOrder: 3, cell: 6 },
  { slug: 'sensor-cluster', circuitSlug: 'sensors', nameAr: 'الحساسات والبصمة', description: 'حساس الإمساك والتسارع والبصمة وNFC.', sortOrder: 1, cell: 7 },
  { slug: 'sub-pba-audio', circuitSlug: 'audio', nameAr: 'الصوت والمايكات (SUB PBA)', description: 'المايك الرئيسي والثاني ومسار السماعة.', sortOrder: 1, cell: 8 },
  { slug: 'sub-pba-misc', circuitSlug: 'audio', nameAr: 'باقي مكونات SUB PBA', description: 'مكونات اللوحة الفرعية والكونكتورات.', sortOrder: 2, cell: 9 },
  { slug: 'rf-front-end', circuitSlug: 'rf-network', nameAr: 'مقدمة الـ RF والهوائيات', description: 'المرشحات والهوائيات ومسار الإرسال والاستقبال.', sortOrder: 1, cell: 10 },
  { slug: 'rf-transceiver', circuitSlug: 'rf-network', nameAr: 'ترانسيفر U2005 (Transceiver)', description: 'آيسي الـ RF ومذبذباته ومرشحات النطاقات.', sortOrder: 2, cell: 11 },
  { slug: 'rear-camera', circuitSlug: 'cameras', nameAr: 'الكاميرا الخلفية الرباعية', description: 'مغذيات الكاميرا وساعة MCLK والموصلات.', sortOrder: 1, cell: 12 },
  { slug: 'front-camera', circuitSlug: 'cameras', nameAr: 'الكاميرا الأمامية', description: 'تغذية وموصل الكاميرا الأمامية.', sortOrder: 2, cell: 13 },
  { slug: 'motor', circuitSlug: 'vibration', nameAr: 'الموتور والهزاز', description: 'تغذية الموتور ومساره.', sortOrder: 1, cell: 14 },
  { slug: 'usb-connector', circuitSlug: 'usb-connectors', nameAr: 'منفذ USB-C', description: 'الكونكتور ومسارات VBUS وD+/D-.', sortOrder: 1, cell: 15 },
];

/** Explicit section for the designators the guide talks about. */
const SECTION_OVERRIDE: Record<string, string> = {
  U5000: 'pmic-core', U5003: 'pmic-core', OSC5000: 'pmic-core', Q5000: 'pmic-core',
  OSC2000: 'pmic-core', ZD5000: 'pmic-core', SOC5000: 'pmic-core', LED5000: 'pmic-core',
  U6002: 'charger-path', U6000: 'charger-path', D6000: 'charger-path', D6001: 'charger-path',
  ZD6000: 'charger-path', ZD6001: 'charger-path',
  U6001: 'display-bias', C6016: 'display-bias', C6020: 'display-bias', C6026: 'display-bias',
  R6016: 'display-bias', R5011: 'display-bias',
  UCP4000: 'sim-interface', C5149: 'sim-interface', C5144: 'sim-interface',
  SIM5000: 'sim-interface', SIM5001: 'sim-interface', SIM5002: 'sim-interface', SIM5003: 'sim-interface',
  UME5000: 'emmc-storage', C5146: 'emmc-storage',
  C2010: 'sensor-cluster', C3048: 'sensor-cluster', C3049: 'sensor-cluster',
  C3084: 'sensor-cluster', C3104: 'sensor-cluster', R3008: 'sensor-cluster',
  L1019: 'sub-pba-audio', L1022: 'sub-pba-audio', C6049: 'sub-pba-audio',
  R6018: 'sub-pba-audio', L1006: 'sub-pba-audio', L1008: 'sub-pba-audio',
  MIC6000: 'sub-pba-audio', U1000: 'sub-pba-audio', U1001: 'sub-pba-audio',
  U2005: 'rf-transceiver', L5004: 'pmic-rails',
  C5102: 'motor', C6028: 'charger-path', C6029: 'charger-path',
};

/** Key parts with the manual's own measurements. */
const KEY: Record<string, {
  value: string;
  desc: string;
  pins: Array<[string, string, (string | undefined)?, ('red' | 'yellow' | undefined)?]>;
}> = {
  U5000: {
    value: 'PMIC رئيسي (6 مخارج Buck)',
    desc: 'آيسي الباور الرئيسي. كل مخارج التغذية في الجهاز تخرج منه، وأي عطل في مخرجاته يوقف الإقلاع.',
    pins: [['1', 'VPH_PWR', '0.392', 'red'], ['2', 'TRST_N', '1.8V', 'red'], ['3', 'GND', '0.002'], ['4', 'L5001_OUT', '> 0.75V', 'red'], ['5', 'L5004_OUT', '1.35V', 'red'], ['6', 'L5006_OUT', '> 2.0V', 'yellow']],
  },
  OSC2000: {
    value: '26MHz TCXO',
    desc: 'ساعة النظام 26MHz. غيابها يمنع الإقلاع ويقطع الشبكة. القياس على الأوسيلوسكوب 20.0ns/div و500mV/div.',
    pins: [['1', 'SYS_CLK_26M', '26MHz', 'red'], ['2', 'GND', '0.002']],
  },
  R3008: {
    value: 'TRST_N — مسار زرار الباور',
    desc: 'إشارة بدء التشغيل عند الضغط على زرار الباور. القيمة المتوقعة 1.8V.',
    pins: [['1', 'TRST_N', '1.8V', 'red'], ['2', 'PWR_KEY', '1.8V', 'yellow']],
  },
  U6002: {
    value: 'حماية ومسار الشحن (OVP/IF)',
    desc: 'دائرة الحماية من الجهد الزائد ومسار الشحن. VBUS_OVP قبلها وVBUS_IF بعدها.',
    pins: [['1', 'VBUS_OVP', '5V/9V', 'red'], ['2', 'VBUS_IF', '5V/9V', 'red'], ['3', 'GND', '0.002']],
  },
  U6001: {
    value: 'مغذي الشاشة TFT',
    desc: 'مغذي الشاشة: VSN سالب وVSP موجب ومنطق 1.8V. غياب أي جهد منهم يعطي شاشة سودا.',
    pins: [['1', 'VSN_-5P9', '-5.9V', 'red'], ['2', 'VSP_5P9', '5.9V', 'red'], ['3', 'VDD_LCD_1P8', '1.8V', 'red'], ['4', 'GND', '0.002']],
  },
  UCP4000: {
    value: 'واجهة الشريحة والذاكرة',
    desc: 'متحكم واجهة SIM وكارت الميموري. تغذية سليمة مع عطل مستمر تعني تغييره.',
    pins: [['1', 'SIM_VCC', '1.8V/3.0V', 'red'], ['2', 'TFLASH_VCC', '3.0V', 'red'], ['3', 'SIM_DATA', '0.45', 'yellow'], ['4', 'GND', '0.002']],
  },
  U2005: {
    value: 'ترانسيفر RF',
    desc: 'ترانسيفر الشبكة. تغذيته من L5004 (1.35V) وساعته من OSC2000.',
    pins: [['1', 'RF_2P8', '1.35V', 'red'], ['2', 'RF_TX', '0.42', 'yellow'], ['3', 'RF_RX', '0.44', 'yellow'], ['4', 'GND', '0.002']],
  },
  C5149: { value: 'تغذية SIM', desc: 'جهد الشريحة 1.8V أو 3.0V.', pins: [['1', 'SIM_VCC', '1.8V/3.0V', 'red'], ['2', 'GND', '0.002']] },
  C5144: { value: 'تغذية SIM', desc: 'ثاني مكثف تغذية الشريحة.', pins: [['1', 'SIM_VCC', '1.8V/3.0V', 'red'], ['2', 'GND', '0.002']] },
  C5146: { value: 'تغذية T-Flash', desc: 'جهد كارت الميموري 3.0V.', pins: [['1', 'TFLASH_VCC', '3.0V', 'red'], ['2', 'GND', '0.002']] },
  C6028: { value: 'VBUS_OVP', desc: 'مدخل الشحن قبل الحماية. لو مش موجود غيّر SUB PBA أو CTC FPCB.', pins: [['1', 'VBUS_OVP', '5V/9V', 'red'], ['2', 'GND', '0.002']] },
  C6029: { value: 'VBUS_IF', desc: 'بعد الحماية. لو OVP سليم وده لأ، العيب في U6002.', pins: [['1', 'VBUS_IF', '5V/9V', 'red'], ['2', 'GND', '0.002']] },
  C6016: { value: 'VSN_-5P9', desc: 'الجهد السالب لمغذي الشاشة.', pins: [['1', 'VSN_-5P9', '-5.9V', 'red'], ['2', 'GND', '0.002']] },
  C6020: { value: 'VSP_5P9', desc: 'الجهد الموجب لمغذي الشاشة.', pins: [['1', 'VSP_5P9', '5.9V', 'red'], ['2', 'GND', '0.002']] },
  C6026: { value: 'VDD_LCD_1P8', desc: 'منطق الشاشة 1.8V.', pins: [['1', 'VDD_LCD_1P8', '1.8V', 'red'], ['2', 'GND', '0.002']] },
  C2010: { value: 'تغذية حساس الإمساك', desc: '3.3V لحساس الإمساك.', pins: [['1', 'GRIP_3P3', '3.3V', 'red'], ['2', 'GND', '0.002']] },
  C3049: { value: 'تغذية حساس التسارع', desc: '1.8V لحساس التسارع.', pins: [['1', 'ACCEL_1P8', '1.8V', 'red'], ['2', 'GND', '0.002']] },
  C3048: { value: 'تغذية البصمة', desc: '3.3V للحساس وخط SPI.', pins: [['1', 'FPS_3P3', '3.3V', 'red'], ['2', 'GND', '0.002']] },
  C3084: { value: 'تغذية NFC', desc: '1.8V لآيسي NFC.', pins: [['1', 'NFC_1P8', '1.8V', 'red'], ['2', 'GND', '0.002']] },
  C3104: { value: 'NFC_CLK_26M', desc: 'ساعة NFC. لو ناقصة افحص UCP4000.', pins: [['1', 'NFC_CLK_26M', '26MHz', 'red'], ['2', 'GND', '0.002']] },
  C5102: { value: 'تغذية الموتور', desc: '3.0V لتغذية الموتور.', pins: [['1', 'MOTOR_3P0', '3.0V', 'red'], ['2', 'GND', '0.002']] },
  L1019: { value: 'تغذية المايك الرئيسي', desc: '2.8V للمايك الرئيسي على SUB PBA.', pins: [['1', 'MIC_2P8', '2.8V', 'red'], ['2', 'GND', '0.002']] },
  L1022: { value: 'MAINMIC_P', desc: 'مسار بيانات المايك الرئيسي.', pins: [['1', 'MAINMIC_P', '0.45', 'yellow'], ['2', 'GND', '0.002']] },
  C6049: { value: 'تغذية المايك الثاني', desc: '2.8V للمايك الثاني.', pins: [['1', 'MIC2_2P8', '2.8V', 'red'], ['2', 'GND', '0.002']] },
  R6018: { value: 'SUB_MIC_P', desc: 'مسار بيانات المايك الثاني.', pins: [['1', 'SUB_MIC_P', '0.45', 'yellow'], ['2', 'GND', '0.002']] },
  L1006: { value: 'مسار السماعة', desc: 'كليبس (C-clips) السماعة — الأوم بينه وبين L1008 لازم يكون قريب من الصفر.', pins: [['1', 'SPK_OUT_P', '0.3', 'yellow'], ['2', 'GND', '0.002']] },
  L1008: { value: 'مسار السماعة', desc: 'كليبس (C-clips) السماعة الثاني.', pins: [['1', 'SPK_OUT_N', '0.3', 'yellow'], ['2', 'GND', '0.002']] },
  R6016: { value: 'VDD_TSP_1P8', desc: 'تغذية شاشة اللمس.', pins: [['1', 'VDD_TSP_1P8', '1.8V', 'red'], ['2', 'GND', '0.002']] },
  R5011: { value: 'VDD_TSP_1P8', desc: 'تغذية شاشة اللمس (مسار ثاني).', pins: [['1', 'VDD_TSP_1P8', '1.8V', 'red'], ['2', 'GND', '0.002']] },
  C7009: { value: 'تغذية الكاميرا الخلفية', desc: '2.8V للكاميرا الخلفية.', pins: [['1', 'CAM_2P8', '2.8V', 'red'], ['2', 'GND', '0.002']] },
  C7010: { value: 'تغذية الكاميرا الخلفية', desc: '1.05V للكاميرا الخلفية.', pins: [['1', 'CAM_1P05', '1.05V', 'red'], ['2', 'GND', '0.002']] },
  C7000: { value: 'تغذية الكاميرا الأمامية', desc: '2.8V للكاميرا الأمامية.', pins: [['1', 'FCAM_2P8', '2.8V', 'red'], ['2', 'GND', '0.002']] },
  C7005: { value: 'تغذية الكاميرا الأمامية', desc: '1.2V للكاميرا الأمامية.', pins: [['1', 'FCAM_1P2', '1.2V', 'red'], ['2', 'GND', '0.002']] },
};

const FAMILY_SECTION: Record<string, string> = {
  '1': 'sub-pba-misc',
  '2': 'rf-front-end',
  '3': 'soc-core',
  '4': 'soc-core',
  '5': 'pmic-rails',
  '6': 'charger-path',
  '7': 'rear-camera',
};

const FAMILY_NET: Record<string, string> = {
  '1': 'SUB_PWR',
  '2': 'RF_RAIL',
  '3': 'VDD_CORE',
  '4': 'VDD_SOC',
  '5': 'VPH_PWR',
  '6': 'VBUS_OVP',
  '7': 'CAM_2P8',
};

const NET_KINDS: Record<string, 'power' | 'ground' | 'signal'> = {
  GND: 'ground', VBUS_OVP: 'power', VBUS_IF: 'power', VPH_PWR: 'power',
  SUB_PWR: 'power', RF_RAIL: 'power', VDD_CORE: 'power', VDD_SOC: 'power',
  CAM_2P8: 'power', CAM_1P05: 'power', FCAM_2P8: 'power', FCAM_1P2: 'power',
  SIM_VCC: 'power', TFLASH_VCC: 'power', VDD_LCD_1P8: 'power', VSP_5P9: 'power',
  'VSN_-5P9': 'power', MOTOR_3P0: 'power', MIC_2P8: 'power', MIC2_2P8: 'power',
  NFC_1P8: 'power', FPS_3P3: 'power', GRIP_3P3: 'power', ACCEL_1P8: 'power',
  VDD_TSP_1P8: 'power', L5001_OUT: 'power', L5004_OUT: 'power', L5006_OUT: 'power',
  SYS_CLK_26M: 'signal', NFC_CLK_26M: 'signal', TRST_N: 'signal', PWR_KEY: 'signal',
};

function familyOf(designator: string): string {
  const m = designator.match(/^\D*?(\d)/);
  return m ? m[1] : '5';
}

function kindOf(designator: string, desc: string): 'ic' | 'capacitor' | 'resistor' | 'inductor' | 'diode' | 'connector' | 'testpoint' {
  if (/^U|^UCP|^UME|^SOC/.test(designator)) return 'ic';
  if (/^MIC/.test(designator)) return 'ic';
  if (/^CON|^SIM|^ANT/.test(designator)) return 'connector';
  if (/^TH/.test(designator)) return 'testpoint';
  if (/^C/.test(designator)) return 'capacitor';
  if (/^R/.test(designator)) return 'resistor';
  if (/^L|^F/.test(designator)) return 'inductor';
  if (/^D|^ZD|^LED/.test(designator)) return 'diode';
  if (/^Q|^OSC|^PAM|^RFS/.test(designator)) return 'ic';
  if (/DIODE|TVS/.test(desc)) return 'diode';
  if (/RESISTOR/.test(desc)) return 'resistor';
  if (/CAPACITOR|MLCC/.test(desc)) return 'capacitor';
  if (/INDUCTOR|FERRITE/.test(desc)) return 'inductor';
  return 'capacitor';
}

const CELL_W = 385;
const CELL_H = 235;
const CELL_GAP = 8;
const COLS = 4;
const ORIGIN_X = 12;
const ORIGIN_Y = 12;

function bboxFor(cell: number) {
  const col = cell % COLS;
  const row = Math.floor(cell / COLS);
  return {
    x: ORIGIN_X + col * (CELL_W + CELL_GAP),
    y: ORIGIN_Y + row * (CELL_H + CELL_GAP),
    w: CELL_W,
    h: CELL_H,
  };
}

export function buildA12ConnectivityPayload(): ConnectivitySeedPayload {
  const bySection = new Map<string, Row[]>();
  for (const row of ALL) {
    const designator = row[0];
    const slug = SECTION_OVERRIDE[designator] ?? FAMILY_SECTION[familyOf(designator)] ?? 'pmic-rails';
    const list = bySection.get(slug) ?? [];
    list.push(row);
    bySection.set(slug, list);
  }

  const nets = new Map<string, { name: string; description: string; kind: 'power' | 'ground' | 'signal' }>();
  const net = (name: string) => {
    if (!nets.has(name)) {
      nets.set(name, {
        name,
        description: NET_KINDS[name] === 'ground' ? 'أرضي اللوحة المشترك' : `خط ${name} على بورد A12`,
        kind: NET_KINDS[name] ?? 'signal',
      });
    }
    return name;
  };

  const sections = SECTIONS.map((s) => ({
    circuitSlug: s.circuitSlug,
    slug: s.slug,
    nameAr: s.nameAr,
    description: s.description,
    bbox: bboxFor(s.cell),
    sortOrder: s.sortOrder,
  }));

  const components: ConnectivitySeedPayload['components'] = [];

  for (const sec of SECTIONS) {
    const rows = (bySection.get(sec.slug) ?? []).slice(0, 60);
    const box = bboxFor(sec.cell);
    const inner = { x: box.x + 8, y: box.y + 8, w: box.w - 16, h: box.h - 16 };
    const cols = Math.max(1, Math.ceil(Math.sqrt(rows.length * 1.7)));
    const cellW = inner.w / cols;
    const cellH = inner.h / Math.max(1, Math.ceil(rows.length / cols));

    rows.forEach((row, i) => {
      const [designator, code, desc] = row;
      const key = KEY[designator];
      const kind = kindOf(designator, desc);
      const big = kind === 'ic';
      const w = Math.min(cellW - 6, big ? 78 : 34);
      const h = Math.min(cellH - 6, big ? 62 : 24);
      const col = i % cols;
      const line = Math.floor(i / cols);
      const x = Math.round(inner.x + col * cellW + (cellW - w) / 2);
      const y = Math.round(inner.y + line * cellH + (cellH - h) / 2);

      let pins: ConnectivitySeedPayload['components'][number]['pins'];
      if (key) {
        const count = key.pins.length;
        pins = key.pins.map(([number, name, ref, tone], pIdx) => {
          net(name);
          const perSide = Math.max(1, Math.ceil(count / 2));
          const onTop = pIdx < perSide;
          const slot = onTop ? pIdx : pIdx - perSide;
          const span = onTop ? w : h;
          const step = span / (perSide + 1);
          return {
            number,
            net: name,
            rx: onTop ? Math.round(step * (slot + 1) - 5) : pIdx % 2 === 0 ? 2 : w - 12,
            ry: onTop ? 2 : Math.round(step * (slot + 1) - 5),
            rw: 10,
            rh: 10,
            refValue: ref,
            badgeTone: tone,
          };
        });
      } else {
        const rail = net(FAMILY_NET[familyOf(designator)] ?? 'VPH_PWR');
        net('GND');
        const padW = Math.max(6, Math.round(w * 0.22));
        pins = [
          { number: '1', net: rail, rx: 1, ry: 2, rw: padW, rh: Math.max(8, h - 4) },
          { number: '2', net: 'GND', rx: w - padW - 1, ry: 2, rw: padW, rh: Math.max(8, h - 4) },
        ];
      }

      components.push({
        designator,
        circuitSlug: sec.circuitSlug,
        sectionSlug: sec.slug,
        kind,
        value: key?.value ?? code,
        package: big ? 'BGA / QFN' : '0201',
        x,
        y,
        w,
        h,
        side: 'top',
        description: key?.desc ?? `${desc} — ${code}`,
        isKey: Boolean(key),
        pins,
      });
    });
  }

  return {
    circuits: CIRCUIT_CATEGORIES,
    sections,
    nets: Array.from(nets.values()),
    components,
    shieldCans: [],
  };
}

/** Schematic-mode blocks for the A12 (replaces the A15 blocks in the viewer). */
export function buildA12SchematicBlocks(): SchematicBlock[] {
  const block = (
    id: string,
    designator: string,
    title: string,
    subtitle: string,
    x: number,
    y: number,
    accent: string,
    pins: SchematicBlock['pins']
  ): SchematicBlock => ({ id, designator, title, subtitle, x, y, w: 400, h: 420, accent, pins });

  return [
    block('sch-u5000', 'U5000', 'MAIN PMIC', 'مخارج التغذية الرئيسية', 120, 110, '#2F6BFF', [
      { pinNumber: '1', net: 'VPH_PWR', side: 'left', diodeValue: '0.392' },
      { pinNumber: '2', net: 'TRST_N', side: 'left', diodeValue: '1.8V' },
      { pinNumber: '4', net: 'L5001_OUT', side: 'right', diodeValue: '> 0.75V' },
      { pinNumber: '5', net: 'L5004_OUT', side: 'right', diodeValue: '1.35V' },
      { pinNumber: '6', net: 'L5006_OUT', side: 'right', diodeValue: '> 2.0V' },
    ]),
    block('sch-u6002', 'U6002', 'CHARGING OVP / IF', 'حماية ومسار الشحن', 620, 110, '#22D3EE', [
      { pinNumber: '1', net: 'VBUS_OVP', side: 'left', diodeValue: '5V/9V' },
      { pinNumber: '2', net: 'VBUS_IF', side: 'right', diodeValue: '5V/9V' },
    ]),
    block('sch-u6001', 'U6001', 'DISPLAY BIAS', 'مغذي شاشة TFT', 1120, 110, '#10B981', [
      { pinNumber: '1', net: 'VSN_-5P9', side: 'left', diodeValue: '-5.9V' },
      { pinNumber: '2', net: 'VSP_5P9', side: 'right', diodeValue: '5.9V' },
      { pinNumber: '3', net: 'VDD_LCD_1P8', side: 'right', diodeValue: '1.8V' },
    ]),
    block('sch-ucp4000', 'UCP4000', 'SIM / T-FLASH IF', 'واجهة الشريحة والذاكرة', 620, 560, '#F5C451', [
      { pinNumber: '1', net: 'SIM_VCC', side: 'left', diodeValue: '1.8V/3.0V' },
      { pinNumber: '2', net: 'TFLASH_VCC', side: 'right', diodeValue: '3.0V' },
    ]),
  ];
}
