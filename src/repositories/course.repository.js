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

async function listPublishedCourses({
  limit,
  offset,
  minPrice,
  maxPrice,
  sortBy,
  order,
}) {
  const allowedSortColumns = {
    price: "price",
    created_at: "created_at",
  };

  const sortColumn = allowedSortColumns[sortBy];
  const sortOrder = order === "asc" ? "ASC" : "DESC";

  let query = `
    SELECT id, instructor_id, title, description, price, status, created_at
    FROM courses
    WHERE status = 'PUBLISHED'
      AND deleted_at IS NULL
  `;

  const params = [];

  if (minPrice !== undefined) {
    query += " AND price >= ?";
    params.push(minPrice);
  }

  if (maxPrice !== undefined) {
    query += " AND price <= ?";
    params.push(maxPrice);
  }

  query += ` ORDER BY ${sortColumn} ${sortOrder}, id ASC LIMIT ? OFFSET ?`;

  params.push(limit, offset);

  const [rows] = await pool.query(query, params);

  return rows;
}

async function countPublishedCourses({ minPrice, maxPrice }) {
  let query = `
    SELECT COUNT(*) AS total
    FROM courses
    WHERE status = 'PUBLISHED'
      AND deleted_at IS NULL
  `;

  const params = [];

  if (minPrice !== undefined) {
    query += " AND price >= ?";
    params.push(minPrice);
  }

  if (maxPrice !== undefined) {
    query += " AND price <= ?";
    params.push(maxPrice);
  }

  const [rows] = await pool.query(query, params);

  return Number(rows[0].total);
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
  createCourse,findCourseById,updateCourse,softDeleteCourse,publishCourse,listPublishedCourses,countPublishedCourses
};