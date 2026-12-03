-- migrate:up

CREATE TABLE users (
    id CHAR(36) PRIMARY KEY,
    role ENUM('STUDENT', 'INSTRUCTOR') NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- migrate:down

DROP TABLE users;