
-- migrate:up

ALTER TABLE videos
  ADD COLUMN original_filename VARCHAR(255) NULL,
  ADD COLUMN content_type VARCHAR(100) NULL,
  ADD COLUMN file_size_bytes BIGINT UNSIGNED NULL,
  ADD COLUMN upload_status ENUM('PENDING', 'UPLOADED', 'FAILED')
    NOT NULL DEFAULT 'UPLOADED';


-- migrate:down

ALTER TABLE videos
  DROP COLUMN original_filename,
  DROP COLUMN content_type,
  DROP COLUMN file_size_bytes,
  DROP COLUMN upload_status;
