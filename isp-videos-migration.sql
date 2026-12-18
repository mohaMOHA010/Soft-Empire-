-- Soft Empire Cloudflare D1 Migration:
-- 1) ISP Videos (isp) table & indexes
-- 2) Permission seed (isp_videos.manage)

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

INSERT OR IGNORE INTO permissions (key, group_ar, label_ar, description_ar, sort_order) VALUES
  ('isp_videos.manage', 'المحتوى والأكاديمية', 'إدارة قسم isp', 'إضافة وتعديل ونشر فيديوهات وشروحات قسم isp', 58);

INSERT OR IGNORE INTO user_permissions (user_id, permission_key)
SELECT id, 'isp_videos.manage'
FROM users
WHERE role = 'staff' AND status = 'active';
