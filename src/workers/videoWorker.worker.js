
require('dotenv').config();

const {
  processVideoUploadedEvent,
} = require('../services/videoProcessing.service');

const { kafka, producer } = require('../config/kafka');

const consumer = kafka.consumer({
  groupId: 'video-worker-group',
});

const ORIGINAL_TOPIC = 'video-uploaded';
const DLQ_TOPIC = 'video-uploaded.dlq';


const RETRY_DELAY_SCALE = Number(
  process.env.RETRY_DELAY_SCALE || 1
);

const RETRY_TOPICS = {
  'video-uploaded.retry-5s': {
    delayMs: 5 * 1000 * RETRY_DELAY_SCALE,
    nextTopic: 'video-uploaded.retry-30s',
  },
  'video-uploaded.retry-30s': {
    delayMs: 30 * 1000 * RETRY_DELAY_SCALE,
    nextTopic: 'video-uploaded.retry-2m',
  },
  'video-uploaded.retry-2m': {
    delayMs: 2 * 60 * 1000 * RETRY_DELAY_SCALE,
    nextTopic: null,
  },
};


const NEXT_RETRY_TOPIC = {
  [ORIGINAL_TOPIC]: 'video-uploaded.retry-5s',
  'video-uploaded.retry-5s': 'video-uploaded.retry-30s',
  'video-uploaded.retry-30s': 'video-uploaded.retry-2m',
  'video-uploaded.retry-2m': null,
};

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function publishToDlq({
  eventId,
  event,
  rawValue,
  sourceTopic,
  error,
}) {
  const dlqMessage = {
    event,
    rawMessage: event ? undefined : rawValue,
    sourceTopic,
    eventId: eventId || null,
    lastError: error.message,
    failedAt: new Date().toISOString(),
  };

  const headers = {
    sourceTopic,
    errorMessage: error.message,
  };

  if (eventId) {
    headers.eventId = eventId;
  }

  await producer.send({
    topic: DLQ_TOPIC,
    messages: [
      {
        key: event?.videoId || eventId || null,
        value: JSON.stringify(dlqMessage),
        headers,
      },
    ],
  });

  console.error(
    `Message sent to DLQ from ${sourceTopic}:`,
    error.message
  );
}

async function publishRetry({
  eventId,
  event,
  sourceTopic,
  error,
}) {
  const retryTopic = NEXT_RETRY_TOPIC[sourceTopic];

  // No retry topic remains. Send the event to the DLQ.
  if (!retryTopic) {
    await publishToDlq({
      eventId,
      event,
      sourceTopic,
      error,
    });

    return;
  }

  const retryEvent = {
    ...event,
    retryCount: (Number(event.retryCount) || 0) + 1,
    lastError: error.message,
  };

  const headers = {
    eventId,
  };

  if (event.traceId) {
    headers.traceId = event.traceId;
  }

  await producer.send({
    topic: retryTopic,
    messages: [
      {
        key: event.videoId,
        value: JSON.stringify(retryEvent),
        headers,
      },
    ],
  });

  console.log(
    `Retry scheduled: ${eventId} -> ${retryTopic}`
  );
}

async function handleMessage({ topic, message }) {
  const rawValue = message.value?.toString();

  const eventId =
    message.headers?.eventId?.toString();

  let event;

  // Invalid JSON cannot be processed. Send it to DLQ.
  try {
    event = JSON.parse(rawValue);
  } catch (error) {
    await publishToDlq({
      eventId,
      rawValue,
      sourceTopic: topic,
      error: new Error(`Invalid JSON: ${error.message}`),
    });

    return;
  }

  // A missing eventId is also a non-retryable message.
  if (!eventId) {
    await publishToDlq({
      event,
      rawValue,
      sourceTopic: topic,
      error: new Error('Kafka message is missing eventId'),
    });

    return;
  }

  // Retry topics wait before processing.
  const retryConfig = RETRY_TOPICS[topic];

  if (retryConfig) {
    console.log(
      `Waiting ${retryConfig.delayMs / 1000}s before retry: ${eventId}`
    );

    await sleep(retryConfig.delayMs);
  }

  try {
    await processVideoUploadedEvent(eventId, event);
  } catch (error) {
    console.error(
      `Processing failed for event ${eventId}:`,
      error.message
    );

    // Publish retry or DLQ before this handler completes.
    // If publishing fails, throw so Kafka can redeliver
    // the original message.
    await publishRetry({
      eventId,
      event,
      sourceTopic: topic,
      error,
    });
  }
}

async function startVideoWorker() {
  await producer.connect();
  await consumer.connect();

  const topics = [
    ORIGINAL_TOPIC,
    ...Object.keys(RETRY_TOPICS),
  ];

  for (const topic of topics) {
    await consumer.subscribe({
      topic,
      fromBeginning: false,
    });
  }

  console.log('Video Worker connected to Kafka');
  console.log('Subscribed topics:', topics);

  await consumer.run({
    eachMessage: async ({ topic, message }) => {
      await handleMessage({ topic, message });
    },
  });
}


let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) {
    console.log('Shutdown already in progress...');
    return;
  }

  isShuttingDown = true;

  console.log(`Received ${signal}. Shutting down Video Worker...`);

  try {
    // Stop fetching new messages and wait for active handlers.
    await consumer.stop();

    console.log('Kafka consumer stopped');

    await consumer.disconnect();
    console.log('Kafka consumer disconnected');

    await producer.disconnect();
    console.log('Kafka producer disconnected');

    console.log('Video Worker stopped successfully');

    process.exitCode = 0;
  } catch (error) {
    console.error('Graceful shutdown failed:', error);
    process.exitCode = 1;
  }
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));


process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

startVideoWorker().catch((error) => {
  console.error('Video Worker failed:', error);
  process.exit(1);
});
