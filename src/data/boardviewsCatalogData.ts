export interface BrandMetaSeed {
  slug: string;
  name: string;
  nameAr: string;
  nameEn: string;
  tagline: string;
  accentColor: string;
  sortOrder: number;
  logoUrl: string;
}

export interface ModelSeedInput {
  name: string;
  slug: string;
  series: string;
  year: number;
  chipset: string;
  boardsCount: number;
  accessLevel?: 'free' | 'pro' | 'vip';
  status?: 'available' | 'coming_soon' | 'updating';
}

export const FREE_DAILY_VIEW_LIMIT = 5;

export const BOARDVIEW_PLANS = [
  {
    code: 'monthly_pro' as const,
    name: 'باقة المحترفين الشهرية (Pro)',
    subtitle: 'مثالية لفنيي الصيانة اليومية في المراكز',
    priceEgp: 299,
    durationDays: 30,
    durationLabel: 'شهري (30 يوم)',
    bonusCredits: 5,
    accessScope: 'pro' as const,
    features: [
      'فتح غير محدود لجميع مخططات Free و Pro',
      'إزالة الحد اليومي للمشاهدة بالكامل',
      '5 رصيد إضافي لفتح أي موديلات VIP بشكل دائم',
      'حفظ الملاحظات وقياسات الممانعات والأوفلاين كاش',
    ],
  },
  {
    code: 'yearly_vip' as const,
    name: 'باقة الخبراء السنوية (VIP الشامل)',
    subtitle: 'توفير 45% + فتح كامل لمخططات الفلاجشيب والآيفون',
    priceEgp: 1990,
    durationDays: 365,
    durationLabel: 'سنوي (365 يوم)',
    bonusCredits: 25,
    accessScope: 'vip' as const,
    isBestValue: true,
    features: [
      'وصول شامل غير محدود لجميع المخططات (Free + Pro + VIP)',
      'أولوية إضافة أحدث أجهزة الفلاجشيب والآيفون 2025',
      '25 رصيد موديلات هدية + حفظ أوفلاين للمخططات',
      'دعم فني مباشر عبر مجتمع مهندسي Soft Empire',
    ],
  },
];

export const BOARDVIEW_CREDIT_PACKS = [
  {
    code: 'credits_5' as const,
    name: 'باقة 5 رصيد موديلات',
    credits: 5,
    priceEgp: 150,
    perModelEgp: 30,
    description: 'افتح 5 موديلات مدفوعة (Pro أو VIP) مدى الحياة بدون اشتراك شهري.',
  },
  {
    code: 'credits_15' as const,
    name: 'باقة 15 رصيد موديلات',
    credits: 15,
    priceEgp: 390,
    perModelEgp: 26,
    description: 'أفضل قيمة لفتح 15 موديل مدفوع بالكامل والوصول إليها في أي وقت.',
  },
];

export const ALLOWED_PAYMENT_METHODS = [
  'vodafone_cash',
  'instapay',
  'fawry',
  'card',
  'wallet',
] as const;

export type AllowedPaymentMethod = (typeof ALLOWED_PAYMENT_METHODS)[number];

export function isAllowedPaymentMethod(method: string): method is AllowedPaymentMethod {
  return (ALLOWED_PAYMENT_METHODS as readonly string[]).includes(method);
}

export const EGYPT_POPULAR_SLUGS = [
  'samsung',
  'xiaomi',
  'oppo',
  'realme',
  'infinix',
  'tecno',
  'vivo',
];

export const FEATURED_REPAIR_SLUGS = [
  'galaxy-a15-4g',
  'redmi-note-13-pro-plus',
  'iphone-15-pro-max',
  'galaxy-s24-ultra',
  'oppo-reno-11-5g',
  'infinix-note-40-pro',
  'realme-12-pro-plus',
  'tecno-camon-30-pro',
];

export const BRAND_META_SEEDS: BrandMetaSeed[] = [
  {
    slug: 'samsung',
    name: 'Samsung',
    nameAr: 'سامسونج',
    nameEn: 'Samsung',
    tagline: 'مخططات ومسارات بورد هواتف Galaxy S و A و Z Fold',
    accentColor: '#2F6BFF',
    sortOrder: 1,
    logoUrl: '/api/boardviews/assets/brand/samsung.svg',
  },
  {
    slug: 'xiaomi',
    name: 'Xiaomi',
    nameAr: 'شاومي',
    nameEn: 'Xiaomi',
    tagline: 'مخططات بورد هواتف Xiaomi و Redmi و POCO مع نقاط الاختبار',
    accentColor: '#FF6900',
    sortOrder: 2,
    logoUrl: '/api/boardviews/assets/brand/xiaomi.svg',
  },
  {
    slug: 'oppo',
    name: 'Oppo',
    nameAr: 'أوبو',
    nameEn: 'Oppo',
    tagline: 'خرائط الممانعات ومسارات الشحن لهواتف Reno و Find و A Series',
    accentColor: '#10B981',
    sortOrder: 3,
    logoUrl: '/api/boardviews/assets/brand/oppo.svg',
  },
  {
    slug: 'realme',
    name: 'Realme',
    nameAr: 'ريلمي',
    nameEn: 'Realme',
    tagline: 'مخططات بورد Realme GT و Number و C Series بدقة الطبقات',
    accentColor: '#F59E0B',
    sortOrder: 4,
    logoUrl: '/api/boardviews/assets/brand/realme.svg',
  },
  {
    slug: 'infinix',
    name: 'Infinix',
    nameAr: 'إنفنكس',
    nameEn: 'Infinix',
    tagline: 'بورد فيو ومخططات مسارات هواتف Note و Hot و Zero و Smart',
    accentColor: '#22D3EE',
    sortOrder: 5,
    logoUrl: '/api/boardviews/assets/brand/infinix.svg',
  },
  {
    slug: 'tecno',
    name: 'Tecno',
    nameAr: 'تكنو',
    nameEn: 'Tecno',
    tagline: 'مخططات الصيانة الكاملة لهواتف Camon و Spark و Pova و Phantom',
    accentColor: '#3B82F6',
    sortOrder: 6,
    logoUrl: '/api/boardviews/assets/brand/tecno.svg',
  },
  {
    slug: 'vivo',
    name: 'Vivo',
    nameAr: 'فيفو',
    nameEn: 'Vivo',
    tagline: 'تفاصيل اللوحة الأم وبوردة الشحن لهواتف Vivo V و X و Y',
    accentColor: '#6366F1',
    sortOrder: 7,
    logoUrl: '/api/boardviews/assets/brand/vivo.svg',
  },
  {
    slug: 'huawei',
    name: 'Huawei',
    nameAr: 'هواوي',
    nameEn: 'Huawei',
    tagline: 'مخططات هندسية وبورد فيو لسلسلة Pura و Mate و Nova',
    accentColor: '#EF4444',
    sortOrder: 8,
    logoUrl: '/api/boardviews/assets/brand/huawei.svg',
  },
  {
    slug: 'honor',
    name: 'Honor',
    nameAr: 'هونر',
    nameEn: 'Honor',
    tagline: 'مخططات هواتف Honor Magic و X و Number Series بممانعات كاملة',
    accentColor: '#06B6D4',
    sortOrder: 9,
    logoUrl: '/api/boardviews/assets/brand/honor.svg',
  },
  {
    slug: 'apple',
    name: 'Apple',
    nameAr: 'أبل',
    nameEn: 'Apple',
    tagline: 'بورد فيو ثنائي الطبقة (Sandwich Board) لهواتف iPhone الحديثة',
    accentColor: '#94A3B8',
    sortOrder: 10,
    logoUrl: '/api/boardviews/assets/brand/apple.svg',
  },
  {
    slug: 'motorola',
    name: 'Motorola',
    nameAr: 'موتورولا',
    nameEn: 'Motorola',
    tagline: 'مخططات اللوحة الأم لهواتف Edge و Moto G و Razr القابلة للطي',
    accentColor: '#8B5CF6',
    sortOrder: 11,
    logoUrl: '/api/boardviews/assets/brand/motorola.svg',
  },
  {
    slug: 'nokia',
    name: 'Nokia',
    nameAr: 'نوكيا',
    nameEn: 'Nokia',
    tagline: 'مخططات هواتف Nokia HMD الحديثة ومسارات الباور والشبكة',
    accentColor: '#2563EB',
    sortOrder: 12,
    logoUrl: '/api/boardviews/assets/brand/nokia.svg',
  },
];

