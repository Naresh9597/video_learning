-- migrate:up

CREATE TABLE videos (
    id CHAR(36) PRIMARY KEY,
    course_id CHAR(36) NOT NULL,
    object_key VARCHAR(500) NOT NULL,
    processing_status ENUM(
        'UPLOADED',
        'PROCESSING',
        'READY',
        'FAILED'
    ) NOT NULL DEFAULT 'UPLOADED',
    duration_sec INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_videos_course
        FOREIGN KEY (course_id)
        REFERENCES courses(id)
);

-- migrate:down

DROP TABLE videos;