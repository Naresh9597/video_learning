const pool = require("../config/database");

async function insertWebhookEvent({
  id,
  providerEventId,
  eventType
}) {
  const [result] = await pool.execute(
    `INSERT INTO webhook_events (
      id,
      provider_event_id,
      event_type,
      processing_status
    )
    VALUES (?, ?, ?, 'RECEIVED')`,
    [id, providerEventId, eventType]
  );

  return result;
}

async function findByProviderEventId(providerEventId) {
  const [rows] = await pool.execute(
    `SELECT id, provider_event_id, event_type, processing_status
     FROM webhook_events
     WHERE provider_event_id = ?
     LIMIT 1`,
    [providerEventId]
  );

  return rows[0] || null;
}

async function findByProviderEventIdForUpdate(
  connection,
  providerEventId
) {
  const [rows] = await connection.query(
    `SELECT id, provider_event_id, event_type, processing_status
     FROM webhook_events
     WHERE provider_event_id = ?
     FOR UPDATE`,
    [providerEventId]
  );

  return rows[0] || null;
}

async function markWebhookEventProcessed(connection, eventId) {
  await connection.query(
    `UPDATE webhook_events
     SET processing_status = 'PROCESSED',
         processed_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [eventId]
  );
}

async function markWebhookEventFailed(connection, eventId) {
  await connection.query(
    `UPDATE webhook_events
     SET processing_status = 'FAILED',
         processed_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [eventId]
  );
}


module.exports = {
  insertWebhookEvent,
  findByProviderEventId,
  markWebhookEventFailed,
  markWebhookEventProcessed,
  findByProviderEventIdForUpdate
};