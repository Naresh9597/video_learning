-- migrate:up

CREATE TABLE processed_messages (
    message_id VARCHAR(255) NOT NULL,
    consumer_name VARCHAR(100) NOT NULL,
    processed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (message_id, consumer_name)
);

-- migrate:down

DROP TABLE processed_messages;