import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { boards, brands, models } from './schema.ts';
import { ensureSeeded } from './seed.ts';

interface BrandMetaSeed {
  slug: string;
  name: string;
  nameAr: string;
  nameEn: string;
  tagline: string;
  accentColor: string;
  sortOrder: number;
  logoUrl: string;
}

interface ModelSeedInput {
  name: string;
  slug: string;
  series: string;
  year: number;
  chipset: string;
  boardsCount: number;
  accessLevel?: 'free' | 'pro' | 'vip';
  status?: 'available' | 'coming_soon' | 'updating';
}

const BRAND_META_SEEDS: BrandMetaSeed[] = [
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

const MODELS_BY_BRAND: Record<string, ModelSeedInput[]> = {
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

let boardviewsSeedPromise: Promise<void> | null = null;

export async function ensureBoardviewsSeeded(): Promise<void> {
  if (!boardviewsSeedPromise) {
    boardviewsSeedPromise = runBoardviewsSeed().catch((err) => {
      boardviewsSeedPromise = null;
      throw err;
    });
  }
  return boardviewsSeedPromise;
}

async function runBoardviewsSeed(): Promise<void> {
  await ensureSeeded();

  const existingBrands = await db.select().from(brands);
  const existingBrandBySlug = new Map(existingBrands.map((b) => [b.slug, b]));

  for (const seedBrand of BRAND_META_SEEDS) {
    const existing = existingBrandBySlug.get(seedBrand.slug);
    if (!existing) {
      const [inserted] = await db
        .insert(brands)
        .values({
          slug: seedBrand.slug,
          name: seedBrand.name,
          nameAr: seedBrand.nameAr,
          nameEn: seedBrand.nameEn,
          logoUrl: seedBrand.logoUrl,
          tagline: seedBrand.tagline,
          accentColor: seedBrand.accentColor,
          sortOrder: seedBrand.sortOrder,
        })
        .returning();
      existingBrandBySlug.set(seedBrand.slug, inserted);
    } else if (!existing.nameEn || !existing.logoUrl) {
      const [updated] = await db
        .update(brands)
        .set({
          nameEn: existing.nameEn || seedBrand.nameEn,
          logoUrl: existing.logoUrl || seedBrand.logoUrl,
        })
        .where(eq(brands.id, existing.id))
        .returning();
      existingBrandBySlug.set(seedBrand.slug, updated);
    }
  }

  const [{ value: modelsCount }] = await db.select({ value: count() }).from(models);
  if (Number(modelsCount) > 0) {
    return;
  }

  for (const [brandSlug, modelSeeds] of Object.entries(MODELS_BY_BRAND)) {
    const brandRecord = existingBrandBySlug.get(brandSlug);
    if (!brandRecord) continue;

    for (const modelSeed of modelSeeds) {
      const [insertedModel] = await db
        .insert(models)
        .values({
          brandId: brandRecord.id,
          name: modelSeed.name,
          slug: modelSeed.slug,
          series: modelSeed.series,
          year: modelSeed.year,
          imageUrl: `/api/boardviews/assets/model/${brandSlug}/${modelSeed.slug}.svg`,
          chipset: modelSeed.chipset,
          boardsCount: modelSeed.boardsCount,
        })
        .onConflictDoNothing({
          target: [models.brandId, models.slug],
        })
        .returning();

      if (!insertedModel) continue;

      const boardRows = [
        {
          modelId: insertedModel.id,
          boardVersion:
            brandSlug === 'apple'
              ? 'Logic Board Upper + Lower (Rev A)'
              : 'Main Board Rev 1.0',
          sideViews: JSON.stringify(['top', 'bottom']),
          status: modelSeed.status ?? 'available',
          accessLevel: modelSeed.accessLevel ?? 'free',
          dataUrl: `/api/boardviews/data/${brandSlug}/${modelSeed.slug}/main-rev1.json`,
        },
      ];

      if (modelSeed.boardsCount >= 2) {
        boardRows.push({
          modelId: insertedModel.id,
          boardVersion:
            brandSlug === 'apple'
              ? 'RF / Interposer Layer (Rev B)'
              : 'Sub / Charging Board Rev 1.0',
          sideViews: JSON.stringify(['top', 'bottom']),
          status: modelSeed.status ?? 'available',
          accessLevel: modelSeed.accessLevel === 'vip' ? 'vip' : 'free',
          dataUrl: `/api/boardviews/data/${brandSlug}/${modelSeed.slug}/sub-rev1.json`,
        });
      }

      await db.insert(boards).values(boardRows);
    }
  }
}
