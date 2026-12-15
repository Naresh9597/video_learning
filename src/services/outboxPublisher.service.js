const {
  getPendingOutboxEvents,
  markOutboxEventPublished,
} = require('../repositories/outbox.repository');

const { producer } = require('../config/kafka');
const logger = require('../config/logger');

async function publishPendingEvents() {
  const events = await getPendingOutboxEvents();

  logger.info(
    { batchSize: events.length },
    'Publishing outbox event batch'
  );

  if (events.length === 0) {
    return;
  }

const messages = events.map((event) => {
  const payload =
    typeof event.payload === 'string'
      ? JSON.parse(event.payload)
      : event.payload;

  const headers = {
    eventId: String(event.id),
    eventType: event.event_type,
  };

  if (payload?.traceId) {
    headers.traceId = String(payload.traceId);
  }

  return {
    key: event.aggregate_id,
    value:
      typeof event.payload === 'string'
        ? event.payload
        : JSON.stringify(event.payload),
    headers,
  };
});

  await producer.send({
    topic: 'video-uploaded',
    messages,
  });

  for (const event of events) {
    await markOutboxEventPublished(event.id);

    logger.info(
      {
        eventId: event.id,
        eventType: event.event_type,
      },
      'Outbox event marked as published'
    );
  }
}

module.exports = {
  publishPendingEvents,
};