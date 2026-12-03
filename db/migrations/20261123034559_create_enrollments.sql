-- migrate:up

CREATE TABLE enrollments (
    id CHAR(36) PRIMARY KEY,
    student_id CHAR(36) NOT NULL,
    course_id CHAR(36) NOT NULL,
    order_id CHAR(36) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_enrollments_student
        FOREIGN KEY (student_id)
        REFERENCES users(id),

    CONSTRAINT fk_enrollments_course
        FOREIGN KEY (course_id)
        REFERENCES courses(id),

    CONSTRAINT fk_enrollments_order
        FOREIGN KEY (order_id)
        REFERENCES orders(id),

    CONSTRAINT uq_student_course
        UNIQUE (student_id, course_id)
);

-- migrate:down

DROP TABLE enrollments;