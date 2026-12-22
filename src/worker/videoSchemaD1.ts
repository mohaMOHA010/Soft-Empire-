import type { D1Database } from './authD1';

export type VideoLibraryTable = 'site_videos' | 'isp_videos';

interface PermissionSeed {
  key: string;
  group_ar: string;
  label_ar: string;
  description_ar: string;
  sort_order: number;
}

export const ALL_PERMISSIONS_SEED: PermissionSeed[] = [
  {
    key: 'orders.view',
    group_ar: 'الطلبات',
    label_ar: 'عرض الطلبات',
    description_ar: 'الاطلاع على طلبات الخدمات والزوار وتفاصيلها',
    sort_order: 10,
  },
  {
    key: 'orders.edit',
    group_ar: 'الطلبات',
    label_ar: 'تعديل حالة الطلبات',
    description_ar: 'تأكيد الدفع، تغيير حالة الطلب، أو رفضه مع السبب',
    sort_order: 20,
  },
  {
    key: 'services.manage',
    group_ar: 'المتجر والسيرفرات',
    label_ar: 'إدارة الخدمات والأسعار',
    description_ar: 'إضافة وتعديل أقسام وخدمات المتجر والسيرفرات',
    sort_order: 30,
  },
  {
    key: 'services.delete',
    group_ar: 'المتجر والسيرفرات',
    label_ar: 'حذف أقسام وخدمات المتجر',
    description_ar: 'حذف أقسام وخدمات المتجر نهائياً',
    sort_order: 31,
  },
  {
    key: 'servers.manage',
    group_ar: 'المتجر والسيرفرات',
    label_ar: 'إدارة سيرفرات الكتالوج',
    description_ar: 'إضافة وتعديل خدمات سيرفرات الماركات في الكتالوج',
    sort_order: 35,
  },
  {
    key: 'servers.delete',
    group_ar: 'المتجر والسيرفرات',
    label_ar: 'حذف سيرفرات الكتالوج',
    description_ar: 'حذف خدمات سيرفرات الكتالوج نهائياً',
    sort_order: 36,
  },
  {
    key: 'courses.manage',
    group_ar: 'المحتوى والأكاديمية',
    label_ar: 'إدارة الكورسات والدروس',
    description_ar: 'إضافة وتعديل الكورسات والدروس التعليمية',
    sort_order: 40,
  },
  {
    key: 'courses.delete',
    group_ar: 'المحتوى والأكاديمية',
    label_ar: 'حذف الكورسات',
    description_ar: 'حذف الكورسات نهائياً من الأكاديمية',
    sort_order: 41,
  },
  {
    key: 'lessons.delete',
    group_ar: 'المحتوى والأكاديمية',
    label_ar: 'حذف الدروس',
    description_ar: 'حذف الدروس التعليمية نهائياً',
    sort_order: 42,
  },
  {
    key: 'videos.manage',
    group_ar: 'المحتوى والأكاديمية',
    label_ar: 'إدارة فيديوهات الثغرات',
    description_ar: 'إضافة وتعديل فيديوهات مكتبة الثغرات وحالة نشرها',
    sort_order: 45,
  },
  {
    key: 'vulnerabilities.delete',
    group_ar: 'المحتوى والأكاديمية',
    label_ar: 'حذف فيديوهات الثغرات',
    description_ar: 'حذف فيديوهات مكتبة الثغرات نهائياً',
    sort_order: 46,
  },
  {
    key: 'boardviews.manage',
    group_ar: 'المخططات',
    label_ar: 'إدارة المخططات (Boardviews)',
    description_ar: 'إدارة الماركات والموديلات ولوحات البورد فيو',
    sort_order: 50,
  },
  {
    key: 'brands.delete',
    group_ar: 'المتجر والسيرفرات',
    label_ar: 'حذف الماركات',
    description_ar: 'حذف الماركات في الكتالوج والمخططات نهائياً',
    sort_order: 51,
  },
  {
    key: 'boardviews.delete',
    group_ar: 'المخططات',
    label_ar: 'حذف الموديلات والمخططات (Boardviews)',
    description_ar: 'حذف موديلات ولوحات المخططات نهائياً',
    sort_order: 52,
  },
  {
    key: 'maintenance.manage',
    group_ar: 'المحتوى والأكاديمية',
    label_ar: 'إدارة أعطال الصيانة',
    description_ar: 'إضافة وتعديل شروحات وفيديوهات أعطال الصيانة ونشرها',
    sort_order: 55,
  },
  {
    key: 'maintenance.delete',
    group_ar: 'المحتوى والأكاديمية',
    label_ar: 'حذف أعطال الصيانة',
    description_ar: 'حذف أعطال الصيانة نهائياً',
    sort_order: 56,
  },
  {
    key: 'site_videos.manage',
    group_ar: 'المحتوى والأكاديمية',
    label_ar: 'إدارة فيديوهات الموقع',
    description_ar: 'إضافة وتعديل ونشر شروحات وفيديوهات الموقع الخاصة',
    sort_order: 57,
  },
  {
    key: 'isp_videos.manage',
    group_ar: 'المحتوى والأكاديمية',
    label_ar: 'إدارة قسم isp',
    description_ar: 'إضافة وتعديل ونشر فيديوهات وشروحات قسم isp',
    sort_order: 58,
  },
  {
    key: 'site_videos.delete',
    group_ar: 'المحتوى والأكاديمية',
    label_ar: 'حذف فيديوهات الموقع',
    description_ar: 'حذف فيديوهات الموقع الخاصة نهائياً',
    sort_order: 59,
  },
  {
    key: 'isp_videos.delete',
    group_ar: 'المحتوى والأكاديمية',
    label_ar: 'حذف فيديوهات isp',
    description_ar: 'حذف فيديوهات قسم isp نهائياً',
    sort_order: 59,
  },
  {
    key: 'submissions.manage',
    group_ar: 'المحتوى والأكاديمية',
    label_ar: 'مراجعة تقديمات المستخدمين',
    description_ar: 'اعتماد أو رفض روابط الفيديوهات المقترحة من المستخدمين',
    sort_order: 62,
  },
  {
    key: 'comments.manage',
    group_ar: 'المحتوى والأكاديمية',
    label_ar: 'إدارة التعليقات',
    description_ar: 'عرض وإخفاء وحذف تعليقات المستخدمين على الفيديوهات',
    sort_order: 63,
  },
  {
    key: 'problems.manage',
    group_ar: 'المحتوى والأكاديمية',
    label_ar: 'إدارة قسم مشاكل وحلول',
    description_ar: 'تثبيت وقفل وحذف مواضيع وردود قسم مشاكل وحلول',
    sort_order: 64,
  },
  {
    key: 'support.manage',
    group_ar: 'الأجهزة المدعومة',
    label_ar: 'إدارة الأجهزة المدعومة',
    description_ar: 'إضافة وتعديل أجهزة مكتشف التوافق والعمليات المدعومة لكل جهاز',
    sort_order: 66,
  },
  {
    key: 'support.delete',
    group_ar: 'الأجهزة المدعومة',
    label_ar: 'حذف الأجهزة المدعومة',
    description_ar: 'حذف جهاز من مكتشف التوافق نهائيًا',
    sort_order: 67,
  },
  {
    key: 'messages.view',
    group_ar: 'التواصل',
    label_ar: 'عرض رسائل التواصل',
    description_ar: 'الاطلاع على رسائل العملاء المرسلة من صفحة تواصل معنا',
    sort_order: 60,
  },
  {
    key: 'users.view',
    group_ar: 'المستخدمون والصلاحيات',
    label_ar: 'عرض المستخدمين',
    description_ar: 'الاطلاع على قائمة الحسابات وأدوارهم وآخر دخول',
    sort_order: 70,
  },
  {
    key: 'users.invite',
    group_ar: 'المستخدمون والصلاحيات',
    label_ar: 'دعوة موظفين',
    description_ar: 'إنشاء روابط دعوة لموظفين جدد',
    sort_order: 80,
  },
  {
    key: 'users.manage',
    group_ar: 'المستخدمون والصلاحيات',
    label_ar: 'تعطيل وتفعيل الحسابات',
    description_ar: 'تعطيل أو إعادة تفعيل حسابات الموظفين والمستخدمين',
    sort_order: 90,
  },
  {
    key: 'users.export',
    group_ar: 'المستخدمون والصلاحيات',
    label_ar: 'تصدير بيانات المستخدمين',
    description_ar: 'تصدير قائمة المستخدمين أو بيانات التواصل بصيغة CSV',
    sort_order: 95,
  },
  {
    key: 'permissions.manage',
    group_ar: 'المستخدمون والصلاحيات',
    label_ar: 'إدارة صلاحيات الموظفين',
    description_ar: 'منح وسحب الصلاحيات الفردية لكل موظف',
    sort_order: 100,
  },
  {
    key: 'audit.view',
    group_ar: 'الأمان والمراقبة',
    label_ar: 'عرض سجل التدقيق',
    description_ar: 'الاطلاع على آخر 200 حدث في سجل التدقيق الأمني',
    sort_order: 110,
  },
];

