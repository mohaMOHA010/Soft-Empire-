-- Soft Empire Cloudflare D1 Combined Fix Migration:
-- 1) Ensure site_videos and isp_videos tables exist with all required + compatibility columns
-- 2) Seed the 2 new permissions (site_videos.manage, isp_videos.manage)
-- 3) Link the 2 new permissions to existing active staff accounts

CREATE TABLE IF NOT EXISTS site_videos (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  slug TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  video_url TEXT NOT NULL DEFAULT '',
  youtube_url TEXT NOT NULL DEFAULT '',
  youtube_id TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT NOT NULL DEFAULT '',
  is_short INTEGER NOT NULL DEFAULT 0 CHECK (is_short IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_site_videos_slug ON site_videos(slug);
CREATE INDEX IF NOT EXISTS idx_site_videos_status_updated ON site_videos(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_site_videos_youtube_id ON site_videos(youtube_id);
CREATE INDEX IF NOT EXISTS idx_site_videos_is_short ON site_videos(is_short);

CREATE TABLE IF NOT EXISTS isp_videos (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  slug TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  video_url TEXT NOT NULL DEFAULT '',
  youtube_url TEXT NOT NULL DEFAULT '',
  youtube_id TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT NOT NULL DEFAULT '',
  is_short INTEGER NOT NULL DEFAULT 0 CHECK (is_short IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_isp_videos_slug ON isp_videos(slug);
CREATE INDEX IF NOT EXISTS idx_isp_videos_status_updated ON isp_videos(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_isp_videos_youtube_id ON isp_videos(youtube_id);
CREATE INDEX IF NOT EXISTS idx_isp_videos_is_short ON isp_videos(is_short);

-- Add the 2 new permissions to permissions catalog
INSERT OR IGNORE INTO permissions (key, group_ar, label_ar, description_ar, sort_order) VALUES
  ('site_videos.manage', 'المحتوى والأكاديمية', 'إدارة فيديوهات الموقع', 'إضافة وتعديل ونشر شروحات وفيديوهات الموقع الخاصة', 57),
  ('isp_videos.manage', 'المحتوى والأكاديمية', 'إدارة قسم isp', 'إضافة وتعديل ونشر فيديوهات وشروحات قسم isp', 58);

-- Link the 2 new permissions to existing active staff accounts
INSERT OR IGNORE INTO user_permissions (user_id, permission_key)
SELECT id, 'site_videos.manage'
FROM users
WHERE role = 'staff' AND status = 'active';

INSERT OR IGNORE INTO user_permissions (user_id, permission_key)
SELECT id, 'isp_videos.manage'
FROM users
WHERE role = 'staff' AND status = 'active';
