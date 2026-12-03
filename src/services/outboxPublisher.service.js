
const {
  getPendingOutboxEvents,
  markOutboxEventPublished,
} = require('../repositories/outbox.repository');

const { producer } = require('../config/kafka');

async function publishPendingEvents() {
  const events = await getPendingOutboxEvents();

  if (events.length === 0) {
    console.log(`Publishing batch of ${events.length} events`);
    return;
  }

  console.log(`Publishing batch of ${events.length} events`);

  const messages = events.map((event) => ({
    key: event.aggregate_id,
    value:
      typeof event.payload === 'string'
        ? event.payload
        : JSON.stringify(event.payload),
    headers: {
      eventId: event.id,
      eventType: event.event_type,
    },
  }));

  // Send all events in one Kafka request
  await producer.send({
    topic: 'video-uploaded',
    messages,
  });

  // Kafka acknowledged the batch.
  // Now update each event in MySQL.
  for (const event of events) {
    await markOutboxEventPublished(event.id);

    console.log(`Event ${event.id} marked PUBLISHED`);
  }
}

module.exports = {
  publishPendingEvents,
};