const SCHEMA_READY: Record<VideoLibraryTable, WeakSet<D1Database>> = {
  site_videos: new WeakSet<D1Database>(),
  isp_videos: new WeakSet<D1Database>(),
};

const SCHEMA_INFLIGHT: Record<VideoLibraryTable, WeakMap<D1Database, Promise<void>>> = {
  site_videos: new WeakMap<D1Database, Promise<void>>(),
  isp_videos: new WeakMap<D1Database, Promise<void>>(),
};

const PERMS_READY = new WeakSet<D1Database>();
const PERMS_INFLIGHT = new WeakMap<D1Database, Promise<void>>();

const COLUMN_DEFS: Array<{ name: string; sql: string }> = [
  { name: 'title', sql: "title TEXT NOT NULL DEFAULT ''" },
  { name: 'slug', sql: "slug TEXT NOT NULL DEFAULT ''" },
  { name: 'summary', sql: "summary TEXT NOT NULL DEFAULT ''" },
  { name: 'description', sql: "description TEXT NOT NULL DEFAULT ''" },
  { name: 'video_url', sql: "video_url TEXT NOT NULL DEFAULT ''" },
  { name: 'youtube_url', sql: "youtube_url TEXT NOT NULL DEFAULT ''" },
  { name: 'youtube_id', sql: "youtube_id TEXT NOT NULL DEFAULT ''" },
  { name: 'source', sql: "source TEXT NOT NULL DEFAULT 'youtube'" },
  { name: 'source_id', sql: "source_id TEXT NOT NULL DEFAULT ''" },
  { name: 'source_url', sql: "source_url TEXT NOT NULL DEFAULT ''" },
  { name: 'thumbnail_url', sql: "thumbnail_url TEXT NOT NULL DEFAULT ''" },
  { name: 'is_short', sql: 'is_short INTEGER NOT NULL DEFAULT 0' },
  { name: 'status', sql: "status TEXT NOT NULL DEFAULT 'published'" },
  { name: 'created_by', sql: 'created_by TEXT' },
  { name: 'created_at', sql: "created_at TEXT NOT NULL DEFAULT ''" },
  { name: 'updated_at', sql: "updated_at TEXT NOT NULL DEFAULT ''" },
];