export const MODELS_BY_BRAND: Record<string, ModelSeedInput[]> = {
  samsung: [
    { name: 'Galaxy S24 Ultra (SM-S928B)', slug: 'galaxy-s24-ultra', series: 'Galaxy S', year: 2024, chipset: 'Snapdragon 8 Gen 3', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Galaxy S23 Ultra (SM-S918B)', slug: 'galaxy-s23-ultra', series: 'Galaxy S', year: 2023, chipset: 'Snapdragon 8 Gen 2', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Galaxy S22 Ultra (SM-S908E)', slug: 'galaxy-s22-ultra', series: 'Galaxy S', year: 2022, chipset: 'Snapdragon 8 Gen 1', boardsCount: 2, accessLevel: 'free' },
    { name: 'Galaxy A55 5G (SM-A556E)', slug: 'galaxy-a55-5g', series: 'Galaxy A', year: 2024, chipset: 'Exynos 1480', boardsCount: 2, accessLevel: 'free' },
    { name: 'Galaxy A54 5G (SM-A546E)', slug: 'galaxy-a54-5g', series: 'Galaxy A', year: 2023, chipset: 'Exynos 1380', boardsCount: 2, accessLevel: 'free' },
    { name: 'Galaxy A35 5G (SM-A356E)', slug: 'galaxy-a35-5g', series: 'Galaxy A', year: 2024, chipset: 'Exynos 1380', boardsCount: 2, accessLevel: 'free' },
    { name: 'Galaxy A24 4G (SM-A245F)', slug: 'galaxy-a24-4g', series: 'Galaxy A', year: 2023, chipset: 'Helio G99', boardsCount: 2, accessLevel: 'free' },
    { name: 'Galaxy A15 4G (SM-A155F)', slug: 'galaxy-a15-4g', series: 'Galaxy A', year: 2024, chipset: 'Helio G99', boardsCount: 2, accessLevel: 'free' },
    { name: 'Galaxy A14 4G (SM-A145F)', slug: 'galaxy-a14-4g', series: 'Galaxy A', year: 2023, chipset: 'Exynos 850', boardsCount: 2, accessLevel: 'free' },
    { name: 'Galaxy Z Fold 5 (SM-F946B)', slug: 'galaxy-z-fold-5', series: 'Galaxy Z', year: 2023, chipset: 'Snapdragon 8 Gen 2', boardsCount: 2, accessLevel: 'vip' },
    { name: 'Galaxy A12 (SM-A127F)', slug: 'galaxy-a12', series: 'Galaxy A', year: 2021, chipset: 'Exynos 850 (S5E3830)', boardsCount: 2, accessLevel: 'free' },
  ],
  xiaomi: [
    { name: 'Xiaomi 14 Ultra', slug: 'xiaomi-14-ultra', series: 'Xiaomi Flagship', year: 2024, chipset: 'Snapdragon 8 Gen 3', boardsCount: 2, accessLevel: 'vip' },
    { name: 'Xiaomi 13T Pro', slug: 'xiaomi-13t-pro', series: 'Xiaomi T', year: 2023, chipset: 'Dimensity 9200+', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Redmi Note 13 Pro+ 5G', slug: 'redmi-note-13-pro-plus', series: 'Redmi Note', year: 2024, chipset: 'Dimensity 7200 Ultra', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Redmi Note 13 4G', slug: 'redmi-note-13-4g', series: 'Redmi Note', year: 2024, chipset: 'Snapdragon 685', boardsCount: 2, accessLevel: 'free' },
    { name: 'Redmi Note 12 4G', slug: 'redmi-note-12-4g', series: 'Redmi Note', year: 2023, chipset: 'Snapdragon 685', boardsCount: 2, accessLevel: 'free' },
    { name: 'Redmi Note 11', slug: 'redmi-note-11', series: 'Redmi Note', year: 2022, chipset: 'Snapdragon 680', boardsCount: 2, accessLevel: 'free' },
    { name: 'Redmi 13C', slug: 'redmi-13c', series: 'Redmi', year: 2023, chipset: 'Helio G85', boardsCount: 2, accessLevel: 'free' },
    { name: 'Redmi 12', slug: 'redmi-12', series: 'Redmi', year: 2023, chipset: 'Helio G88', boardsCount: 2, accessLevel: 'free' },
    { name: 'POCO X6 Pro 5G', slug: 'poco-x6-pro-5g', series: 'POCO X', year: 2024, chipset: 'Dimensity 8300 Ultra', boardsCount: 2, accessLevel: 'pro' },
    { name: 'POCO F5', slug: 'poco-f5', series: 'POCO F', year: 2023, chipset: 'Snapdragon 7+ Gen 2', boardsCount: 2, accessLevel: 'free' },
  ],
  oppo: [
    { name: 'Oppo Find X7 Ultra', slug: 'oppo-find-x7-ultra', series: 'Find X', year: 2024, chipset: 'Snapdragon 8 Gen 3', boardsCount: 2, accessLevel: 'vip' },
    { name: 'Oppo Reno 12 Pro 5G', slug: 'oppo-reno-12-pro', series: 'Reno', year: 2024, chipset: 'Dimensity 7300 Energy', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Oppo Reno 11 5G', slug: 'oppo-reno-11-5g', series: 'Reno', year: 2024, chipset: 'Dimensity 7050', boardsCount: 2, accessLevel: 'free' },
    { name: 'Oppo Reno 10 5G', slug: 'oppo-reno-10-5g', series: 'Reno', year: 2023, chipset: 'Dimensity 7050', boardsCount: 2, accessLevel: 'free' },
    { name: 'Oppo Reno 8T 4G', slug: 'oppo-reno-8t-4g', series: 'Reno', year: 2023, chipset: 'Helio G99', boardsCount: 2, accessLevel: 'free' },
    { name: 'Oppo A98 5G', slug: 'oppo-a98-5g', series: 'A Series', year: 2023, chipset: 'Snapdragon 695', boardsCount: 2, accessLevel: 'free' },
    { name: 'Oppo A78 4G', slug: 'oppo-a78-4g', series: 'A Series', year: 2023, chipset: 'Snapdragon 680', boardsCount: 2, accessLevel: 'free' },
    { name: 'Oppo A60', slug: 'oppo-a60', series: 'A Series', year: 2024, chipset: 'Snapdragon 680', boardsCount: 2, accessLevel: 'free' },
    { name: 'Oppo A58 4G', slug: 'oppo-a58-4g', series: 'A Series', year: 2023, chipset: 'Helio G85', boardsCount: 2, accessLevel: 'free' },
    { name: 'Oppo A38', slug: 'oppo-a38', series: 'A Series', year: 2023, chipset: 'Helio G85', boardsCount: 2, accessLevel: 'free' },
  ],
  realme: [
    { name: 'Realme GT 6', slug: 'realme-gt-6', series: 'GT Series', year: 2024, chipset: 'Snapdragon 8s Gen 3', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Realme GT Neo 5', slug: 'realme-gt-neo-5', series: 'GT Series', year: 2023, chipset: 'Snapdragon 8+ Gen 1', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Realme 12 Pro+ 5G', slug: 'realme-12-pro-plus', series: 'Number Series', year: 2024, chipset: 'Snapdragon 7s Gen 2', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Realme 11 Pro 5G', slug: 'realme-11-pro-5g', series: 'Number Series', year: 2023, chipset: 'Dimensity 7050', boardsCount: 2, accessLevel: 'free' },
    { name: 'Realme 11 4G', slug: 'realme-11-4g', series: 'Number Series', year: 2023, chipset: 'Helio G99', boardsCount: 2, accessLevel: 'free' },
    { name: 'Realme 10 4G', slug: 'realme-10-4g', series: 'Number Series', year: 2022, chipset: 'Helio G99', boardsCount: 2, accessLevel: 'free' },
    { name: 'Realme C67', slug: 'realme-c67', series: 'C Series', year: 2023, chipset: 'Snapdragon 685', boardsCount: 2, accessLevel: 'free' },
    { name: 'Realme C55', slug: 'realme-c55', series: 'C Series', year: 2023, chipset: 'Helio G88', boardsCount: 2, accessLevel: 'free' },
    { name: 'Realme C53', slug: 'realme-c53', series: 'C Series', year: 2023, chipset: 'Unisoc T612', boardsCount: 2, accessLevel: 'free' },
    { name: 'Realme Narzo 60', slug: 'realme-narzo-60', series: 'Narzo', year: 2023, chipset: 'Dimensity 6020', boardsCount: 1, accessLevel: 'free' },
  ],
  infinix: [
    { name: 'Infinix GT 20 Pro', slug: 'infinix-gt-20-pro', series: 'GT Series', year: 2024, chipset: 'Dimensity 8200 Ultimate', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Infinix Zero 30 5G', slug: 'infinix-zero-30-5g', series: 'Zero', year: 2023, chipset: 'Dimensity 8020', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Infinix Note 40 Pro', slug: 'infinix-note-40-pro', series: 'Note', year: 2024, chipset: 'Helio G99 Ultimate', boardsCount: 2, accessLevel: 'free' },
    { name: 'Infinix Note 30 Pro', slug: 'infinix-note-30-pro', series: 'Note', year: 2023, chipset: 'Helio G99', boardsCount: 2, accessLevel: 'free' },
    { name: 'Infinix Note 30 4G', slug: 'infinix-note-30-4g', series: 'Note', year: 2023, chipset: 'Helio G99', boardsCount: 2, accessLevel: 'free' },
    { name: 'Infinix Hot 40 Pro', slug: 'infinix-hot-40-pro', series: 'Hot', year: 2023, chipset: 'Helio G99', boardsCount: 2, accessLevel: 'free' },
    { name: 'Infinix Hot 30', slug: 'infinix-hot-30', series: 'Hot', year: 2023, chipset: 'Helio G88', boardsCount: 2, accessLevel: 'free' },
    { name: 'Infinix Smart 8', slug: 'infinix-smart-8', series: 'Smart', year: 2023, chipset: 'Unisoc T606', boardsCount: 1, accessLevel: 'free' },
    { name: 'Infinix Smart 7', slug: 'infinix-smart-7', series: 'Smart', year: 2023, chipset: 'Helio A22', boardsCount: 1, accessLevel: 'free' },
  ],
  tecno: [
    { name: 'Tecno Phantom V Fold', slug: 'tecno-phantom-v-fold', series: 'Phantom', year: 2023, chipset: 'Dimensity 9000+', boardsCount: 2, accessLevel: 'vip' },
    { name: 'Tecno Camon 30 Premier', slug: 'tecno-camon-30-premier', series: 'Camon', year: 2024, chipset: 'Dimensity 8200 Ultimate', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Tecno Camon 30 Pro 5G', slug: 'tecno-camon-30-pro', series: 'Camon', year: 2024, chipset: 'Dimensity 8200', boardsCount: 2, accessLevel: 'free' },
    { name: 'Tecno Camon 20 Pro', slug: 'tecno-camon-20-pro', series: 'Camon', year: 2023, chipset: 'Helio G99', boardsCount: 2, accessLevel: 'free' },
    { name: 'Tecno Pova 6 Pro 5G', slug: 'tecno-pova-6-pro', series: 'Pova', year: 2024, chipset: 'Dimensity 6080', boardsCount: 2, accessLevel: 'free' },
    { name: 'Tecno Pova 5', slug: 'tecno-pova-5', series: 'Pova', year: 2023, chipset: 'Helio G99', boardsCount: 2, accessLevel: 'free' },
    { name: 'Tecno Spark 20 Pro+', slug: 'tecno-spark-20-pro-plus', series: 'Spark', year: 2024, chipset: 'Helio G99 Ultimate', boardsCount: 2, accessLevel: 'free' },
    { name: 'Tecno Spark 10 Pro', slug: 'tecno-spark-10-pro', series: 'Spark', year: 2023, chipset: 'Helio G88', boardsCount: 2, accessLevel: 'free' },
    { name: 'Tecno Pop 8', slug: 'tecno-pop-8', series: 'Pop', year: 2023, chipset: 'Unisoc T606', boardsCount: 1, accessLevel: 'free' },
  ],
  vivo: [
    { name: 'Vivo X100 Pro', slug: 'vivo-x100-pro', series: 'X Series', year: 2024, chipset: 'Dimensity 9300', boardsCount: 2, accessLevel: 'vip' },
    { name: 'Vivo V30 Pro', slug: 'vivo-v30-pro', series: 'V Series', year: 2024, chipset: 'Dimensity 8200', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Vivo V30 5G', slug: 'vivo-v30-5g', series: 'V Series', year: 2024, chipset: 'Snapdragon 7 Gen 3', boardsCount: 2, accessLevel: 'free' },
    { name: 'Vivo V29 5G', slug: 'vivo-v29-5g', series: 'V Series', year: 2023, chipset: 'Snapdragon 778G', boardsCount: 2, accessLevel: 'free' },
    { name: 'Vivo V27 5G', slug: 'vivo-v27-5g', series: 'V Series', year: 2023, chipset: 'Dimensity 7200', boardsCount: 2, accessLevel: 'free' },
    { name: 'Vivo Y36 4G', slug: 'vivo-y36-4g', series: 'Y Series', year: 2023, chipset: 'Snapdragon 680', boardsCount: 2, accessLevel: 'free' },
    { name: 'Vivo Y27', slug: 'vivo-y27', series: 'Y Series', year: 2023, chipset: 'Helio G85', boardsCount: 2, accessLevel: 'free' },
    { name: 'Vivo Y17s', slug: 'vivo-y17s', series: 'Y Series', year: 2023, chipset: 'Helio G85', boardsCount: 1, accessLevel: 'free' },
    { name: 'Vivo T3 5G', slug: 'vivo-t3-5g', series: 'T Series', year: 2024, chipset: 'Dimensity 7200', boardsCount: 2, accessLevel: 'free' },
  ],
  huawei: [
    { name: 'Huawei Pura 70 Ultra', slug: 'huawei-pura-70-ultra', series: 'Pura', year: 2024, chipset: 'Kirin 9010', boardsCount: 2, accessLevel: 'vip' },
    { name: 'Huawei Pura 70 Pro', slug: 'huawei-pura-70-pro', series: 'Pura', year: 2024, chipset: 'Kirin 9010', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Huawei Mate 60 Pro', slug: 'huawei-mate-60-pro', series: 'Mate', year: 2023, chipset: 'Kirin 9000S', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Huawei P60 Pro', slug: 'huawei-p60-pro', series: 'P Series', year: 2023, chipset: 'Snapdragon 8+ Gen 1 4G', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Huawei Nova 12s', slug: 'huawei-nova-12s', series: 'Nova', year: 2024, chipset: 'Snapdragon 778G 4G', boardsCount: 2, accessLevel: 'free' },
    { name: 'Huawei Nova 11i', slug: 'huawei-nova-11i', series: 'Nova', year: 2023, chipset: 'Snapdragon 680', boardsCount: 2, accessLevel: 'free' },
    { name: 'Huawei Nova 10 SE', slug: 'huawei-nova-10-se', series: 'Nova', year: 2022, chipset: 'Snapdragon 680', boardsCount: 2, accessLevel: 'free' },
    { name: 'Huawei Nova Y91', slug: 'huawei-nova-y91', series: 'Nova Y', year: 2023, chipset: 'Snapdragon 680', boardsCount: 2, accessLevel: 'free' },
    { name: 'Huawei Nova Y70', slug: 'huawei-nova-y70', series: 'Nova Y', year: 2022, chipset: 'Kirin 710A', boardsCount: 2, accessLevel: 'free' },
  ],
  honor: [
    { name: 'Honor Magic 6 Pro', slug: 'honor-magic-6-pro', series: 'Magic', year: 2024, chipset: 'Snapdragon 8 Gen 3', boardsCount: 2, accessLevel: 'vip' },
    { name: 'Honor Magic V2', slug: 'honor-magic-v2', series: 'Magic', year: 2023, chipset: 'Snapdragon 8 Gen 2', boardsCount: 2, accessLevel: 'vip' },
    { name: 'Honor 200 Pro', slug: 'honor-200-pro', series: 'Number Series', year: 2024, chipset: 'Snapdragon 8s Gen 3', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Honor 90 5G', slug: 'honor-90-5g', series: 'Number Series', year: 2023, chipset: 'Snapdragon 7 Gen 1', boardsCount: 2, accessLevel: 'free' },
    { name: 'Honor X9b 5G', slug: 'honor-x9b-5g', series: 'X Series', year: 2023, chipset: 'Snapdragon 6 Gen 1', boardsCount: 2, accessLevel: 'free' },
    { name: 'Honor X9a', slug: 'honor-x9a', series: 'X Series', year: 2023, chipset: 'Snapdragon 695', boardsCount: 2, accessLevel: 'free' },
    { name: 'Honor X8b', slug: 'honor-x8b', series: 'X Series', year: 2023, chipset: 'Snapdragon 680', boardsCount: 2, accessLevel: 'free' },
    { name: 'Honor X7b', slug: 'honor-x7b', series: 'X Series', year: 2023, chipset: 'Snapdragon 680', boardsCount: 2, accessLevel: 'free' },
    { name: 'Honor X6a', slug: 'honor-x6a', series: 'X Series', year: 2023, chipset: 'Helio G36', boardsCount: 1, accessLevel: 'free' },
  ],
  apple: [
    { name: 'iPhone 16 Pro Max (A3296)', slug: 'iphone-16-pro-max', series: 'iPhone 16', year: 2024, chipset: 'Apple A18 Pro', boardsCount: 2, accessLevel: 'vip' },
    { name: 'iPhone 15 Pro Max (A3106)', slug: 'iphone-15-pro-max', series: 'iPhone 15', year: 2023, chipset: 'Apple A17 Pro', boardsCount: 2, accessLevel: 'pro' },
    { name: 'iPhone 15 Pro (A3102)', slug: 'iphone-15-pro', series: 'iPhone 15', year: 2023, chipset: 'Apple A17 Pro', boardsCount: 2, accessLevel: 'pro' },
    { name: 'iPhone 15 (A3090)', slug: 'iphone-15', series: 'iPhone 15', year: 2023, chipset: 'Apple A16 Bionic', boardsCount: 2, accessLevel: 'free' },
    { name: 'iPhone 14 Pro Max (A2894)', slug: 'iphone-14-pro-max', series: 'iPhone 14', year: 2022, chipset: 'Apple A16 Bionic', boardsCount: 2, accessLevel: 'pro' },
    { name: 'iPhone 14 Pro (A2890)', slug: 'iphone-14-pro', series: 'iPhone 14', year: 2022, chipset: 'Apple A16 Bionic', boardsCount: 2, accessLevel: 'free' },
    { name: 'iPhone 13 Pro Max (A2643)', slug: 'iphone-13-pro-max', series: 'iPhone 13', year: 2021, chipset: 'Apple A15 Bionic', boardsCount: 2, accessLevel: 'free' },
    { name: 'iPhone 13 (A2633)', slug: 'iphone-13', series: 'iPhone 13', year: 2021, chipset: 'Apple A15 Bionic', boardsCount: 2, accessLevel: 'free' },
    { name: 'iPhone 12 Pro Max (A2411)', slug: 'iphone-12-pro-max', series: 'iPhone 12', year: 2020, chipset: 'Apple A14 Bionic', boardsCount: 2, accessLevel: 'free' },
    { name: 'iPhone 11 Pro Max (A2218)', slug: 'iphone-11-pro-max', series: 'iPhone 11', year: 2019, chipset: 'Apple A13 Bionic', boardsCount: 2, accessLevel: 'free' },
    { name: 'iPhone 11 Pro (A2215)', slug: 'iphone-11-pro', series: 'iPhone 11', year: 2019, chipset: 'Apple A13 Bionic', boardsCount: 1, accessLevel: 'free' },
  ],
  motorola: [
    { name: 'Motorola Edge 50 Ultra', slug: 'motorola-edge-50-ultra', series: 'Edge', year: 2024, chipset: 'Snapdragon 8s Gen 3', boardsCount: 2, accessLevel: 'vip' },
    { name: 'Motorola Edge 50 Pro', slug: 'motorola-edge-50-pro', series: 'Edge', year: 2024, chipset: 'Snapdragon 7 Gen 3', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Motorola Edge 40 Neo', slug: 'motorola-edge-40-neo', series: 'Edge', year: 2023, chipset: 'Dimensity 7030', boardsCount: 2, accessLevel: 'free' },
    { name: 'Motorola Razr 40 Ultra', slug: 'motorola-razr-40-ultra', series: 'Razr', year: 2023, chipset: 'Snapdragon 8+ Gen 1', boardsCount: 2, accessLevel: 'vip' },
    { name: 'Moto G84 5G', slug: 'moto-g84-5g', series: 'Moto G', year: 2023, chipset: 'Snapdragon 695', boardsCount: 2, accessLevel: 'free' },
    { name: 'Moto G54 5G', slug: 'moto-g54-5g', series: 'Moto G', year: 2023, chipset: 'Dimensity 7020', boardsCount: 2, accessLevel: 'free' },
    { name: 'Moto G34 5G', slug: 'moto-g34-5g', series: 'Moto G', year: 2024, chipset: 'Snapdragon 695', boardsCount: 2, accessLevel: 'free' },
    { name: 'Moto G24 Power', slug: 'moto-g24-power', series: 'Moto G', year: 2024, chipset: 'Helio G85', boardsCount: 1, accessLevel: 'free' },
    { name: 'Moto E14', slug: 'moto-e14', series: 'Moto E', year: 2024, chipset: 'Unisoc T606', boardsCount: 1, accessLevel: 'free' },
  ],
  nokia: [
    { name: 'Nokia X30 5G', slug: 'nokia-x30-5g', series: 'X Series', year: 2022, chipset: 'Snapdragon 695', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Nokia XR21', slug: 'nokia-xr21', series: 'XR Series', year: 2023, chipset: 'Snapdragon 695', boardsCount: 2, accessLevel: 'pro' },
    { name: 'Nokia G60 5G', slug: 'nokia-g60-5g', series: 'G Series', year: 2022, chipset: 'Snapdragon 695', boardsCount: 2, accessLevel: 'free' },
    { name: 'Nokia G42 5G', slug: 'nokia-g42-5g', series: 'G Series', year: 2023, chipset: 'Snapdragon 480+', boardsCount: 2, accessLevel: 'free' },
    { name: 'Nokia G22', slug: 'nokia-g22', series: 'G Series', year: 2023, chipset: 'Unisoc T606', boardsCount: 2, accessLevel: 'free' },
    { name: 'Nokia G21', slug: 'nokia-g21', series: 'G Series', year: 2022, chipset: 'Unisoc T606', boardsCount: 2, accessLevel: 'free' },
    { name: 'Nokia C32', slug: 'nokia-c32', series: 'C Series', year: 2023, chipset: 'Unisoc SC9863A', boardsCount: 1, accessLevel: 'free' },
    { name: 'Nokia C22', slug: 'nokia-c22', series: 'C Series', year: 2023, chipset: 'Unisoc SC9863A', boardsCount: 1, accessLevel: 'free' },
    { name: 'HMD Pulse Pro', slug: 'hmd-pulse-pro', series: 'HMD Pulse', year: 2024, chipset: 'Unisoc T606', boardsCount: 2, accessLevel: 'free' },
  ],
};

export const MODEL_NUMBER_MAP: Record<string, string> = {
  'iphone-11-pro': 'A2215',
  'galaxy-a12': 'SM-A127F',
  'xiaomi-14-ultra': '24030PN60G',
  'xiaomi-13t-pro': '23078PND5G',
  'redmi-note-13-pro-plus': '23090RA98G',
  'redmi-note-13-4g': '23129RAA4G',
  'redmi-note-12-4g': '23021RAAEG',
  'redmi-note-11': '2201117TG',
  'redmi-13c': '23100RN82L',
  'redmi-12': '23053RN02Y',
  'poco-x6-pro-5g': '2311DRK48G',
  'poco-f5': '23049PCD8G',
  'oppo-find-x7-ultra': 'PHY110',
  'oppo-reno-12-pro': 'CPH2629',
  'oppo-reno-11-5g': 'CPH2599',
  'oppo-reno-10-5g': 'CPH2531',
  'oppo-reno-8t-4g': 'CPH2481',
  'oppo-a98-5g': 'CPH2529',
  'oppo-a78-4g': 'CPH2565',
  'oppo-a60': 'CPH2631',
  'oppo-a58-4g': 'CPH2577',
  'oppo-a38': 'CPH2579',
  'realme-gt-6': 'RMX3851',
  'realme-gt-neo-5': 'RMX3706',
  'realme-12-pro-plus': 'RMX3840',
  'realme-11-pro-5g': 'RMX3771',
  'realme-11-4g': 'RMX3636',
  'realme-10-4g': 'RMX3630',
  'realme-c67': 'RMX3890',
  'realme-c55': 'RMX3710',
  'realme-c53': 'RMX3760',
  'realme-narzo-60': 'RMX3750',
  'infinix-gt-20-pro': 'X6871',
  'infinix-zero-30-5g': 'X6731',
  'infinix-note-40-pro': 'X6851',
  'infinix-note-30-pro': 'X678B',
  'infinix-note-30-4g': 'X6833B',
  'infinix-hot-40-pro': 'X6837',
  'infinix-hot-30': 'X6831',
  'infinix-smart-8': 'X6525',
  'infinix-smart-7': 'X6515',
  'tecno-phantom-v-fold': 'AD10',
  'tecno-camon-30-premier': 'CL9',
  'tecno-camon-30-pro': 'CL8',
  'tecno-camon-20-pro': 'CK7N',
  'tecno-pova-6-pro': 'LI9',
  'tecno-pova-5': 'LH7N',
  'tecno-spark-20-pro-plus': 'KJ7',
  'tecno-spark-10-pro': 'KI7',
  'tecno-pop-8': 'BG6',
  'vivo-x100-pro': 'V2324A',
  'vivo-v30-pro': 'V2319',
  'vivo-v30-5g': 'V2318',
  'vivo-v29-5g': 'V2250',
  'vivo-v27-5g': 'V2231',
  'vivo-y36-4g': 'V2247',
  'vivo-y27': 'V2249',
  'vivo-y17s': 'V2310',
  'vivo-t3-5g': 'V2334',
  'huawei-pura-70-ultra': 'HBP-AL00',
  'huawei-pura-70-pro': 'HBP-LX9',
  'huawei-mate-60-pro': 'ALN-AL00',
  'huawei-p60-pro': 'MNA-LX9',
  'huawei-nova-12s': 'FOA-LX9',
  'huawei-nova-11i': 'MAO-LX9',
  'huawei-nova-10-se': 'BNE-LX1',
  'huawei-nova-y91': 'STG-LX1',
  'huawei-nova-y70': 'MGA-LX9',
  'honor-magic-6-pro': 'BVL-N49',
  'honor-magic-v2': 'VER-N49',
  'honor-200-pro': 'ELP-NX9',
  'honor-90-5g': 'REA-NX9',
  'honor-x9b-5g': 'ALI-NX1',
  'honor-x9a': 'RMO-NX1',
  'honor-x8b': 'LLY-LX1',
  'honor-x7b': 'CLK-LX1',
  'honor-x6a': 'WDY-LX1',
  'motorola-edge-50-ultra': 'XT2401-2',
  'motorola-edge-50-pro': 'XT2403-2',
  'motorola-edge-40-neo': 'XT2307-1',
  'motorola-razr-40-ultra': 'XT2321-1',
  'moto-g84-5g': 'XT2347-2',
  'moto-g54-5g': 'XT2343-2',
  'moto-g34-5g': 'XT2363-2',
  'moto-g24-power': 'XT2425-3',
  'moto-e14': 'XT2421-12',
  'nokia-x30-5g': 'TA-1443',
  'nokia-xr21': 'TA-1486',
  'nokia-g60-5g': 'TA-1479',
  'nokia-g42-5g': 'TA-1581',
  'nokia-g22': 'TA-1528',
  'nokia-g21': 'TA-1418',
  'nokia-c32': 'TA-1534',
  'nokia-c22': 'TA-1533',
  'hmd-pulse-pro': 'TA-1595',
};

export function extractModelInfo(rawName: string, slug: string) {
  const match = rawName.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (match) {
    return {
      displayName: match[1].trim(),
      modelNumber: match[2].trim(),
    };
  }
  return {
    displayName: rawName.trim(),
    modelNumber: MODEL_NUMBER_MAP[slug] ?? slug.toUpperCase().slice(0, 10),
  };
}

export function deriveHardwareSpecs(
  brandSlug: string,
  chipset: string,
  year: number,
  modelNumber: string
) {
  const chipLower = chipset.toLowerCase();
  let pmic = 'PM8550B + PMK8550';
  let chargingIc = 'SMB1396 / BQ25980';
  let displayDriver = 'S2DOS05 / TPS65632';
  let audioCodec = 'WCD9385 Hi-Fi Audio';
  let memoryType = year >= 2024 ? 'UFS 4.0 · LPDDR5X' : 'UFS 3.1 · LPDDR5';
  // Samsung Galaxy A12 (SM-A127F) — the designators come straight from the
  // SM-A127F service manual this site carries the Arabic guide for.
  if (modelNumber === 'SM-A127F') {
    return {
      pmic: 'U5000 — PMIC رئيسي (6 مخارج Buck)',
      chargingIc: 'U6002 — حماية ومسار الشحن VBUS OVP/IF',
      displayDriver: 'U6001 — مغذي شاشة TFT (VSN −5.9V / VSP 5.9V)',
      audioCodec: 'كوديك داخل SoC + مكبر SUB PBA',
      memoryType: 'eMMC 5.1 · LPDDR4X',
      variantCodes: ['SM-A127F', 'SM-A127M', 'SM-A127F/DS (MEA)'],
      repairCheckpoints: [
        {
          rail: 'TRST_N @ R3008 (زرار الباور مضغوط)',
          diodeMode: '1.8V',
          note: 'إشارة بدء التشغيل. لو مش موجودة العيب في مسار الباور مش في الشاشة.',
        },
        {
          rail: 'L5001 / L5002 / L5003 (خرج U5000)',
          diodeMode: '> 0.75V',
          note: 'مخارج PMIC الأساسية. هامش ±10% على كل جهد خارج من U5000.',
        },
        {
          rail: 'L5004 (تغذية الـ RF) / C5149 + C5144 (SIM)',
          diodeMode: '1.35V / 1.8-3.0V',
          note: 'لو جهد SIM سليم والعطل مستمر، الشك في UCP4000 وليس التغذية.',
        },
        {
          rail: 'C6028 (VBUS_OVP) / C6029 (VBUS_IF)',
          diodeMode: '5V أو 9V',
          note: 'مدخل الشحن قبل وبعد الحماية. فرق القراءة يحدد مكان العطل في U6002.',
        },
      ],
    };
  }


  if (brandSlug === 'apple') {
    pmic = year >= 2023 ? 'Apple 338S00946 + 338S00942' : 'Apple 338S00819';
    chargingIc = 'SN2611A0 / Hydra USB-C/Lightning';
    displayDriver = 'TPS65657B0 OLED PMIC';
    audioCodec = 'Cirrus Logic 338S00738';
    memoryType = year >= 2023 ? 'NVMe PCIe · LPDDR5' : 'NVMe · LPDDR4X';
  } else if (chipLower.includes('exynos')) {
    pmic = year >= 2024 ? 'S2MPS27 + S2MPS28' : 'S2MPU13 / S2MPU15';
    chargingIc = 'S2MU106X01 / LN8000';
    displayDriver = 'S2DOS05 AMOLED PMIC';
    audioCodec = 'Cirrus Logic CS35L41';
    memoryType = year >= 2024 ? 'UFS 3.1 · LPDDR5' : 'UFS 2.2 · LPDDR4X';
  } else if (chipLower.includes('dimensity') || chipLower.includes('helio')) {
    pmic =
      chipLower.includes('dimensity 9') || chipLower.includes('dimensity 8')
        ? 'MT6363 + MT6373 Dual PMIC'
        : 'MT6358W / MT6366';
    chargingIc = chipLower.includes('helio') ? 'MT6370 / BQ25601' : 'MT6375 + SC8551';
    displayDriver = 'OCP2138 / NT50358A';
    audioCodec = 'MT6359 Audio + AW88261 PA';
    memoryType = chipLower.includes('dimensity 9')
      ? 'UFS 4.0 · LPDDR5X'
      : chipLower.includes('helio')
      ? 'UFS 2.2 · LPDDR4X'
      : 'UFS 3.1 · LPDDR5';
  } else if (chipLower.includes('kirin')) {
    pmic = 'Hi6421V900 + Hi6422';
    chargingIc = 'Hi6526 SuperCharge 66W/100W';
    displayDriver = 'Hi6422V310 OLED Driver';
    audioCodec = 'Hi6405 Hi-Res Audio';
    memoryType = 'UFS 3.1 · LPDDR5';
  } else if (chipLower.includes('unisoc')) {
    pmic = 'SC2730 / UMP510G';
    chargingIc = 'SGM41511 / ETA6953';
    displayDriver = 'AW9961 Backlight Boost';
    audioCodec = 'SC2730 Integrated Codec';
    memoryType = 'eMMC 5.1 / UFS 2.1 · LPDDR4X';
  } else if (chipLower.includes('snapdragon 6') || chipLower.includes('snapdragon 4')) {
    pmic = 'PM6225 + PMI632';
    chargingIc = 'SMB1355 / BQ25890';
    displayDriver = 'LM3697 / SGM3804';
    audioCodec = 'WCD9370';
    memoryType = 'UFS 2.2 · LPDDR4X';
  }

  const variantCodes = [
    modelNumber,
    `${modelNumber}-DS (MEA)`,
    `${modelNumber}/Global`,
  ];

  const repairCheckpoints = [
    {
      rail: 'VBAT / VSYS_MAIN',
      diodeMode: '0.380V - 0.440V',
      note: 'افحص الممانعة على مكثفات دخل آيسي الشحن قبل توصيل الباور سبلاي.',
    },
    {
      rail: 'VBUS_USB_IN (5V / 9V)',
      diodeMode: '0.460V - 0.540V',
      note: 'راجع دايود الحماية OVP ومنظم الجهد عند أعطال الشحن الوهمي أو عدم سحب الأمبير.',
    },
    {
      rail: 'I2C_SDA / SCL (Sensors & Display)',
      diodeMode: '0.410V - 0.490V',
      note: 'تطابق القراءات على مقاومات الرفع يحدد سلامة خط التواصل مع المعالج.',
    },
  ];

  return {
    pmic,
    memoryType,
    chargingIc,
    displayDriver,
    audioCodec,
    variantCodes,
    repairCheckpoints,
  };
}

export function renderBrandSvg(file: string): string {
  const slug = String(file || '').replace(/\.svg$/i, '').toLowerCase();
  const BRAND_SVG_META: Record<string, { word: string; color: string; size: number }> = {
    samsung: { word: 'SAMSUNG', color: '#2F6BFF', size: 15 },
    xiaomi: { word: 'MI', color: '#FF6900', size: 28 },
    oppo: { word: 'oppo', color: '#10B981', size: 22 },
    realme: { word: 'realme', color: '#F59E0B', size: 18 },
    infinix: { word: 'Infinix', color: '#22D3EE', size: 18 },
    tecno: { word: 'TECNO', color: '#3B82F6', size: 17 },
    vivo: { word: 'vivo', color: '#6366F1', size: 23 },
    huawei: { word: 'HUAWEI', color: '#EF4444', size: 16 },
    honor: { word: 'HONOR', color: '#06B6D4', size: 17 },
    apple: { word: 'Apple', color: '#E2E8F0', size: 20 },
    motorola: { word: 'M', color: '#8B5CF6', size: 30 },
    nokia: { word: 'NOKIA', color: '#3B82F6', size: 18 },
  };
  const meta = BRAND_SVG_META[slug] ?? {
    word: slug.toUpperCase().slice(0, 6) || 'BV',
    color: '#2F6BFF',
    size: 18,
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120" fill="none">
  <defs>
    <radialGradient id="g" cx="50%" cy="35%" r="70%">
      <stop offset="0%" stop-color="${meta.color}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#0B1120" stop-opacity="0.95"/>
    </radialGradient>
  </defs>
  <rect width="120" height="120" rx="26" fill="url(#g)"/>
  <rect x="1" y="1" width="118" height="118" rx="25" stroke="${meta.color}" stroke-opacity="0.38" stroke-width="1.5"/>
  <path d="M16 34H36L44 26H76L84 34H104M16 86H34L42 94H78L86 86H104" stroke="${meta.color}" stroke-opacity="0.45" stroke-width="1.5"/>
  <circle cx="36" cy="34" r="2.5" fill="${meta.color}"/>
  <circle cx="84" cy="86" r="2.5" fill="${meta.color}"/>
  <text x="60" y="66" text-anchor="middle" fill="#F8FAFC" font-family="system-ui, -apple-system, sans-serif" font-size="${meta.size}" font-weight="800" letter-spacing="0.8">${meta.word}</text>
</svg>`;
}

export function renderModelSvg(brand: string, file: string): string {
  const brandSlug = String(brand || '').toLowerCase();
  const modelSlug = String(file || '').replace(/\.svg$/i, '').toUpperCase().slice(0, 22);
  const BRAND_COLORS: Record<string, string> = {
    samsung: '#2F6BFF',
    xiaomi: '#FF6900',
    oppo: '#10B981',
    realme: '#F59E0B',
    infinix: '#22D3EE',
    tecno: '#3B82F6',
    vivo: '#6366F1',
    huawei: '#EF4444',
    honor: '#06B6D4',
    apple: '#94A3B8',
    motorola: '#8B5CF6',
    nokia: '#2563EB',
  };
  const accent = BRAND_COLORS[brandSlug] ?? '#2F6BFF';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="220" viewBox="0 0 360 220" fill="none">
  <defs>
    <radialGradient id="mg" cx="50%" cy="35%" r="65%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.24"/>
      <stop offset="100%" stop-color="#0B1120" stop-opacity="1"/>
    </radialGradient>
  </defs>
  <rect width="360" height="220" rx="18" fill="url(#mg)"/>
  <rect x="34" y="24" width="102" height="172" rx="18" fill="#0F172A" stroke="${accent}" stroke-opacity="0.5" stroke-width="1.5"/>
  <rect x="42" y="34" width="86" height="152" rx="12" fill="#131F38"/>
  <circle cx="85" cy="44" r="2.5" fill="#22D3EE" fill-opacity="0.8"/>
  <rect x="52" y="56" width="34" height="34" rx="8" fill="#0B1120" stroke="#22D3EE" stroke-opacity="0.45"/>
  <circle cx="62" cy="66" r="5" fill="#1E293B" stroke="${accent}" stroke-width="1.2"/>
  <circle cx="76" cy="78" r="5" fill="#1E293B" stroke="#22D3EE" stroke-width="1.2"/>
  <rect x="156" y="32" width="170" height="132" rx="12" fill="#0F192E" stroke="#22D3EE" stroke-opacity="0.3"/>
  <rect x="172" y="48" width="54" height="54" rx="7" fill="#172544" stroke="${accent}" stroke-opacity="0.65"/>
  <rect x="183" y="59" width="32" height="32" rx="4" fill="#0B1120" stroke="#22D3EE" stroke-opacity="0.4"/>
  <rect x="242" y="48" width="66" height="24" rx="5" fill="#172544" stroke="#22D3EE" stroke-opacity="0.4"/>
  <rect x="242" y="80" width="44" height="22" rx="5" fill="#172544" stroke="${accent}" stroke-opacity="0.45"/>
  <path d="M226 60H242M226 90H242M199 102V132H296" stroke="#22D3EE" stroke-opacity="0.6" stroke-width="1.5"/>
  <circle cx="296" cy="132" r="3" fill="#22D3EE"/>
  <circle cx="199" cy="132" r="2.5" fill="${accent}"/>
  <text x="241" y="186" text-anchor="middle" fill="#94A3B8" font-family="monospace" font-size="11">${brandSlug.toUpperCase()} · ${modelSlug}</text>
</svg>`;
}
