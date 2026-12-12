-- Soft Empire Cloudflare D1 Migration:
-- 1) Convert non-UUID users.id rows (including id = '2.0' for samehelsayed974@gmail.com
--    and id = NULL for alhawinv@gmail.com) into valid TEXT UUIDs WITHOUT deleting any accounts.
-- 2) Rebuild users, user_permissions, sessions, and audit_log with TEXT user IDs
--    and proper FOREIGN KEY / PRIMARY KEY constraints (compatible with D1 PRAGMA foreign_keys = ON).
-- 3) Ensure maintenance_faults table and latest permissions (maintenance.manage, videos.manage, servers.manage) exist.
-- Note: Do NOT wrap in BEGIN/COMMIT when executing in Cloudflare D1 Console.

-- Ensure permissions catalog contains all required keys before rebuilding user_permissions
INSERT OR IGNORE INTO permissions (key, group_ar, label_ar, description_ar, sort_order) VALUES
  ('orders.view', 'الطلبات', 'عرض الطلبات', 'الاطلاع على طلبات الخدمات والزوار وتفاصيلها', 10),
  ('orders.edit', 'الطلبات', 'تعديل حالة الطلبات', 'تأكيد الدفع، تغيير حالة الطلب، أو رفضه مع السبب', 20),
  ('services.manage', 'المتجر والسيرفرات', 'إدارة الخدمات والأسعار', 'إضافة وتعديل وحذف أقسام وخدمات المتجر والسيرفرات', 30),
  ('servers.manage', 'المتجر والسيرفرات', 'إدارة سيرفرات الكتالوج', 'إضافة وتعديل وحذف خدمات سيرفرات الماركات في الكتالوج', 35),
  ('courses.manage', 'المحتوى والأكاديمية', 'إدارة الكورسات والدروس', 'إضافة وتعديل وحذف الكورسات والدروس التعليمية', 40),
  ('videos.manage', 'المحتوى والأكاديمية', 'إدارة فيديوهات الثغرات', 'إضافة وتعديل وحذف فيديوهات مكتبة الثغرات وحالة نشرها', 45),
  ('boardviews.manage', 'المخططات', 'إدارة المخططات (Boardviews)', 'إدارة الماركات والموديلات ولوحات البورد فيو', 50),
  ('maintenance.manage', 'المحتوى والأكاديمية', 'إدارة أعطال الصيانة', 'إضافة وتعديل وحذف شروحات وفيديوهات أعطال الصيانة ونشرها', 55),
  ('messages.view', 'التواصل', 'عرض رسائل التواصل', 'الاطلاع على رسائل العملاء المرسلة من صفحة تواصل معنا', 60),
  ('users.view', 'المستخدمون والصلاحيات', 'عرض المستخدمين', 'الاطلاع على قائمة الحسابات وأدوارهم وآخر دخول', 70),
  ('users.invite', 'المستخدمون والصلاحيات', 'دعوة موظفين', 'إنشاء روابط دعوة لموظفين جدد', 80),
  ('users.manage', 'المستخدمون والصلاحيات', 'تعطيل وتفعيل الحسابات', 'تعطيل أو إعادة تفعيل حسابات الموظفين والمستخدمين', 90),
  ('permissions.manage', 'المستخدمون والصلاحيات', 'إدارة صلاحيات الموظفين', 'منح وسحب الصلاحيات الفردية لكل موظف', 100),
  ('audit.view', 'الأمان والمراقبة', 'عرض سجل التدقيق', 'الاطلاع على آخر 200 حدث في سجل التدقيق الأمني', 110);

-- Ensure maintenance_faults exists if not already created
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

-- Step 1: Build stable old_id -> UUID mapping for all existing users
DROP TABLE IF EXISTS _user_id_map;
CREATE TABLE _user_id_map (
  row_rowid INTEGER PRIMARY KEY,
  email TEXT NOT NULL,
  old_id TEXT,
  new_id TEXT NOT NULL
);

