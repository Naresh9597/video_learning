
const pool = require("../config/database");

async function createOrder({ id, studentId, courseId }) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Check whether the course is available
    const [courses] = await connection.query(
      `SELECT id, price
       FROM courses
       WHERE id = ?
         AND status = 'PUBLISHED'
         AND deleted_at IS NULL
       FOR UPDATE`,
      [courseId]
    );

    if (courses.length === 0) {
      const error = new Error("Course not found or unavailable");
      error.statusCode = 404;
      throw error;
    }

    const course = courses[0];

    // 2. Check whether the student is already enrolled
    const [enrollments] = await connection.query(
      `SELECT id
       FROM enrollments
       WHERE student_id = ?
         AND course_id = ?`,
      [studentId, courseId]
    );

    if (enrollments.length > 0) {
      const error = new Error("You are already enrolled in this course");
      error.statusCode = 409;
      throw error;
    }

        // Check whether a pending order already exists
    const [existingOrders] = await connection.query(
    `SELECT id, student_id, course_id, amount,
            currency, status, created_at
    FROM orders
    WHERE student_id = ?
        AND course_id = ?
        AND status = 'PENDING'
    LIMIT 1`,
    [studentId, courseId]
    );

    // Return the existing order instead of creating another one
    if (existingOrders.length > 0) {
    await connection.commit();
    return existingOrders[0];
    }

    // 3. Create order using the actual course price
    await connection.query(
      `INSERT INTO orders
       (id, student_id, course_id, amount)
       VALUES (?, ?, ?, ?)`,
      [id, studentId, courseId, course.price]
    );

    // 4. Fetch the newly created order
    const [orders] = await connection.query(
      `SELECT id, student_id, course_id, amount,
              currency, status, created_at
       FROM orders
       WHERE id = ?`,
      [id]
    );

    await connection.commit();

    return orders[0];

  } catch (error) {
    await connection.rollback();
    throw error;

  } finally {
    connection.release();
  }
}


async function findOrderById({ orderId, studentId }) {
  const [rows] = await pool.query(
    `SELECT
       id,
       student_id,
       course_id,
       amount,
       currency,
       status,
       created_at
     FROM orders
     WHERE id = ?
       AND student_id = ?
     LIMIT 1`,
    [orderId, studentId]
  );

  return rows[0] || null;
}

async function listStudentOrders({
  studentId,
  limit,
  offset,
  status,
  order
}) {
  let query = `
    SELECT id, student_id, course_id, amount, currency, status, created_at
    FROM orders
    WHERE student_id = ?
  `;

  const params = [studentId];

  if (status) {
    query += ` AND status = ?`;
    params.push(status);
  }

  // order is validated before reaching the repository
  const sortOrder = order === "ASC" ? "ASC" : "DESC";

  query += `
    ORDER BY created_at ${sortOrder}, id DESC
    LIMIT ? OFFSET ?
  `;

  params.push(limit, offset);

  const [rows] = await pool.query(query, params);

  return rows;
}

async function countStudentOrders({ studentId, status }) {
  let query = `
    SELECT COUNT(*) AS total
    FROM orders
    WHERE student_id = ?
  `;

  const params = [studentId];

  if (status) {
    query += ` AND status = ?`;
    params.push(status);
  }

  const [rows] = await pool.query(query, params);

  return Number(rows[0].total);
}

async function cancelPendingOrder({ orderId, studentId }) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, student_id, course_id, amount, currency, status, created_at
       FROM orders
       WHERE id = ? AND student_id = ?
       FOR UPDATE`,
      [orderId, studentId]
    );

    // Order doesn't exist or doesn't belong to this student
    if (rows.length === 0) {
      await connection.commit();
      return null;
    }

    const order = rows[0];

    // Only pending orders can be cancelled
    if (order.status !== "PENDING") {
      await connection.commit();

      return {
        cancelled: false,
        order
      };
    }

    await connection.query(
      `UPDATE orders
       SET status = 'CANCELLED'
       WHERE id = ?`,
      [orderId]
    );

    const [updatedRows] = await connection.query(
      `SELECT id, student_id, course_id, amount, currency, status, created_at
       FROM orders
       WHERE id = ?`,
      [orderId]
    );

    await connection.commit();

    return {
      cancelled: true,
      order: updatedRows[0]
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function findOrderForWebhook(connection, orderId) {
  const [rows] = await connection.query(
    `SELECT id, student_id, course_id, amount, currency, status
     FROM orders
     WHERE id = ?
     FOR UPDATE`,
    [orderId]
  );

  return rows[0] || null;
}

async function markOrderPaid(connection, orderId) {
  await connection.query(
    `UPDATE orders
     SET status = 'PAID'
     WHERE id = ?`,
    [orderId]
  );
}

module.exports = { createOrder,findOrderById,listStudentOrders,countStudentOrders,cancelPendingOrder,markOrderPaid,findOrderForWebhook };
