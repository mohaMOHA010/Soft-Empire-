-- Stage 2: User Video Link Submissions & Admin Review Queue + submissions.manage Permission

CREATE TABLE IF NOT EXISTS user_submissions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  section TEXT NOT NULL CHECK (section IN ('vulnerabilities', 'maintenance')),
  source TEXT NOT NULL CHECK (source IN ('youtube', 'tiktok', 'facebook')),
  source_id TEXT NOT NULL DEFAULT '',
  source_url TEXT NOT NULL,
  title TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reject_reason TEXT NOT NULL DEFAULT '',
  published_id TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_submissions_status_created
  ON user_submissions(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_submissions_user_created
  ON user_submissions(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_submissions_source
  ON user_submissions(source, source_id);

INSERT OR IGNORE INTO permissions (key, group_ar, label_ar, description_ar, sort_order) VALUES
  ('submissions.manage', 'المحتوى والأكاديمية', 'مراجعة تقديمات المستخدمين', 'اعتماد أو رفض روابط الفيديوهات المقترحة من المستخدمين', 62);
