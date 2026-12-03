-- migrate:up

CREATE TABLE payments (
    id CHAR(36) PRIMARY KEY,
    order_id CHAR(36) NOT NULL,
    provider VARCHAR(50) NOT NULL DEFAULT 'STRIPE',
    provider_payment_id VARCHAR(255),
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    amount DECIMAL(10,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_payments_order
        FOREIGN KEY (order_id)
        REFERENCES orders(id),

    CONSTRAINT uq_provider_payment
        UNIQUE (provider, provider_payment_id)
);

-- migrate:down

DROP TABLE payments;