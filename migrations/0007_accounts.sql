-- Stage 1: Accounts, Unique Indexes, Moderation, Submission Counter, Rate Limits & Export Permission
-- Additive-only migration (safe on fresh auth-schema.sql and existing production D1)
-- Note: users.last_login_at already exists from auth-schema.sql

ALTER TABLE users ADD COLUMN username TEXT;
ALTER TABLE users ADD COLUMN phone TEXT;
ALTER TABLE users ADD COLUMN email_normalized TEXT;
ALTER TABLE users ADD COLUMN phone_normalized TEXT;
ALTER TABLE users ADD COLUMN moderation_flag TEXT NOT NULL DEFAULT 'ok' CHECK (moderation_flag IN ('ok', 'watch', 'muted'));
ALTER TABLE users ADD COLUMN submission_count INTEGER NOT NULL DEFAULT 0;

UPDATE users
SET email_normalized = LOWER(TRIM(email))
WHERE email_normalized IS NULL AND email IS NOT NULL AND TRIM(email) != '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_unique
  ON users(LOWER(username))
  WHERE username IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_norm_unique
  ON users(email_normalized)
  WHERE email_normalized IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone_norm_unique
  ON users(phone_normalized)
  WHERE phone_normalized IS NOT NULL;

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_reset ON rate_limits(reset_at);

INSERT OR IGNORE INTO permissions (key, group_ar, label_ar, description_ar, sort_order) VALUES
  ('users.export', 'المستخدمون والصلاحيات', 'تصدير بيانات المستخدمين', 'تصدير قائمة المستخدمين أو بيانات التواصل بصيغة CSV', 95);
