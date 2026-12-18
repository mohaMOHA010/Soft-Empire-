-- Fix #3: Permanent user delete & preserved content with "deleted user" attribution
-- Run AFTER 0011_submission_delete.sql

-- 1) Archive table for permanently deleted accounts
CREATE TABLE IF NOT EXISTS deleted_users (
  id TEXT PRIMARY KEY,
  email TEXT,
  username TEXT,
  phone TEXT,
  role TEXT,
  deleted_by TEXT,
  deleted_at TEXT NOT NULL,
  details TEXT
);

-- 2) Rebuild comments with author_deleted and without ON DELETE CASCADE on users(id)
CREATE TABLE comments_new (
  id TEXT PRIMARY KEY,
  video_source TEXT NOT NULL CHECK (video_source IN ('youtube', 'tiktok', 'facebook', 'mp4')),
  video_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'hidden', 'deleted')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  author_deleted INTEGER NOT NULL DEFAULT 0
);

INSERT INTO comments_new (id, video_source, video_id, user_id, body, status, created_at, updated_at, author_deleted)
SELECT id, video_source, video_id, user_id, body, status, created_at, updated_at, 0 FROM comments;

DROP TABLE comments;
ALTER TABLE comments_new RENAME TO comments;

CREATE INDEX IF NOT EXISTS idx_comments_video ON comments(video_source, video_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_user ON comments(user_id, created_at DESC);

-- 3) Rebuild problems & problem_replies with author_deleted and without ON DELETE CASCADE on users(id)
CREATE TABLE problems_new (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  device_tag TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'locked', 'deleted')),
  pinned INTEGER NOT NULL DEFAULT 0,
  last_activity TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  author_deleted INTEGER NOT NULL DEFAULT 0
);

INSERT INTO problems_new (id, slug, user_id, title, body, device_tag, status, pinned, last_activity, created_at, updated_at, author_deleted)
SELECT id, slug, user_id, title, body, device_tag, status, pinned, last_activity, created_at, updated_at, 0 FROM problems;

CREATE TABLE problem_replies_tmp (
  id TEXT PRIMARY KEY,
  problem_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'deleted')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  author_deleted INTEGER NOT NULL DEFAULT 0
);

INSERT INTO problem_replies_tmp (id, problem_id, user_id, body, status, created_at, updated_at, author_deleted)
SELECT id, problem_id, user_id, body, status, created_at, updated_at, 0 FROM problem_replies;

DROP TABLE problem_replies;
DROP TABLE problems;
ALTER TABLE problems_new RENAME TO problems;

CREATE TABLE problem_replies (
  id TEXT PRIMARY KEY,
  problem_id TEXT NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'deleted')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  author_deleted INTEGER NOT NULL DEFAULT 0
);

INSERT INTO problem_replies (id, problem_id, user_id, body, status, created_at, updated_at, author_deleted)
SELECT id, problem_id, user_id, body, status, created_at, updated_at, author_deleted FROM problem_replies_tmp;

DROP TABLE problem_replies_tmp;

CREATE INDEX IF NOT EXISTS idx_problems_feed ON problems(pinned DESC, last_activity DESC);
CREATE INDEX IF NOT EXISTS idx_problems_slug ON problems(slug);
CREATE INDEX IF NOT EXISTS idx_problem_replies_problem ON problem_replies(problem_id, status, created_at ASC);

-- 4) Rebuild user_submissions without ON DELETE CASCADE on users(id) so submission history stays intact
CREATE TABLE user_submissions_new (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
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
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT,
  delete_note TEXT
);

INSERT INTO user_submissions_new (
  id, user_id, section, source, source_id, source_url, title, notes, status, reject_reason, published_id, reviewed_by, reviewed_at, created_at, updated_at, deleted_at, delete_note
)
SELECT
  id, user_id, section, source, source_id, source_url, title, notes, status, reject_reason, published_id, reviewed_by, reviewed_at, created_at, updated_at, deleted_at, delete_note
FROM user_submissions;

DROP TABLE user_submissions;
ALTER TABLE user_submissions_new RENAME TO user_submissions;

CREATE INDEX IF NOT EXISTS idx_submissions_status_created ON user_submissions(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_user_created ON user_submissions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_source ON user_submissions(source, source_id);
CREATE INDEX IF NOT EXISTS idx_submissions_deleted_at ON user_submissions(deleted_at);
