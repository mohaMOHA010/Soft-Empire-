-- Soft Empire Cloudflare D1 Auth, RBAC, Sessions, Rate Limiting & Audit Schema

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'staff', 'user')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active', 'disabled')),
  invite_token_hash TEXT,
  invite_expires_at TEXT,
  last_login_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role_status ON users(role, status);
CREATE INDEX IF NOT EXISTS idx_users_invite_hash ON users(invite_token_hash);

CREATE TABLE IF NOT EXISTS permissions (
  key TEXT PRIMARY KEY,
  group_ar TEXT NOT NULL,
  label_ar TEXT NOT NULL,
  description_ar TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_permissions (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission_key TEXT NOT NULL REFERENCES permissions(key) ON DELETE CASCADE,
  granted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, permission_key)
);

CREATE INDEX IF NOT EXISTS idx_user_permissions_user ON user_permissions(user_id);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  last_seen_at TEXT NOT NULL,
  ip TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

CREATE TABLE IF NOT EXISTS login_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  ip TEXT NOT NULL,
  succeeded INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_login_attempts_email_created ON login_attempts(email, created_at);
CREATE INDEX IF NOT EXISTS idx_login_attempts_ip_created ON login_attempts(ip, created_at);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_user_id TEXT,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL DEFAULT '',
  target_id TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '{}',
  ip TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log(id DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_action ON audit_log(action);

CREATE VIEW IF NOT EXISTS v_staff_permissions AS
SELECT
  up.user_id,
  u.email,
  u.name,
  u.role,
  u.status,
  p.key AS permission_key,
  p.group_ar,
  p.label_ar,
  p.description_ar,
  up.created_at AS granted_at
FROM user_permissions up
JOIN users u ON u.id = up.user_id
JOIN permissions p ON p.key = up.permission_key
WHERE u.role = 'staff' AND u.status = 'active';

CREATE TABLE IF NOT EXISTS maintenance_faults (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  summary TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  device_type TEXT NOT NULL DEFAULT 'mobile',
  brand TEXT NOT NULL DEFAULT 'generic',
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  video_url TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'youtube',
  source_id TEXT NOT NULL DEFAULT '',
  source_url TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_maintenance_faults_slug ON maintenance_faults(slug);
CREATE INDEX IF NOT EXISTS idx_maintenance_faults_status_updated ON maintenance_faults(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_maintenance_faults_brand ON maintenance_faults(brand);
CREATE INDEX IF NOT EXISTS idx_maintenance_faults_device_type ON maintenance_faults(device_type);
CREATE INDEX IF NOT EXISTS idx_maintenance_faults_severity ON maintenance_faults(severity);
CREATE INDEX IF NOT EXISTS idx_maintenance_faults_source ON maintenance_faults(source, source_id);

CREATE TABLE IF NOT EXISTS site_videos (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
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
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_site_videos_slug ON site_videos(slug);
CREATE INDEX IF NOT EXISTS idx_site_videos_status_updated ON site_videos(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_site_videos_youtube_id ON site_videos(youtube_id);
CREATE INDEX IF NOT EXISTS idx_site_videos_source ON site_videos(source, source_id);
CREATE INDEX IF NOT EXISTS idx_site_videos_is_short ON site_videos(is_short);

CREATE TABLE IF NOT EXISTS isp_videos (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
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
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_isp_videos_slug ON isp_videos(slug);
CREATE INDEX IF NOT EXISTS idx_isp_videos_status_updated ON isp_videos(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_isp_videos_youtube_id ON isp_videos(youtube_id);
CREATE INDEX IF NOT EXISTS idx_isp_videos_source ON isp_videos(source, source_id);
CREATE INDEX IF NOT EXISTS idx_isp_videos_is_short ON isp_videos(is_short);

-- Seed Permissions
INSERT OR IGNORE INTO permissions (key, group_ar, label_ar, description_ar, sort_order) VALUES
  ('orders.view', 'الطلبات', 'عرض الطلبات', 'الاطلاع على طلبات الخدمات والزوار وتفاصيلها', 10),
  ('orders.edit', 'الطلبات', 'تعديل حالة الطلبات', 'تأكيد الدفع، تغيير حالة الطلب، أو رفضه مع السبب', 20),
  ('services.manage', 'المتجر والسيرفرات', 'إدارة الخدمات والأسعار', 'إضافة وتعديل أقسام وخدمات المتجر والسيرفرات', 30),
  ('services.delete', 'المتجر والسيرفرات', 'حذف أقسام وخدمات المتجر', 'حذف أقسام وخدمات المتجر نهائياً', 31),
  ('servers.manage', 'المتجر والسيرفرات', 'إدارة سيرفرات الكتالوج', 'إضافة وتعديل خدمات سيرفرات الماركات في الكتالوج', 35),
  ('servers.delete', 'المتجر والسيرفرات', 'حذف سيرفرات الكتالوج', 'حذف خدمات سيرفرات الكتالوج نهائياً', 36),
  ('courses.manage', 'المحتوى والأكاديمية', 'إدارة الكورسات والدروس', 'إضافة وتعديل الكورسات والدروس التعليمية', 40),
  ('courses.delete', 'المحتوى والأكاديمية', 'حذف الكورسات', 'حذف الكورسات نهائياً من الأكاديمية', 41),
  ('lessons.delete', 'المحتوى والأكاديمية', 'حذف الدروس', 'حذف الدروس التعليمية نهائياً', 42),
  ('videos.manage', 'المحتوى والأكاديمية', 'إدارة فيديوهات الثغرات', 'إضافة وتعديل فيديوهات مكتبة الثغرات وحالة نشرها', 45),
  ('vulnerabilities.delete', 'المحتوى والأكاديمية', 'حذف فيديوهات الثغرات', 'حذف فيديوهات مكتبة الثغرات نهائياً', 46),
  ('boardviews.manage', 'المخططات', 'إدارة المخططات (Boardviews)', 'إدارة الماركات والموديلات ولوحات البورد فيو', 50),
  ('brands.delete', 'المتجر والسيرفرات', 'حذف الماركات', 'حذف الماركات في الكتالوج والمخططات نهائياً', 51),
  ('boardviews.delete', 'المخططات', 'حذف الموديلات والمخططات (Boardviews)', 'حذف موديلات ولوحات المخططات نهائياً', 52),
  ('maintenance.manage', 'المحتوى والأكاديمية', 'إدارة أعطال الصيانة', 'إضافة وتعديل شروحات وفيديوهات أعطال الصيانة ونشرها', 55),
  ('maintenance.delete', 'المحتوى والأكاديمية', 'حذف أعطال الصيانة', 'حذف أعطال الصيانة نهائياً', 56),
  ('site_videos.manage', 'المحتوى والأكاديمية', 'إدارة فيديوهات الموقع', 'إضافة وتعديل ونشر شروحات وفيديوهات الموقع الخاصة', 57),
  ('isp_videos.manage', 'المحتوى والأكاديمية', 'إدارة قسم isp', 'إضافة وتعديل ونشر فيديوهات وشروحات قسم isp', 58),
  ('site_videos.delete', 'المحتوى والأكاديمية', 'حذف فيديوهات الموقع', 'حذف فيديوهات الموقع الخاصة نهائياً', 59),
  ('isp_videos.delete', 'المحتوى والأكاديمية', 'حذف فيديوهات isp', 'حذف فيديوهات قسم isp نهائياً', 59),
  ('messages.view', 'التواصل', 'عرض رسائل التواصل', 'الاطلاع على رسائل العملاء المرسلة من صفحة تواصل معنا', 60),
  ('users.view', 'المستخدمون والصلاحيات', 'عرض المستخدمين', 'الاطلاع على قائمة الحسابات وأدوارهم وآخر دخول', 70),
  ('users.invite', 'المستخدمون والصلاحيات', 'دعوة موظفين', 'إنشاء روابط دعوة لموظفين جدد', 80),
  ('users.manage', 'المستخدمون والصلاحيات', 'تعطيل وتفعيل الحسابات', 'تعطيل أو إعادة تفعيل حسابات الموظفين والمستخدمين', 90),
  ('permissions.manage', 'المستخدمون والصلاحيات', 'إدارة صلاحيات الموظفين', 'منح وسحب الصلاحيات الفردية لكل موظف', 100),
  ('audit.view', 'الأمان والمراقبة', 'عرض سجل التدقيق', 'الاطلاع على آخر 200 حدث في سجل التدقيق الأمني', 110);

-- Seed First Admin (must be activated via ADMIN_SETUP_TOKEN on /login)
INSERT OR IGNORE INTO users (id, email, name, password_hash, role, status)
VALUES ('00000000-0000-4000-8000-000000000001', 'admin@soft-empire.com', 'المدير العام', '', 'admin', 'invited');
