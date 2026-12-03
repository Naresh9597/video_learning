-- migrate:up

CREATE TABLE orders (
    id CHAR(36) PRIMARY KEY,
    student_id CHAR(36) NOT NULL,
    course_id CHAR(36) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'INR',
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_orders_student
        FOREIGN KEY (student_id)
        REFERENCES users(id),

    CONSTRAINT fk_orders_course
        FOREIGN KEY (course_id)
        REFERENCES courses(id)
);

-- migrate:down

DROP TABLE orders;