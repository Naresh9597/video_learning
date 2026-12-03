-- migrate:up

CREATE TABLE webhook_events (
    id CHAR(36) PRIMARY KEY,
    provider_event_id VARCHAR(255) NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    processing_status VARCHAR(30) NOT NULL DEFAULT 'RECEIVED',
    received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    processed_at TIMESTAMP NULL,

    CONSTRAINT uq_provider_event
        UNIQUE (provider_event_id)
);

-- migrate:down

DROP TABLE webhook_events;