INSERT INTO _user_id_map (row_rowid, email, old_id, new_id)
SELECT
  rowid,
  LOWER(TRIM(email)),
  CASE
    WHEN id IS NULL THEN NULL
    ELSE TRIM(CAST(id AS TEXT))
  END,
  CASE
    WHEN id IS NOT NULL
      AND TRIM(CAST(id AS TEXT)) != ''
      AND LENGTH(TRIM(CAST(id AS TEXT))) = 36
      AND TRIM(CAST(id AS TEXT)) LIKE '________-____-____-____-____________'
    THEN LOWER(TRIM(CAST(id AS TEXT)))
    ELSE LOWER(
      HEX(RANDOMBLOB(4)) || '-' ||
      HEX(RANDOMBLOB(2)) || '-4' ||
      SUBSTR(HEX(RANDOMBLOB(2)), 2) || '-' ||
      SUBSTR('89ab', 1 + (ABS(RANDOM()) % 4), 1) ||
      SUBSTR(HEX(RANDOMBLOB(2)), 2) || '-' ||
      HEX(RANDOMBLOB(6))
    )
  END
FROM users;

-- Step 2: Stage child/log tables with mapped UUID references before dropping FK tables
DROP TABLE IF EXISTS _tmp_user_permissions;
CREATE TABLE _tmp_user_permissions (
  user_id TEXT NOT NULL,
  permission_key TEXT NOT NULL,
  granted_by TEXT,
  created_at TEXT NOT NULL
);

