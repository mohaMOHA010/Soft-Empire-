-- Soft Empire Cloudflare D1 Migration: Multi-source video support (YouTube + TikTok + Facebook)
-- Adds source, source_id, and source_url across all 4 video tables while preserving legacy YouTube rows.
-- Note: Runtime ensureSchema helpers in the Worker also add and backfill these columns idempotently.

ALTER TABLE vulnerability_videos ADD COLUMN source TEXT NOT NULL DEFAULT 'youtube';
ALTER TABLE vulnerability_videos ADD COLUMN source_id TEXT NOT NULL DEFAULT '';
ALTER TABLE vulnerability_videos ADD COLUMN source_url TEXT NOT NULL DEFAULT '';
UPDATE vulnerability_videos
SET
  source = COALESCE(NULLIF(TRIM(source), ''), 'youtube'),
  source_id = COALESCE(NULLIF(TRIM(source_id), ''), id),
  source_url = COALESCE(
    NULLIF(TRIM(source_url), ''),
    CASE
      WHEN is_short = 1 THEN 'https://www.youtube.com/shorts/' || id
      ELSE 'https://www.youtube.com/watch?v=' || id
    END
  )
WHERE TRIM(COALESCE(source_id, '')) = '' OR TRIM(COALESCE(source_url, '')) = '';
CREATE INDEX IF NOT EXISTS idx_vulnerability_videos_source ON vulnerability_videos(source, source_id);

ALTER TABLE maintenance_faults ADD COLUMN source TEXT NOT NULL DEFAULT 'youtube';
ALTER TABLE maintenance_faults ADD COLUMN source_id TEXT NOT NULL DEFAULT '';
ALTER TABLE maintenance_faults ADD COLUMN source_url TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_maintenance_faults_source ON maintenance_faults(source, source_id);

ALTER TABLE site_videos ADD COLUMN source TEXT NOT NULL DEFAULT 'youtube';
ALTER TABLE site_videos ADD COLUMN source_id TEXT NOT NULL DEFAULT '';
ALTER TABLE site_videos ADD COLUMN source_url TEXT NOT NULL DEFAULT '';
UPDATE site_videos
SET
  source = COALESCE(NULLIF(TRIM(source), ''), 'youtube'),
  source_id = COALESCE(NULLIF(TRIM(source_id), ''), youtube_id, ''),
  source_url = COALESCE(NULLIF(TRIM(source_url), ''), NULLIF(youtube_url, ''), NULLIF(video_url, ''), '')
WHERE TRIM(COALESCE(source_id, '')) = '' OR TRIM(COALESCE(source_url, '')) = '';
CREATE INDEX IF NOT EXISTS idx_site_videos_source ON site_videos(source, source_id);

ALTER TABLE isp_videos ADD COLUMN source TEXT NOT NULL DEFAULT 'youtube';
ALTER TABLE isp_videos ADD COLUMN source_id TEXT NOT NULL DEFAULT '';
ALTER TABLE isp_videos ADD COLUMN source_url TEXT NOT NULL DEFAULT '';
UPDATE isp_videos
SET
  source = COALESCE(NULLIF(TRIM(source), ''), 'youtube'),
  source_id = COALESCE(NULLIF(TRIM(source_id), ''), youtube_id, ''),
  source_url = COALESCE(NULLIF(TRIM(source_url), ''), NULLIF(youtube_url, ''), NULLIF(video_url, ''), '')
WHERE TRIM(COALESCE(source_id, '')) = '' OR TRIM(COALESCE(source_url, '')) = '';
CREATE INDEX IF NOT EXISTS idx_isp_videos_source ON isp_videos(source, source_id);
