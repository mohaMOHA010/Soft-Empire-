-- Stage 3: Video comments & moderation
-- Additive only (no DROP / no rename)

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  video_source TEXT NOT NULL CHECK (video_source IN ('youtube', 'tiktok', 'facebook', 'mp4')),
  video_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'hidden', 'deleted')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_comments_video ON comments(video_source, video_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_user ON comments(user_id, created_at DESC);

INSERT INTO permissions (key, group_ar, label_ar, description_ar, sort_order)
VALUES (
  'comments.manage',
  'المحتوى والأكاديمية',
  'إدارة التعليقات',
  'عرض وإخفاء وحذف تعليقات المستخدمين على الفيديوهات',
  63
)
ON CONFLICT(key) DO UPDATE SET
  group_ar = excluded.group_ar,
  label_ar = excluded.label_ar,
  description_ar = excluded.description_ar,
  sort_order = excluded.sort_order;
