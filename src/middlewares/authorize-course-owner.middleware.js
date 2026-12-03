const pool = require("../config/database");

async function authorizeCourseOwner(req, res, next) {
  const { courseId } = req.params;

  const [rows] = await pool.query(
    `SELECT instructor_id
     FROM courses
     WHERE id = ? AND deleted_at IS NULL`,
    [courseId]
  );

  if (rows.length === 0) {
    const error = new Error("Course not found");
    error.statusCode = 404;
    return next(error);
  }

  if (rows[0].instructor_id !== req.user.id) {
    const error = new Error("Course not found");
    error.statusCode = 404;
    return next(error);
  }

  next();
}

module.exports = { authorizeCourseOwner };