export function resetVideoTableSchemaCache(
  db: D1Database,
  tableName: VideoLibraryTable
): void {
  SCHEMA_READY[tableName].delete(db);
  SCHEMA_INFLIGHT[tableName].delete(db);
}

export async function ensureVideoPermissionsCatalog(db: D1Database): Promise<void> {
  if (PERMS_READY.has(db)) return;
  const inflight = PERMS_INFLIGHT.get(db);
  if (inflight) {
    await inflight;
    return;
  }

  const task = (async () => {
    try {
      const existingRows = await db
        .prepare(
          "SELECT key FROM permissions WHERE key IN ('site_videos.manage', 'isp_videos.manage')"
        )
        .all<{ key: string }>()
        .catch(() => ({ results: [] as Array<{ key: string }> }));
      const existingNewKeys = new Set(
        (existingRows.results || []).map((r) => String(r.key || ''))
      );

      for (const perm of ALL_PERMISSIONS_SEED) {
        await db
          .prepare(
            'INSERT OR IGNORE INTO permissions (key, group_ar, label_ar, description_ar, sort_order) VALUES (?, ?, ?, ?, ?)'
          )
          .bind(
            perm.key,
            perm.group_ar,
            perm.label_ar,
            perm.description_ar,
            perm.sort_order
          )
          .run()
          .catch(() => undefined);
      }

      // One-time backfill for active staff accounts when these two new permissions
      // are newly added to an existing database.
      for (const newKey of ['site_videos.manage', 'isp_videos.manage']) {
        if (!existingNewKeys.has(newKey)) {
          await db
            .prepare(
              `INSERT OR IGNORE INTO user_permissions (user_id, permission_key)
               SELECT id, ? FROM users WHERE role = 'staff' AND status = 'active'`
            )
            .bind(newKey)
            .run()
            .catch(() => undefined);
        }
      }

      PERMS_READY.add(db);
    } finally {
      PERMS_INFLIGHT.delete(db);
    }
  })();

  PERMS_INFLIGHT.set(db, task);
  await task;
}

