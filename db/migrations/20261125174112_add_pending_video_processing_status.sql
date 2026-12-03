
-- migrate:up

ALTER TABLE videos
  MODIFY COLUMN processing_status
  ENUM('PENDING','UPLOADED','PROCESSING','READY','FAILED')
  NOT NULL DEFAULT 'PENDING';


-- migrate:down

UPDATE videos
SET processing_status = 'UPLOADED'
WHERE processing_status = 'PENDING';

ALTER TABLE videos
  MODIFY COLUMN processing_status
  ENUM('UPLOADED','PROCESSING','READY','FAILED')
  NOT NULL DEFAULT 'UPLOADED';
