-- migrate:up
ALTER TABLE videos
ADD COLUMN processing_started_at TIMESTAMP NULL DEFAULT NULL;

-- migrate:down
ALTER TABLE videos
DROP COLUMN processing_started_at;