export async function ensureVideoTableSchema(
  db: D1Database,
  tableName: VideoLibraryTable
): Promise<void> {
  if (SCHEMA_READY[tableName].has(db)) return;
  const inflight = SCHEMA_INFLIGHT[tableName].get(db);
  if (inflight) {
    await inflight;
    return;
  }

  const task = (async () => {
    try {
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS ${tableName} (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL DEFAULT '',
            slug TEXT NOT NULL DEFAULT '',
            summary TEXT NOT NULL DEFAULT '',
            description TEXT NOT NULL DEFAULT '',
            video_url TEXT NOT NULL DEFAULT '',
            youtube_url TEXT NOT NULL DEFAULT '',
            youtube_id TEXT NOT NULL DEFAULT '',
            source TEXT NOT NULL DEFAULT 'youtube',
            source_id TEXT NOT NULL DEFAULT '',
            source_url TEXT NOT NULL DEFAULT '',
            thumbnail_url TEXT NOT NULL DEFAULT '',
            is_short INTEGER NOT NULL DEFAULT 0 CHECK (is_short IN (0, 1)),
            status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
            created_by TEXT,
            created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
            updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
          )`
        )
        .run();

      // Inspect existing columns in case table was previously created with fewer columns
      const pragmaRes = await db
        .prepare(`PRAGMA table_info(${tableName})`)
        .all<{ name: string }>()
        .catch(() => ({ results: [] as Array<{ name: string }> }));

      const existingCols = new Set(
        (pragmaRes.results || []).map((c) => String(c.name || '').toLowerCase())
      );

      if (existingCols.size > 0) {
        let addedVideoUrl = false;
        let addedYoutubeUrl = false;
        let addedSlug = false;
        let addedStatus = false;
        let addedSource = false;
        let addedSourceId = false;
        let addedSourceUrl = false;

        for (const col of COLUMN_DEFS) {
          if (!existingCols.has(col.name)) {
            await db
              .prepare(`ALTER TABLE ${tableName} ADD COLUMN ${col.sql}`)
              .run();
            if (col.name === 'video_url') addedVideoUrl = true;
            if (col.name === 'youtube_url') addedYoutubeUrl = true;
            if (col.name === 'slug') addedSlug = true;
            if (col.name === 'status') addedStatus = true;
            if (col.name === 'source') addedSource = true;
            if (col.name === 'source_id') addedSourceId = true;
            if (col.name === 'source_url') addedSourceUrl = true;
          }
        }

        if (addedVideoUrl && existingCols.has('youtube_url')) {
          await db
            .prepare(
              `UPDATE ${tableName} SET video_url = COALESCE(NULLIF(video_url, ''), youtube_url, '') WHERE video_url = ''`
            )
            .run()
            .catch(() => undefined);
        }
        if (addedYoutubeUrl && existingCols.has('video_url')) {
          await db
            .prepare(
              `UPDATE ${tableName} SET youtube_url = COALESCE(NULLIF(youtube_url, ''), video_url, '') WHERE youtube_url = ''`
            )
            .run()
            .catch(() => undefined);
        }
        if (addedSlug) {
          await db
            .prepare(
              `UPDATE ${tableName} SET slug = id WHERE slug IS NULL OR TRIM(slug) = ''`
            )
            .run()
            .catch(() => undefined);
        }
        if (addedStatus) {
          await db
            .prepare(
              `UPDATE ${tableName} SET status = 'published' WHERE status IS NULL OR TRIM(status) = ''`
            )
            .run()
            .catch(() => undefined);
        }
        if (addedSource) {
          await db
            .prepare(
              `UPDATE ${tableName} SET source = 'youtube' WHERE source IS NULL OR TRIM(source) = ''`
            )
            .run()
            .catch(() => undefined);
        }
        if (addedSourceId) {
          await db
            .prepare(
              `UPDATE ${tableName} SET source_id = COALESCE(NULLIF(source_id, ''), NULLIF(youtube_id, ''), '') WHERE TRIM(COALESCE(source_id, '')) = ''`
            )
            .run()
            .catch(() => undefined);
        }
        if (addedSourceUrl) {
          await db
            .prepare(
              `UPDATE ${tableName} SET source_url = COALESCE(NULLIF(source_url, ''), NULLIF(youtube_url, ''), NULLIF(video_url, ''), '') WHERE TRIM(COALESCE(source_url, '')) = ''`
            )
            .run()
            .catch(() => undefined);
        }
      }

      // Indexes (safe, non-blocking)
      await db
        .prepare(`CREATE INDEX IF NOT EXISTS idx_${tableName}_slug ON ${tableName}(slug)`)
        .run()
        .catch(() => undefined);
      await db
        .prepare(
          `CREATE INDEX IF NOT EXISTS idx_${tableName}_status_updated ON ${tableName}(status, updated_at DESC)`
        )
        .run()
        .catch(() => undefined);
      await db
        .prepare(
          `CREATE INDEX IF NOT EXISTS idx_${tableName}_youtube_id ON ${tableName}(youtube_id)`
        )
        .run()
        .catch(() => undefined);
      await db
        .prepare(
          `CREATE INDEX IF NOT EXISTS idx_${tableName}_source ON ${tableName}(source, source_id)`
        )
        .run()
        .catch(() => undefined);
      await db
        .prepare(
          `CREATE INDEX IF NOT EXISTS idx_${tableName}_is_short ON ${tableName}(is_short)`
        )
        .run()
        .catch(() => undefined);

      await ensureVideoPermissionsCatalog(db);

      SCHEMA_READY[tableName].add(db);
    } finally {
      SCHEMA_INFLIGHT[tableName].delete(db);
    }
  })();

  SCHEMA_INFLIGHT[tableName].set(db, task);
  await task;
}
