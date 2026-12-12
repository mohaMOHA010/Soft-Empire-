-- Soft Empire Cloudflare D1 Migration:
-- 1) Maintenance Faults table & indexes
-- 2) Missing permissions (maintenance.manage, videos.manage, servers.manage)
-- 3) Cleanup legacy test user row with id = '2.0'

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

INSERT OR IGNORE INTO permissions (key, group_ar, label_ar, description_ar, sort_order) VALUES
  ('servers.manage', 'المتجر والسيرفرات', 'إدارة سيرفرات الكتالوج', 'إضافة وتعديل وحذف خدمات سيرفرات الماركات في الكتالوج', 35),
  ('videos.manage', 'المحتوى والأكاديمية', 'إدارة فيديوهات الثغرات', 'إضافة وتعديل وحذف فيديوهات مكتبة الثغرات وحالة نشرها', 45),
  ('maintenance.manage', 'المحتوى والأكاديمية', 'إدارة أعطال الصيانة', 'إضافة وتعديل وحذف شروحات وفيديوهات أعطال الصيانة ونشرها', 55);

-- Cleanup stale test row with id = '2.0' (safe order to satisfy foreign keys)
DELETE FROM sessions WHERE CAST(user_id AS TEXT) = '2.0';
DELETE FROM user_permissions WHERE CAST(user_id AS TEXT) = '2.0';
DELETE FROM users WHERE CAST(id AS TEXT) = '2.0';
