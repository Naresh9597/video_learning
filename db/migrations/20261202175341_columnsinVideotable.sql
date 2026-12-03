-- migrate:up
ALTER TABLE videos
  ADD COLUMN width INT NULL,
  ADD COLUMN height INT NULL,
  ADD COLUMN codec VARCHAR(50) NULL,
  ADD COLUMN processed_object_key VARCHAR(500) NULL,
  ADD COLUMN thumbnail_object_key VARCHAR(500) NULL;

-- migrate:down
ALTER TABLE videos
  DROP COLUMN thumbnail_object_key,
  DROP COLUMN processed_object_key,
  DROP COLUMN codec,
  DROP COLUMN height,
  DROP COLUMN width;