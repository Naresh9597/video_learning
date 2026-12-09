async function createEnrollmentIfNotExists(
  connection,
  { id, studentId, courseId, orderId }
) {
  await connection.query(
    `INSERT INTO enrollments
       (id, student_id, course_id, order_id)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE id = id`,
    [id, studentId, courseId, orderId]
  );
}

module.exports = {
  createEnrollmentIfNotExists
};