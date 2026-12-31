/**
 * Arabic wording for the Samsung part-list vocabulary.
 *
 * Shared by the parts table and the site search index so both say the same thing
 * about the same row. Only the descriptions that actually occur in the source are
 * mapped; anything else falls back to the English text alone rather than an
 * invented translation. The English term is always kept next to the Arabic one,
 * because technicians search suppliers with it.
 */
export const DESC_AR: Record<string, string> = {
  'C-CERAMIC,CHIP': 'مكثف سيراميك شرائحي',
  'INDUCTOR-SMD': 'ملف (إندكتور) لصق سطحي',
  'R-CHIP': 'مقاومة شرائحية',
  IC: 'دائرة متكاملة',
  'FILTER-SAW': 'فلتر SAW',
  CONNECTOR: 'كونيكتور (وصلة)',
  'CONNECTOR-SOCKET': 'كونيكتور مقبس (سوكيت)',
  'DIODE-TVS': 'ديود حماية TVS',
  CAN: 'غطاء معدني (شيلد)',
  'DIODE-SCHOTTKY': 'ديود شوتكي',
  OSC: 'مذبذب (كريستالة)',
  MIC: 'مايك (ميكروفون)',
  'CONNECTOR-COAXIAL': 'كونيكتور كواكسيال (محوري)',
};

export const KIND_AR: Record<string, string> = {
  C: 'مكثف',
  R: 'مقاومة',
  IC: 'دائرة متكاملة',
  INDUCTOR: 'ملف',
  CONNECTOR: 'كونيكتور',
  FILTER: 'فلتر',
  DIODE: 'ديود',
  CAN: 'غطاء معدني',
  OSC: 'مذبذب',
  MIC: 'مايك',
};

/** Board-component kinds, as the viewer names them. */
export const BOARD_KIND_AR: Record<string, string> = {
  capacitor: 'مكثف',
  resistor: 'مقاومة',
  inductor: 'ملف',
  ic: 'دائرة متكاملة',
  connector: 'كونيكتور',
  diode: 'ديود',
  crystal: 'كريستالة',
  transistor: 'ترانزستور',
  filter: 'فلتر',
  testpoint: 'نقطة اختبار',
  shield: 'غطاء معدني',
  other: 'قطعة',
};

export function descArOf(desc: string): string | null {
  return DESC_AR[(desc || '').trim()] ?? null;
}

export function kindArOf(desc: string): string | null {
  const first = (desc || '').trim().split(/[-\s]/)[0].toUpperCase();
  return KIND_AR[first] ?? null;
}

/** Category is the source description's own leading token: DIODE-SCHOTTKY -> DIODE. */
export function categoryOf(desc: string): string {
  const first = (desc || '').trim().split(/[-\s]/)[0];
  return first ? first.toUpperCase() : '—';
}
