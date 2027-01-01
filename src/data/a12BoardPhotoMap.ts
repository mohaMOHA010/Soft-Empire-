/**
 * Photo map for the Samsung Galaxy A12 (SM-A127F) main PBA.
 *
 * The two images are the service manual's own annotated board photographs
 * (chapter 08-01, "Main PBA top" / "Main PBA bottom"), cropped to the board
 * itself so the manual's white label boxes do not waste screen space.
 *
 * Every hotspot below is a designator the manual prints on that photograph.
 * The x/y values are pixel positions in the cropped image, read off the
 * leader-line arrow head the manual draws for each designator, so each marker
 * sits on the component it names.
 *
 * What this map is: the real board, with the parts the manual actually points
 * at being tappable. What it is not: a full placement sheet. The manual
 * annotates these designators only; the rest of the 756-row part list has no
 * position on the photograph, so it is not on this map.
 */

export interface PhotoHotspot {
  /** Designator as printed on the board photograph. */
  designator: string;
  /** Arabic caption shown next to the marker. */
  ar: string;
  /** Pixel position in the cropped source image. */
  x: number;
  y: number;
}

export interface BoardPhotoSide {
  src: string;
  w: number;
  h: number;
  hotspots: PhotoHotspot[];
}

export const A12_BOARD_PHOTO: Record<'top' | 'bottom', BoardPhotoSide> = {
  top: {
    src: '/assets/boardviews/a12/pba-top.webp',
    w: 978,
    h: 720,
    hotspots: [
      { designator: 'U5000', ar: 'آيسي الباور الرئيسي', x: 613, y: 442 },
      { designator: 'SOC5000', ar: 'كونكتور البطارية', x: 356, y: 661 },
      { designator: 'SOC6000', ar: 'كونكتور الفليكسبل الرئيسي', x: 530, y: 622 },
      { designator: 'SOC7000', ar: 'كونكتور الكاميرا الأمامية', x: 327, y: 84 },
      { designator: 'SOC7003', ar: 'كونكتور كاميرا الماكرو', x: 85, y: 197 },
      { designator: 'SOC7004', ar: 'كونكتور كاميرا البوكيه', x: 369, y: 358 },
      { designator: 'SOC3000', ar: 'كونكتور حساس البصمة', x: 117, y: 661 },
      { designator: 'HDC4000', ar: 'حساس التسارع', x: 214, y: 661 },
      { designator: 'OSC2000', ar: 'مذبذب 26MHz', x: 607, y: 152 },
      { designator: 'MIC6000', ar: 'المايك الفرعي', x: 182, y: 27 },
      { designator: 'LED5000', ar: 'فلاش LED', x: 124, y: 545 },
      { designator: 'ANT2001', ar: 'الهوائي الفرعي', x: 98, y: 78 },
      { designator: 'ANT3000', ar: 'هوائي الواي فاي', x: 787, y: 66 },
      { designator: 'ANT3003', ar: 'هوائي GPS', x: 839, y: 68 },
      { designator: 'ANT100', ar: 'الهوائي الرئيسي', x: 955, y: 429 },
      { designator: 'U2005', ar: 'آيسي الراديو RF', x: 725, y: 197 },
      { designator: 'U3001', ar: 'شريحة بلوتوث / واي فاي', x: 762, y: 178 },
      { designator: 'U1005', ar: 'FEMID', x: 819, y: 255 },
      { designator: 'PAM1000', ar: 'مضخم قدرة HB', x: 890, y: 274 },
      { designator: 'U1000', ar: 'مضخم قدرة MMMB', x: 761, y: 455 },
      { designator: 'RFS1000', ar: 'كونكتور كابل الكواكسيال', x: 923, y: 526 },
    ],
  },
  bottom: {
    src: '/assets/boardviews/a12/pba-bottom.webp',
    w: 743,
    h: 532,
    hotspots: [
      { designator: 'UCP4000', ar: 'شريحة المعالج', x: 381, y: 443 },
      { designator: 'UME5000', ar: 'ذاكرة eMCP', x: 508, y: 443 },
      { designator: 'U5003', ar: 'آيسي باور الواجهات', x: 632, y: 468 },
      { designator: 'SIM5001', ar: 'شريحة SIM / كارت الميموري', x: 110, y: 223 },
      { designator: 'U2002', ar: 'حساس الإمساك', x: 70, y: 353 },
      { designator: 'U3002', ar: 'شريحة NFC', x: 35, y: 373 },
      { designator: 'U2006', ar: 'مضخم استقبال DRX', x: 445, y: 103 },
      { designator: 'SOC7001', ar: 'كونكتور الكاميرا العريضة', x: 555, y: 133 },
      { designator: 'SOC7002', ar: 'كونكتور الكاميرا الواسعة', x: 535, y: 278 },
      { designator: 'ANT5004', ar: 'مفتاح الصوت الأعلى', x: 740, y: 391 },
      { designator: 'ANT5003', ar: 'مفتاح الصوت الأسفل', x: 742, y: 450 },
      { designator: 'ANT5000', ar: 'كونكتور الموتور', x: 15, y: 448 },
      { designator: 'ANT6000', ar: 'هوائي الاستقبال', x: 145, y: 53 },
    ],
  },
};
