-- migrate:up
ALTER TABLE courses
ADD COLUMN deleted_at DATETIME NULL;

-- migrate:down

ALTER TABLE courses
DROP COLUMN deleted_at;