INSERT INTO _tmp_user_permissions (user_id, permission_key, granted_by, created_at)
SELECT
  COALESCE(
    (
      SELECT m.new_id
      FROM _user_id_map m
      WHERE m.old_id IS NOT NULL
        AND (
          TRIM(CAST(up.user_id AS TEXT)) = m.old_id
          OR (m.old_id IN ('2', '2.0') AND TRIM(CAST(up.user_id AS TEXT)) IN ('2', '2.0'))
        )
      LIMIT 1
    ),
    LOWER(TRIM(CAST(up.user_id AS TEXT)))
  ),
  TRIM(CAST(up.permission_key AS TEXT)),
  CASE
    WHEN up.granted_by IS NULL OR TRIM(CAST(up.granted_by AS TEXT)) = '' THEN NULL
    ELSE COALESCE(
      (
        SELECT m2.new_id
        FROM _user_id_map m2
        WHERE m2.old_id IS NOT NULL
          AND (
            TRIM(CAST(up.granted_by AS TEXT)) = m2.old_id
            OR (m2.old_id IN ('2', '2.0') AND TRIM(CAST(up.granted_by AS TEXT)) IN ('2', '2.0'))
          )
        LIMIT 1
      ),
      LOWER(TRIM(CAST(up.granted_by AS TEXT)))
    )
  END,
  COALESCE(up.created_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
FROM user_permissions up
WHERE up.user_id IS NOT NULL AND up.permission_key IS NOT NULL;

DROP TABLE IF EXISTS _tmp_sessions;
CREATE TABLE _tmp_sessions (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  last_seen_at TEXT NOT NULL,
  ip TEXT NOT NULL,
  user_agent TEXT NOT NULL,
  created_at TEXT NOT NULL
);

INSERT INTO _tmp_sessions (id, user_id, token_hash, expires_at, revoked_at, last_seen_at, ip, user_agent, created_at)
SELECT
  s.id,
  COALESCE(
    (
      SELECT m.new_id
      FROM _user_id_map m
      WHERE m.old_id IS NOT NULL
        AND (
          TRIM(CAST(s.user_id AS TEXT)) = m.old_id
          OR (m.old_id IN ('2', '2.0') AND TRIM(CAST(s.user_id AS TEXT)) IN ('2', '2.0'))
        )
      LIMIT 1
    ),
    LOWER(TRIM(CAST(s.user_id AS TEXT)))
  ),
  s.token_hash,
  s.expires_at,
  s.revoked_at,
  COALESCE(s.last_seen_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  COALESCE(s.ip, ''),
  COALESCE(s.user_agent, ''),
  COALESCE(s.created_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
FROM sessions s
WHERE s.user_id IS NOT NULL AND s.token_hash IS NOT NULL;

DROP TABLE IF EXISTS _tmp_audit_log;
CREATE TABLE _tmp_audit_log (
  id INTEGER PRIMARY KEY,
  actor_user_id TEXT,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details TEXT NOT NULL,
  ip TEXT NOT NULL,
  user_agent TEXT NOT NULL,
  created_at TEXT NOT NULL
);

INSERT INTO _tmp_audit_log (id, actor_user_id, actor_email, action, target_type, target_id, details, ip, user_agent, created_at)
SELECT
  a.id,
  COALESCE(
    CASE
      WHEN a.actor_user_id IS NOT NULL AND TRIM(CAST(a.actor_user_id AS TEXT)) != '' THEN (
        SELECT m.new_id
        FROM _user_id_map m
        WHERE m.old_id IS NOT NULL
          AND (
            TRIM(CAST(a.actor_user_id AS TEXT)) = m.old_id
            OR (m.old_id IN ('2', '2.0') AND TRIM(CAST(a.actor_user_id AS TEXT)) IN ('2', '2.0'))
          )
        LIMIT 1
      )
      ELSE NULL
    END,
    (
      SELECT m_email.new_id
      FROM _user_id_map m_email
      WHERE m_email.email = LOWER(TRIM(a.actor_email))
      LIMIT 1
    ),
    CASE
      WHEN a.actor_user_id IS NULL OR TRIM(CAST(a.actor_user_id AS TEXT)) = '' THEN NULL
      ELSE LOWER(TRIM(CAST(a.actor_user_id AS TEXT)))
    END
  ),
  COALESCE(a.actor_email, ''),
  COALESCE(a.action, ''),
  COALESCE(a.target_type, ''),
  COALESCE(
    CASE
      WHEN a.target_type = 'user' AND a.target_id IS NOT NULL AND TRIM(CAST(a.target_id AS TEXT)) != '' THEN (
        SELECT m_t.new_id
        FROM _user_id_map m_t
        WHERE m_t.old_id IS NOT NULL
          AND (
            TRIM(CAST(a.target_id AS TEXT)) = m_t.old_id
            OR (m_t.old_id IN ('2', '2.0') AND TRIM(CAST(a.target_id AS TEXT)) IN ('2', '2.0'))
          )
        LIMIT 1
      )
      ELSE NULL
    END,
    CASE
      WHEN a.target_type = 'user' AND (a.target_id IS NULL OR TRIM(CAST(a.target_id AS TEXT)) IN ('', '2', '2.0')) THEN (
        SELECT m_d.new_id
        FROM _user_id_map m_d
        WHERE LOWER(COALESCE(a.details, '')) LIKE '%' || m_d.email || '%'
        LIMIT 1
      )
      ELSE NULL
    END,
    CASE
      WHEN a.target_type = 'user'
        AND a.action IN ('admin.activate', 'auth.login', 'auth.logout')
        AND (a.target_id IS NULL OR TRIM(CAST(a.target_id AS TEXT)) = '')
      THEN (
        SELECT m_ae.new_id
        FROM _user_id_map m_ae
        WHERE m_ae.email = LOWER(TRIM(a.actor_email))
        LIMIT 1
      )
      ELSE NULL
    END,
    COALESCE(CAST(a.target_id AS TEXT), '')
  ),
  COALESCE(a.details, '{}'),
  COALESCE(a.ip, ''),
  COALESCE(a.user_agent, ''),
  COALESCE(a.created_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
FROM audit_log a;

-- Step 3: Drop dependent view and FK child tables before rebuilding users
DROP VIEW IF EXISTS v_staff_permissions;
DROP TABLE IF EXISTS user_permissions;
DROP TABLE IF EXISTS sessions;

-- Step 4: Rebuild users with TEXT PRIMARY KEY NOT NULL and mapped UUIDs
DROP TABLE IF EXISTS users_new;
CREATE TABLE users_new (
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

INSERT INTO users_new (
  id, email, name, password_hash, role, status,
  invite_token_hash, invite_expires_at, last_login_at, created_at, updated_at
)
SELECT
  m.new_id,
  LOWER(TRIM(u.email)),
  COALESCE(u.name, ''),
  COALESCE(u.password_hash, ''),
  COALESCE(u.role, 'user'),
  COALESCE(u.status, 'active'),
  u.invite_token_hash,
  u.invite_expires_at,
  u.last_login_at,
  COALESCE(u.created_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  COALESCE(u.updated_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
FROM users u
JOIN _user_id_map m ON u.rowid = m.row_rowid;

DROP TABLE users;
ALTER TABLE users_new RENAME TO users;

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role_status ON users(role, status);
CREATE INDEX IF NOT EXISTS idx_users_invite_hash ON users(invite_token_hash);

-- Step 5: Recreate user_permissions with TEXT user_id & TEXT granted_by
CREATE TABLE user_permissions (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission_key TEXT NOT NULL REFERENCES permissions(key) ON DELETE CASCADE,
  granted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, permission_key)
);

INSERT OR IGNORE INTO user_permissions (user_id, permission_key, granted_by, created_at)
SELECT
  t.user_id,
  t.permission_key,
  CASE
    WHEN t.granted_by IS NOT NULL AND EXISTS (SELECT 1 FROM users u2 WHERE u2.id = t.granted_by)
    THEN t.granted_by
    ELSE NULL
  END,
  t.created_at
FROM _tmp_user_permissions t
WHERE EXISTS (SELECT 1 FROM users u WHERE u.id = t.user_id)
  AND EXISTS (SELECT 1 FROM permissions p WHERE p.key = t.permission_key);

DROP TABLE _tmp_user_permissions;
CREATE INDEX IF NOT EXISTS idx_user_permissions_user ON user_permissions(user_id);

-- Step 6: Recreate sessions with TEXT user_id
CREATE TABLE sessions (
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

INSERT OR IGNORE INTO sessions (
  id, user_id, token_hash, expires_at, revoked_at, last_seen_at, ip, user_agent, created_at
)
SELECT
  t.id,
  t.user_id,
  t.token_hash,
  t.expires_at,
  t.revoked_at,
  t.last_seen_at,
  t.ip,
  t.user_agent,
  t.created_at
FROM _tmp_sessions t
WHERE EXISTS (SELECT 1 FROM users u WHERE u.id = t.user_id);

DROP TABLE _tmp_sessions;
CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

-- Step 7: Rebuild audit_log with TEXT actor_user_id
DROP TABLE IF EXISTS audit_log;
CREATE TABLE audit_log (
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

INSERT INTO audit_log (
  id, actor_user_id, actor_email, action, target_type, target_id, details, ip, user_agent, created_at
)
SELECT
  id, actor_user_id, actor_email, action, target_type, target_id, details, ip, user_agent, created_at
FROM _tmp_audit_log;

DROP TABLE _tmp_audit_log;
CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log(id DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_action ON audit_log(action);

-- Step 8: Update maintenance_faults.created_by references to new UUIDs
UPDATE maintenance_faults
SET created_by = (
  SELECT m.new_id
  FROM _user_id_map m
  WHERE m.old_id IS NOT NULL
    AND (
      TRIM(CAST(maintenance_faults.created_by AS TEXT)) = m.old_id
      OR (m.old_id IN ('2', '2.0') AND TRIM(CAST(maintenance_faults.created_by AS TEXT)) IN ('2', '2.0'))
    )
  LIMIT 1
)
WHERE created_by IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM _user_id_map m
    WHERE m.old_id IS NOT NULL
      AND (
        TRIM(CAST(maintenance_faults.created_by AS TEXT)) = m.old_id
        OR (m.old_id IN ('2', '2.0') AND TRIM(CAST(maintenance_faults.created_by AS TEXT)) IN ('2', '2.0'))
      )
  );

-- Step 9: Recreate view and remove temporary mapping table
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

DROP TABLE IF EXISTS _user_id_map;
