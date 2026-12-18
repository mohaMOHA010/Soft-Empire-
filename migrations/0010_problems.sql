-- Stage 4: Problems & Solutions forum ("مشاكل وحلول")
-- Additive only (no DROP / no rename)

CREATE TABLE IF NOT EXISTS problems (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  device_tag TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'locked', 'deleted')),
  pinned INTEGER NOT NULL DEFAULT 0,
  last_activity TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS problem_replies (
  id TEXT PRIMARY KEY,
  problem_id TEXT NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'deleted')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_problems_feed ON problems(pinned DESC, last_activity DESC);
CREATE INDEX IF NOT EXISTS idx_problems_slug ON problems(slug);
CREATE INDEX IF NOT EXISTS idx_problem_replies_problem ON problem_replies(problem_id, status, created_at ASC);

INSERT INTO permissions (key, group_ar, label_ar, description_ar, sort_order)
VALUES (
  'problems.manage',
  'المحتوى والأكاديمية',
  'إدارة قسم مشاكل وحلول',
  'تثبيت وقفل وحذف مواضيع وردود قسم مشاكل وحلول',
  64
)
ON CONFLICT(key) DO UPDATE SET
  group_ar = excluded.group_ar,
  label_ar = excluded.label_ar,
  description_ar = excluded.description_ar,
  sort_order = excluded.sort_order;
