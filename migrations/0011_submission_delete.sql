-- Fix #2: Soft-delete any submission (pending, approved, rejected)
-- Additive only

ALTER TABLE user_submissions ADD COLUMN deleted_at TEXT;
ALTER TABLE user_submissions ADD COLUMN delete_note TEXT;

CREATE INDEX IF NOT EXISTS idx_submissions_deleted_at
  ON user_submissions(deleted_at);
