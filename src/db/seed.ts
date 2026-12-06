import { count } from 'drizzle-orm';
import { db } from './index.ts';
import { brands, courses, lessons, serverServices } from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedIfEmpty().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeedIfEmpty(): Promise<void> {
  const [{ value: courseCount }] = await db.select({ value: count() }).from(courses);
  const [{ value: brandCount }] = await db.select({ value: count() }).from(brands);

  if (Number(courseCount) === 0) {
    const insertedCourses = await db
      .insert(courses)
      .values([
        {
          slug: 'software-online',
          title: 'سوفت وير الموبايل أونلاين',
          category: 'software_online',
          shortDesc:
            'إتقان تفليش الهواتف، تخطي الحمايات، وحل أعطال السوفت وير عن بُعد عبر الأدوات السحابية والـ ADB و Fastboot.',
          description:
            'كورس عملي متكامل يأخذك من الأساسيات حتى الاحتراف في التعامل مع أنظمة Android و iOS أونلاين. ستتعلم قراءة بيانات الهواتف، تحميل الفلاشات الرسمية، استخدام أدوات التفليش الحديثة، التعامل مع أوضاع Download و EDL و DFU، وتقديم خدمات الصيانة عن بُعد للعملاء في مصر والوطن العربي.',
          duration: '36 ساعة تدريبية',
          level: 'من المبتدئ للاحتراف',
          price: 2400,
          currency: 'ج.م',
          instructorName: 'م. طارق المنشاوي',
          instructorTitle: 'خبير أنظمة الموبايل والسوفت وير - القاهرة',
          imageUrl: '/src/assets/images/course_software_online_1796497859534.jpg',
          isFeatured: true,
          sortOrder: 1,
        },
        {
          slug: 'software-offline',
          title: 'سوفت وير الموبايل أوفلاين',
          category: 'software_offline',
          shortDesc:
            'تدريب عملي مباشر داخل المعمل على البوكسات والدونجلات، سحب الفلاشات، وإصلاح البوت الميت والذاكرة الداخلية.',
          description:
            'برنامج تدريبي مكثف بالحضور الفعلي في معامل Soft Empire (إمبراطورية السوفت) بمصر (كفر الشيخ - مدينة دسوق). يركز على العمل المباشر مع بوكسات الصيانة الاحترافية مثل Chimera و Z3X و UMT و Medusa Pro، وتوصيلات ISP Pinout و EMMC/UFS لإحياء الأجهزة الفاقدة للبوت واستعادة الشبكة وملفات السيريال الأصلية.',
          duration: '48 ساعة معملية',
          level: 'متوسط إلى متقدم',
          price: 4200,
          currency: 'ج.م',
          instructorName: 'م. كريم عبد الرحمن',
          instructorTitle: 'مهندس برمجيات الهواتف والبوكسات المتخصصة',
          imageUrl: '/src/assets/images/course_software_offline_1796497859289.jpg',
          isFeatured: true,
          sortOrder: 2,
        },
        {
          slug: 'mobile-hardware',
          title: 'هارد وير الموبايل',
          category: 'hardware',
          shortDesc:
            'تشخيص أعطال البوردة بالـ Schematic والملتميتر، فك وتركيب الآيسيهات تحت الميكروسكوب، واللحام الدقيق BGA.',
          description:
            'احترف صيانة الهارد وير من الصفر حتى مستوى الميكروسولدرينج المتقدم. ستدرس قراءة المخططات الهندسية، تتبع مسارات الشحن والباور والإضاءة والبيانات، قياس الممانعات على البوردة، استخدام الهوت إير والكاوية بدقة، وشبلنة وإعادة زرع المعالجات والذواكر على أحدث هواتف أبل وأندرويد.',
          duration: '64 ساعة عملية',
          level: 'شامل - من الصفر للاحتراف',
          price: 5500,
          currency: 'ج.م',
          instructorName: 'م. أحمد الشافعي',
          instructorTitle: 'محاضر صيانة البوردة واللحام المجهري',
          imageUrl: '/src/assets/images/course_hardware_repair_1796497859396.jpg',
          isFeatured: true,
          sortOrder: 3,
        },
        {
          slug: 'mobile-servers',
          title: 'سيرفرات الهواتف المحمولة',
          category: 'servers',
          shortDesc:
            'إدارة وتنفيذ طلبات السيرفرات العالمية لفك الشفرات، تخطي حسابات المصنع، وتفعيل اشتراكات الأدوات الرسمية.',
          description:
            'دليل شامل لاحتراف العمل التجاري والتقني مع سيرفرات الهواتف المحمولة في الشرق الأوسط. ستتعلم كيفية فحص حالة الأجهزة عبر IMEI، اختيار السيرفر الأنسب لـ Samsung و Xiaomi و Oppo و Apple، إدارة الأرصدة والتسعير لمركز الصيانة، وتجنب الأخطاء المكلفة عند تنفيذ الطلبات الرسمية.',
          duration: '24 ساعة تطبيقية',
          level: 'متخصص لأصحاب المراكز والفنيين',
          price: 3100,
          currency: 'ج.م',
          instructorName: 'م. حسام الدين فؤاد',
          instructorTitle: 'مطور حلول السيرفرات وخدمات فك التشفير',
          imageUrl: '/src/assets/images/course_mobile_servers_1796497858724.jpg',
          isFeatured: true,
          sortOrder: 4,
        },
      ])
      .returning();

    const courseBySlug = new Map(insertedCourses.map((c) => [c.slug, c.id]));

    const lessonRows = [
      // Course 1: software-online
      {
        courseId: courseBySlug.get('software-online')!,
        title: 'مقدمة في معمارية أنظمة Android و iOS وأوضاع الاتصال',
        description:
          'فهم طبقات النظام الأساسية، أقسام الذاكرة (Boot, System, Vendor, Userdata)، وكيفية إدخال كل جهاز في وضع التفليش المناسب.',
        durationMinutes: 28,
        sortOrder: 1,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
        isFreePreview: true,
        resourcesJson: JSON.stringify([
          { title: 'دليل أوضاع التفليش لجميع الماركات PDF', fileType: 'TXT', size: '42 KB' },
          { title: 'قائمة تعريفات USB المعتمدة 2026', fileType: 'TXT', size: '18 KB' },
        ]),
      },
      {
        courseId: courseBySlug.get('software-online')!,
        title: 'أوامر ADB و Fastboot الأساسية والمتقدمة',
        description:
          'تطبيق عملي على سحب معلومات الهاتف، فحص حالة البوتلودر، تفليش ملفات boot و recovery عبر سطر الأوامر.',
        durationMinutes: 35,
        sortOrder: 2,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
        isFreePreview: false,
        resourcesJson: JSON.stringify([
          { title: 'مرجع أوامر ADB & Fastboot المختصر', fileType: 'TXT', size: '24 KB' },
        ]),
      },
      {
        courseId: courseBySlug.get('software-online')!,
        title: 'التفليش الرسمي لهواتف Samsung عبر Odin وحل أخطاء DRK',
        description:
          'قراءة رمز الحماية Binary (U1/U2/U3)، اختيار الفلاشة المطابقة، وتفادي تلف منطقة EFS أثناء التحديث.',
        durationMinutes: 42,
        sortOrder: 3,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
        isFreePreview: false,
        resourcesJson: JSON.stringify([
          { title: 'جدول توافق الحمايات لسامسونج', fileType: 'TXT', size: '31 KB' },
        ]),
      },
      {
        courseId: courseBySlug.get('software-online')!,
        title: 'أعطال أبل iTunes & 3uTools وتحديثات iOS بدون فقد بيانات',
        description:
          'تشخيص رموز أخطاء iTunes الشهيرة (4013, 9, 14) والتفريق بين العطل البرمجي وعطل الذاكرة أو الباور.',
        durationMinutes: 38,
        sortOrder: 4,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
        isFreePreview: false,
        resourcesJson: JSON.stringify([
          { title: 'قاموس أكواد أخطاء الآيفون وحلولها', fileType: 'TXT', size: '29 KB' },
        ]),
      },
      {
        courseId: courseBySlug.get('software-online')!,
        title: 'تأمين خدمات السوفت وير عن بُعد عبر USB Redirector',
        description:
          'إعداد بيئة عمل احترافية لتقديم خدمات السوفت وير أونلاين للعملاء ومتاجر الصيانة بأمان وسرعة.',
        durationMinutes: 32,
        sortOrder: 5,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4',
        isFreePreview: false,
        resourcesJson: JSON.stringify([
          { title: 'قائمة فحص قبل تقديم خدمة أونلاين', fileType: 'TXT', size: '16 KB' },
        ]),
      },

      // Course 2: software-offline
      {
        courseId: courseBySlug.get('software-offline')!,
        title: 'تجهيز معمل البوكسات والدونجلات وإدارة التعريفات',
        description:
          'نظرة شاملة على أهم البوكسات في السوق المصري والخليجي وكيفية تثبيت تعريفات Qualcomm EDL و MTK Preloader دون تعارض.',
        durationMinutes: 30,
        sortOrder: 1,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
        isFreePreview: true,
        resourcesJson: JSON.stringify([
          { title: 'خريطة اختيار البوكسات لمركز الصيانة', fileType: 'TXT', size: '28 KB' },
        ]),
      },
      {
        courseId: courseBySlug.get('software-offline')!,
        title: 'سحب النسخ الاحتياطية Dump وفهم ملفات الشبكة NVDATA / EFS',
        description:
          'حماية ملفات التشفير والشبكة قبل أي عملية فورمات أو تفليش، واستعادة السيريال الأصلي وفق المعايير النظامية.',
        durationMinutes: 46,
        sortOrder: 2,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
        isFreePreview: false,
        resourcesJson: JSON.stringify([
          { title: 'دليل أقسام الشبكة في معالجات MTK و Qualcomm', fileType: 'TXT', size: '35 KB' },
        ]),
      },
      {
        courseId: courseBySlug.get('software-offline')!,
        title: 'إحياء الهواتف الفاقدة للبوت عبر نقاط Test Point و BROM',
        description:
          'تحديد نقاط الاختبار على البوردة، تجاوز حماية SLA/DAA في معالجات ميدياتيك، وإعادة إقلاع الجهاز.',
        durationMinutes: 50,
        sortOrder: 3,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
        isFreePreview: false,
        resourcesJson: JSON.stringify([
          { title: 'إرشادات الأمان عند توصيل Test Point', fileType: 'TXT', size: '19 KB' },
        ]),
      },
      {
        courseId: courseBySlug.get('software-offline')!,
        title: 'برمجة الذواكر الداخلية EMMC و UFS عبر وصلات ISP Pinout',
        description:
          'قراءة صحة الذاكرة، فحص العمر الافتراضي، وتنفيذ عمليات Re-partition واستبدال الذاكرة بالكامل.',
        durationMinutes: 55,
        sortOrder: 4,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
        isFreePreview: false,
        resourcesJson: JSON.stringify([
          { title: 'خطوات فحص وتهيئة ذاكرة UFS', fileType: 'TXT', size: '40 KB' },
        ]),
      },

      // Course 3: mobile-hardware
      {
        courseId: courseBySlug.get('mobile-hardware')!,
        title: 'القياسات الإلكترونية الأساسية: الفولت، الأمبير، والممانعة',
        description:
          'استخدام الأفوميتر الرقمي والباور سبلاي لقراءة سحبة الجهاز وتحديد الشورت الصريح والفرعي بدقة.',
        durationMinutes: 40,
        sortOrder: 1,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
        isFreePreview: true,
        resourcesJson: JSON.stringify([
          { title: 'جدول قراءات الباور سبلاي لتشخيص الأعطال', fileType: 'TXT', size: '33 KB' },
        ]),
      },
      {
        courseId: courseBySlug.get('mobile-hardware')!,
        title: 'احتراف قراءة المخططات الهندسية Schematics & Bitmap',
        description:
          'تتبع خطوط I2C و SPI ومسارات التغذية الرئيسية على برامج Borneo و ZXW لتحديد المكون التالف في دقائق.',
        durationMinutes: 48,
        sortOrder: 2,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
        isFreePreview: false,
        resourcesJson: JSON.stringify([
          { title: 'مصطلحات المخططات الهندسية الشائعة', fileType: 'TXT', size: '27 KB' },
        ]),
      },
      {
        courseId: courseBySlug.get('mobile-hardware')!,
        title: 'دوائر الشحن السريع والباور PMIC وأعطال الإقلاع',
        description:
          'فحص آيسيهات الشحن وخطوط VBUS و VBAT و VPH_PWR، واكتشاف أسباب توقف الهاتف عن الإقلاع أو الشحن الوهمي.',
        durationMinutes: 52,
        sortOrder: 3,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
        isFreePreview: false,
        resourcesJson: JSON.stringify([
          { title: 'خوارزمية تتبع عطل الباور خطوة بخطوة', fileType: 'TXT', size: '36 KB' },
        ]),
      },
      {
        courseId: courseBySlug.get('mobile-hardware')!,
        title: 'اللحام المجهري: رفع وشبلنة الآيسيهات ومعالجة البوردة ذات الطبقتين',
        description:
          'ضبط درجات حرارة الهوت إير، استخدام الفلكس النظيف، تنظيف مادة الحماية السوداء، وإعادة بناء الأرجل المفقودة.',
        durationMinutes: 60,
        sortOrder: 4,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4',
        isFreePreview: false,
        resourcesJson: JSON.stringify([
          { title: 'معايير درجات الحرارة الآمنة للحام BGA', fileType: 'TXT', size: '22 KB' },
        ]),
      },

      // Course 4: mobile-servers
      {
        courseId: courseBySlug.get('mobile-servers')!,
        title: 'آلية عمل سيرفرات الهواتف وأنواع الطلبات IMEI vs Server',
        description:
          'الفرق بين خدمات السيرفر الفورية وطلبات الـ IMEI، ومفاهيم الـ Credits والتفعيل اللحظي.',
        durationMinutes: 26,
        sortOrder: 1,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
        isFreePreview: true,
        resourcesJson: JSON.stringify([
          { title: 'دليل أنواع خدمات السيرفرات للمبتدئين', fileType: 'TXT', size: '21 KB' },
        ]),
      },
      {
        courseId: courseBySlug.get('mobile-servers')!,
        title: 'سيرفرات Samsung و Xiaomi (FRP, Mi Account, Auth Flash)',
        description:
          'تنفيذ طلبات تخطي حماية جوجل وشاومي الرسمية وقراءة تقارير حالة الجهاز Clean / Lost قبل الدفع.',
        durationMinutes: 36,
        sortOrder: 2,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
        isFreePreview: false,
        resourcesJson: JSON.stringify([
          { title: 'قائمة فحص قبل إرسال طلب Mi Account', fileType: 'TXT', size: '18 KB' },
        ]),
      },
      {
        courseId: courseBySlug.get('mobile-servers')!,
        title: 'سيرفرات Oppo و Realme و Infinix وحلول MDM و Auth',
        description:
          'الحصول على تصاريح التفليش المعتمدة ومعالجة أجهزة القفل الإداري والتقسيط بالطرق الرسمية.',
        durationMinutes: 34,
        sortOrder: 3,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
        isFreePreview: false,
        resourcesJson: JSON.stringify([
          { title: 'متطلبات توكن التفليش لـ Oppo و Realme', fileType: 'TXT', size: '25 KB' },
        ]),
      },
      {
        courseId: courseBySlug.get('mobile-servers')!,
        title: 'خدمات Apple FMI و Carrier Unlock وتسعير الخدمات لمركزك',
        description:
          'فهم تقارير GSX وتحديد الشبكة الأصلية للآيفون وحساب هامش الربح وإدارة الضمان للعملاء.',
        durationMinutes: 40,
        sortOrder: 4,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
        isFreePreview: false,
        resourcesJson: JSON.stringify([
          { title: 'نموذج تسعير خدمات السيرفر لمركز الصيانة', fileType: 'TXT', size: '20 KB' },
        ]),
      },
    ];

    await db.insert(lessons).values(lessonRows);
  }

  if (Number(brandCount) === 0) {
    const brandSeeds = [
      { slug: 'samsung', name: 'Samsung', nameAr: 'سامسونج', tagline: 'خدمات FRP الرسمية وفك شفرات الشبكة وسيرفرات Knox', accentColor: '#2F6BFF', sortOrder: 1 },
      { slug: 'xiaomi', name: 'Xiaomi', nameAr: 'شاومي', tagline: 'سيرفرات Mi Account وإزالة القفل وتصاريح التفليش EDL', accentColor: '#FF6900', sortOrder: 2 },
      { slug: 'oppo', name: 'Oppo', nameAr: 'أوبو', tagline: 'توكن التفليش الرسمي Auth وفتح حسابات HeyTap والحماية', accentColor: '#10B981', sortOrder: 3 },
      { slug: 'realme', name: 'Realme', nameAr: 'ريلمي', tagline: 'خدمات السوفت وير السحابية وفك قفل المنطقة والحمايات', accentColor: '#F59E0B', sortOrder: 4 },
      { slug: 'infinix', name: 'Infinix', nameAr: 'إنفنكس', tagline: 'تصاريح معالجات Unisoc و MTK وحلول التخطي الرسمية', accentColor: '#22D3EE', sortOrder: 5 },
      { slug: 'tecno', name: 'Tecno', nameAr: 'تكنو', tagline: 'سيرفرات التفليش وإزالة قفل المصنع وإصلاح النظام', accentColor: '#3B82F6', sortOrder: 6 },
      { slug: 'vivo', name: 'Vivo', nameAr: 'فيفو', tagline: 'تفليش أجهزة كوالكوم وميدياتيك الحديثة وتخطي الحسابات', accentColor: '#6366F1', sortOrder: 7 },
      { slug: 'huawei', name: 'Huawei', nameAr: 'هواوي', tagline: 'أكواد Huawei ID الرسمية وخدمات استعادة البوتلودر', accentColor: '#EF4444', sortOrder: 8 },
      { slug: 'honor', name: 'Honor', nameAr: 'هونر', tagline: 'خدمات Honor ID وتخطي الحماية السحابية لأحدث الموديلات', accentColor: '#06B6D4', sortOrder: 9 },
      { slug: 'apple', name: 'Apple', nameAr: 'أبل', tagline: 'فحص GSX وفتح الشبكات الرسمية وخدمات FMI المعترف بها', accentColor: '#94A3B8', sortOrder: 10 },
      { slug: 'nokia', name: 'Nokia', nameAr: 'نوكيا', tagline: 'تصاريح HMD الرسمية لتفليش الأجهزة الحديثة وإزالة FRP', accentColor: '#2563EB', sortOrder: 11 },
      { slug: 'motorola', name: 'Motorola', nameAr: 'موتورولا', tagline: 'أكواد فك تشفير الشبكات العالمية وخدمات FRP السريعة', accentColor: '#8B5CF6', sortOrder: 12 },
    ];

    const insertedBrands = await db.insert(brands).values(brandSeeds).returning();
    const brandMap = new Map(insertedBrands.map((b) => [b.slug, b.id]));

    const services = [
      // Samsung
      {
        brandId: brandMap.get('samsung')!,
        name: 'Samsung FRP Official Server (All Binary)',
        description: 'إزالة حساب جوجل لأجهزة سامسونج عبر السيرفر الرسمي بكابل USB دون فك الجهاز لجميع الحمايات الحديثة.',
        serviceType: 'FRP',
        priceLabel: '350 ج.م',
        deliveryTime: 'فوري · 5 - 15 دقيقة',
        isPopular: true,
      },
      {
        brandId: brandMap.get('samsung')!,
        name: 'Samsung Network Carrier Unlock Code',
        description: 'فك شفرة الشبكة لأجهزة سامسونج المستوردة من أمريكا وأوروبا والخليج بشكل دائم عبر الرقم التسلسلي IMEI.',
        serviceType: 'IMEI',
        priceLabel: '750 ج.م',
        deliveryTime: '2 - 12 ساعة',
        isPopular: false,
      },
      {
        brandId: brandMap.get('samsung')!,
        name: 'Samsung KG / MDM Check & Status Report',
        description: 'فحص شامل لحالة الحماية والضمان والمنطقة قبل البدء في أي عملية صيانة أو شراء جهاز مستعمل.',
        serviceType: 'IMEI',
        priceLabel: '65 ج.م',
        deliveryTime: 'فوري · 1 - 3 دقائق',
        isPopular: false,
      },

      // Xiaomi
      {
        brandId: brandMap.get('xiaomi')!,
        name: 'Xiaomi Mi Account Clean Removal (Egypt & Global)',
        description: 'إزالة نهائية لحساب شاومي للأجهزة النظيفة (Clean) عبر السيرفر الرسمي لجميع الدول العربية.',
        serviceType: 'IMEI',
        priceLabel: '620 ج.م',
        deliveryTime: '30 دقيقة - 4 ساعات',
        isPopular: true,
      },
      {
        brandId: brandMap.get('xiaomi')!,
        name: 'Xiaomi EDL Auth Flash Token',
        description: 'تصريح تفليش لحظي لأجهزة شاومي وردمي وبوكو الفاقدة للنظام في وضع Qualcomm 9008.',
        serviceType: 'Auth',
        priceLabel: '280 ج.م',
        deliveryTime: 'فوري · أونلاين',
        isPopular: true,
      },
      {
        brandId: brandMap.get('xiaomi')!,
        name: 'Xiaomi FRP Bypass Instant Server',
        description: 'تخطي حماية حساب جوجل على واجهة HyperOS و MIUI 14 بأمان تام.',
        serviceType: 'FRP',
        priceLabel: '220 ج.م',
        deliveryTime: '10 - 20 دقيقة',
        isPopular: false,
      },

      // Oppo
      {
        brandId: brandMap.get('oppo')!,
        name: 'Oppo Official Auth Flash License',
        description: 'تفعيل التفليش الرسمي لأجهزة Oppo الحديثة لإصلاح التهنيج على الشعار وأعطال الذاكرة.',
        serviceType: 'Auth',
        priceLabel: '320 ج.م',
        deliveryTime: 'فوري · 5 دقائق',
        isPopular: true,
      },
      {
        brandId: brandMap.get('oppo')!,
        name: 'Oppo FRP & Screen Lock Reset Server',
        description: 'إزالة رمز القفل وحساب جوجل لأحدث هواتف Oppo بمعالجات Dimensity و Snapdragon.',
        serviceType: 'FRP',
        priceLabel: '290 ج.م',
        deliveryTime: '15 - 30 دقيقة',
        isPopular: false,
      },

      // Realme
      {
        brandId: brandMap.get('realme')!,
        name: 'Realme Auth Token & Region Unlock',
        description: 'تصريح تفليش رسمي وفتح قفل المنطقة للهواتف المقفولة إقليمياً دون التأثير على التحديثات الهوائية.',
        serviceType: 'Auth',
        priceLabel: '310 ج.م',
        deliveryTime: '10 دقائق',
        isPopular: true,
      },
      {
        brandId: brandMap.get('realme')!,
        name: 'Realme FRP Official Remove',
        description: 'حذف حساب جوجل لأجهزة Realme C & GT & Number Series عبر السيرفر.',
        serviceType: 'FRP',
        priceLabel: '240 ج.م',
        deliveryTime: '10 - 20 دقيقة',
        isPopular: false,
      },

      // Infinix
      {
        brandId: brandMap.get('infinix')!,
        name: 'Infinix Anti-Crack & Auth Flash Service',
        description: 'تفليش وإحياء أجهزة إنفنكس بمعالجات MTK و Unisoc المحمية وإزالة الحساب.',
        serviceType: 'Auth',
        priceLabel: '190 ج.م',
        deliveryTime: 'فوري · 10 دقائق',
        isPopular: true,
      },
      {
        brandId: brandMap.get('infinix')!,
        name: 'Infinix FRP & MDM Server Tool Access',
        description: 'تفعيل اشتراك أداة الصيانة السحابية الشهرية الخاصة بمجموعة Transsion.',
        serviceType: 'Subscription',
        priceLabel: '480 ج.م / شهر',
        deliveryTime: 'تفعيل فوري',
        isPopular: false,
      },

      // Tecno
      {
        brandId: brandMap.get('tecno')!,
        name: 'Tecno Official Flash Auth & FRP',
        description: 'خدمة متكاملة لتخطي FRP وتمرير الفلاشات الرسمية لأجهزة Tecno Camon و Spark و Pova.',
        serviceType: 'FRP',
        priceLabel: '190 ج.م',
        deliveryTime: '10 دقائق',
        isPopular: true,
      },
      {
        brandId: brandMap.get('tecno')!,
        name: 'Tecno Transsion Server Credits (10 Credits)',
        description: 'شحن رصيد كريدت لتنفيذ طلبات الصيانة المتعددة داخل مراكز الصيانة المعتمدة.',
        serviceType: 'Subscription',
        priceLabel: '950 ج.م',
        deliveryTime: 'فوري',
        isPopular: false,
      },

      // Vivo
      {
        brandId: brandMap.get('vivo')!,
        name: 'Vivo Official Auth & Demo Remove',
        description: 'إزالة وضع العرض التجريبي Demo وتصريح التفليش الكامل لهواتف Vivo V & Y & X.',
        serviceType: 'Auth',
        priceLabel: '340 ج.م',
        deliveryTime: '15 - 30 دقيقة',
        isPopular: true,
      },
      {
        brandId: brandMap.get('vivo')!,
        name: 'Vivo FRP Server Unlock (Android 14/15)',
        description: 'تخطي حماية حساب جوجل لإصدارات أندرويد الحديثة عبر السيرفر.',
        serviceType: 'FRP',
        priceLabel: '280 ج.م',
        deliveryTime: '20 دقيقة',
        isPopular: false,
      },

      // Huawei
      {
        brandId: brandMap.get('huawei')!,
        name: 'Huawei ID Official Key by SN/IMEI',
        description: 'استخراج مفتاح إزالة Huawei ID الرسمي دون فتح الجهاز لجميع الموديلات الحديثة.',
        serviceType: 'IMEI',
        priceLabel: '580 ج.م',
        deliveryTime: '1 - 6 ساعات',
        isPopular: true,
      },
      {
        brandId: brandMap.get('huawei')!,
        name: 'Huawei FRP Key Instant Service',
        description: 'مفتاح فك حماية جوجل عبر وضع Fastboot بسرعة وموثوقية عالية.',
        serviceType: 'FRP',
        priceLabel: '260 ج.م',
        deliveryTime: '10 - 30 دقيقة',
        isPopular: false,
      },

      // Honor
      {
        brandId: brandMap.get('honor')!,
        name: 'Honor FRP & Honor ID Official Key',
        description: 'مفاتيح فك الحماية الرسمية لسلسلة Honor Magic و X و Play بالرقم التسلسلي.',
        serviceType: 'FRP',
        priceLabel: '390 ج.م',
        deliveryTime: '30 دقيقة - ساعتين',
        isPopular: true,
      },
      {
        brandId: brandMap.get('honor')!,
        name: 'Honor Global Firmware Auth Service',
        description: 'تحويل النظام ودعم اللغات لأجهزة هونر الموجهة لأسواق أخرى.',
        serviceType: 'Auth',
        priceLabel: '450 ج.م',
        deliveryTime: '1 - 3 ساعات',
        isPopular: false,
      },

      // Apple
      {
        brandId: brandMap.get('apple')!,
        name: 'Apple GSX Full Carrier & Sold-By Check',
        description: 'تقرير مفصل لحالة الجهاز والشبكة المقيدة والضمان وحالة Find My iPhone.',
        serviceType: 'IMEI',
        priceLabel: '120 ج.م',
        deliveryTime: 'فوري · دقيقتان',
        isPopular: true,
      },
      {
        brandId: brandMap.get('apple')!,
        name: 'Apple FMI Off Clean (Supported Regions)',
        description: 'إزالة حساب iCloud للأجهزة النظيفة المدعومة وفق القواعد الرسمية.',
        serviceType: 'iCloud',
        priceLabel: '2800 ج.م',
        deliveryTime: '24 - 72 ساعة',
        isPopular: true,
      },
      {
        brandId: brandMap.get('apple')!,
        name: 'iPhone Carrier Sim-Unlock (US / UK / Gulf)',
        description: 'فك شفرة الشبكة الرسمي لأجهزة الآيفون المقفولة على شبكات AT&T و T-Mobile وغيرها.',
        serviceType: 'IMEI',
        priceLabel: '1650 ج.م',
        deliveryTime: '1 - 5 أيام عمل',
        isPopular: false,
      },

      // Nokia
      {
        brandId: brandMap.get('nokia')!,
        name: 'Nokia HMD Official Flash & FRP Auth',
        description: 'تصريح التفليش وتخطي حماية جوجل لأجهزة نوكيا الحديثة عبر سيرفر HMD.',
        serviceType: 'Auth',
        priceLabel: '270 ج.م',
        deliveryTime: '15 دقيقة',
        isPopular: true,
      },

      // Motorola
      {
        brandId: brandMap.get('motorola')!,
        name: 'Motorola Network Unlock Code by IMEI',
        description: 'كود فتح الشبكة الدائم لهواتف موتورولا Moto G و Edge و Razr.',
        serviceType: 'IMEI',
        priceLabel: '490 ج.م',
        deliveryTime: '1 - 12 ساعة',
        isPopular: true,
      },
      {
        brandId: brandMap.get('motorola')!,
        name: 'Motorola FRP Server Removal',
        description: 'تخطي حساب جوجل لأجهزة موتورولا عبر البروتوكول السحابي المعتمد.',
        serviceType: 'FRP',
        priceLabel: '250 ج.م',
        deliveryTime: '15 - 30 دقيقة',
        isPopular: false,
      },
    ];

    await db.insert(serverServices).values(services);
  }
}
