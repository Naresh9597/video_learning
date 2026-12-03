const pool = require("../config/database");

async function createCourse({
  id,
  instructorId,
  title,
  description,
  price,
}) 
{
  await pool.query(
    `INSERT INTO courses
      (id, instructor_id, title, description, price)
     VALUES (?, ?, ?, ?, ?)`,
    [id, instructorId, title, description, price]
  );

  return {
    id,
    instructor_id: instructorId,
    title,
    description,
    price,
    status: "DRAFT",
  };
}

async function findCourseById(courseId) {
  const [rows] = await pool.query(
    "SELECT * FROM courses WHERE id = ? AND deleted_at IS NULL",
    [courseId]
  );

  return rows[0] || null;
}

async function updateCourse(courseId, { title, description, price }) {
  await pool.query(
    `UPDATE courses
     SET title = ?, description = ?, price = ?
     WHERE id = ? AND deleted_at IS NULL`,
    [title, description, price, courseId]
  );

  return findCourseById(courseId);
}

async function softDeleteCourse(courseId) {
  const [result] = await pool.query(
    `UPDATE courses
     SET deleted_at = CURRENT_TIMESTAMP
     WHERE id = ? AND deleted_at IS NULL`,
    [courseId]
  );

  return result.affectedRows > 0;
}

async function publishCourse(courseId)
{
    const [result]= await pool.query(`UPDATE courses set status="PUBLISHED" where id=? AND status="DRAFT" AND deleted_at is null`,[courseId]);
    return result.affectedRows > 0;
}

module.exports = {
  createCourse,findCourseById,updateCourse,softDeleteCourse,publishCourse
};