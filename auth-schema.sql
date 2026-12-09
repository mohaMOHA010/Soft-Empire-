-- Soft Empire Cloudflare D1 Auth, RBAC, Sessions, Rate Limiting & Audit Schema

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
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
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission_key TEXT NOT NULL REFERENCES permissions(key) ON DELETE CASCADE,
  granted_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, permission_key)
);

CREATE INDEX IF NOT EXISTS idx_user_permissions_user ON user_permissions(user_id);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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
  actor_user_id INTEGER,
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

-- Seed Permissions
INSERT OR IGNORE INTO permissions (key, group_ar, label_ar, description_ar, sort_order) VALUES
  ('orders.view', 'الطلبات', 'عرض الطلبات', 'الاطلاع على طلبات الخدمات والزوار وتفاصيلها', 10),
  ('orders.edit', 'الطلبات', 'تعديل حالة الطلبات', 'تأكيد الدفع، تغيير حالة الطلب، أو رفضه مع السبب', 20),
  ('services.manage', 'المتجر والسيرفرات', 'إدارة الخدمات والأسعار', 'إضافة وتعديل وحذف أقسام وخدمات المتجر والسيرفرات', 30),
  ('courses.manage', 'المحتوى والأكاديمية', 'إدارة الكورسات والدروس', 'إضافة وتعديل وحذف الكورسات والدروس التعليمية', 40),
  ('boardviews.manage', 'المخططات', 'إدارة المخططات (Boardviews)', 'إدارة الماركات والموديلات ولوحات البورد فيو', 50),
  ('messages.view', 'التواصل', 'عرض رسائل التواصل', 'الاطلاع على رسائل العملاء المرسلة من صفحة تواصل معنا', 60),
  ('users.view', 'المستخدمون والصلاحيات', 'عرض المستخدمين', 'الاطلاع على قائمة الحسابات وأدوارهم وآخر دخول', 70),
  ('users.invite', 'المستخدمون والصلاحيات', 'دعوة موظفين', 'إنشاء روابط دعوة لموظفين جدد', 80),
  ('users.manage', 'المستخدمون والصلاحيات', 'تعطيل وتفعيل الحسابات', 'تعطيل أو إعادة تفعيل حسابات الموظفين والمستخدمين', 90),
  ('permissions.manage', 'المستخدمون والصلاحيات', 'إدارة صلاحيات الموظفين', 'منح وسحب الصلاحيات الفردية لكل موظف', 100),
  ('audit.view', 'الأمان والمراقبة', 'عرض سجل التدقيق', 'الاطلاع على آخر 200 حدث في سجل التدقيق الأمني', 110);

-- Seed First Admin (must be activated via ADMIN_SETUP_TOKEN on /login)
INSERT OR IGNORE INTO users (email, name, password_hash, role, status)
VALUES ('admin@soft-empire.com', 'المدير العام', '', 'admin', 'invited');
