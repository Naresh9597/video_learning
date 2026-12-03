-- migrate:up

CREATE INDEX idx_outbox_status_created
ON outbox_events(status, created_at);

CREATE INDEX idx_orders_student_created
ON orders(student_id, created_at);


-- migrate:down

DROP INDEX idx_outbox_status_created ON outbox_events;

DROP INDEX idx_orders_student_created ON orders;