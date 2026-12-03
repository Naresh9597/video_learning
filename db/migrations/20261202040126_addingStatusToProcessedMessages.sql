-- migrate:up
ALTER TABLE processed_messages
ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'PROCESSING';

-- Existing records from the old implementation
-- are treated as already handled.
UPDATE processed_messages
SET status = 'COMPLETED';

-- migrate:down
ALTER TABLE processed_messages
DROP COLUMN status;