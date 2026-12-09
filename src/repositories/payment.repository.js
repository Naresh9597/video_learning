
const pool = require("../config/database");

async function findOrderForCheckout({ orderId, studentId }) {
  const [rows] = await pool.query(
    `SELECT
       o.id,
       o.student_id,
       o.course_id,
       o.amount,
       o.currency,
       o.status,
       c.title AS course_title
     FROM orders o
     INNER JOIN courses c ON c.id = o.course_id
     WHERE o.id = ? AND o.student_id = ?
     LIMIT 1`,
    [orderId, studentId]
  );

  return rows[0] || null;
}

async function findLatestPendingStripePayment(orderId) {
  const [rows] = await pool.query(
    `SELECT id, order_id, provider_payment_id, status, amount
     FROM payments
     WHERE order_id = ?
       AND provider = 'STRIPE'
       AND status = 'PENDING'
       AND provider_payment_id IS NOT NULL
     ORDER BY created_at DESC
     LIMIT 1`,
    [orderId]
  );

  return rows[0] || null;
}

async function createStripePayment({
  paymentId,
  orderId,
  sessionId,
  amount
}) {
  await pool.query(
    `INSERT INTO payments
       (id, order_id, provider, provider_payment_id, status, amount)
     VALUES (?, ?, 'STRIPE', ?, 'PENDING', ?)`,
    [paymentId, orderId, sessionId, amount]
  );
}

async function findStripePaymentForUpdate(connection, sessionId) {
  const [rows] = await connection.query(
    `SELECT id, order_id, provider_payment_id, status, amount
     FROM payments
     WHERE provider = 'STRIPE'
       AND provider_payment_id = ?
     FOR UPDATE`,
    [sessionId]
  );

  return rows[0] || null;
}

async function markStripePaymentPaid(connection, paymentId) {
  await connection.query(
    `UPDATE payments
     SET status = 'PAID'
     WHERE id = ?`,
    [paymentId]
  );
}

async function markStripePaymentFailed(connection, paymentId) {
  await connection.query(
    `UPDATE payments
     SET status = 'FAILED'
     WHERE id = ? AND status = 'PENDING'`,
    [paymentId]
  );
}

module.exports = {
  findOrderForCheckout,
  findLatestPendingStripePayment,
  createStripePayment,
  markStripePaymentPaid,
  markStripePaymentFailed,
  findStripePaymentForUpdate
};
