
const pool = require('../config/database');

async function getPendingOutboxEvents() {
  const [rows] = await pool.query(
    `SELECT
       id,
       aggregate_id,
       event_type,
       payload,
       created_at
     FROM outbox_events
     WHERE status = ?
     ORDER BY created_at ASC
     LIMIT 10`,
    ['PENDING']
  );

  return rows;
}

async function markOutboxEventPublished(eventId) {
  const [result] = await pool.query(
    `UPDATE outbox_events
     SET status = ?
     WHERE id = ?
       AND status = ?`,
    ['PUBLISHED', eventId, 'PENDING']
  );

  return result.affectedRows;
}

module.exports = {
  getPendingOutboxEvents,
  markOutboxEventPublished,
};
