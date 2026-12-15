

require('dotenv').config();

const http = require('http');

const {
  register,
  videoJobsTotal,
  videoProcessingAttemptsFailed,
  videoRetriesTotal,
  videoDlqMessagesTotal,
  videoJobDuration,
} = require('../config/workerMetrics');

const {
  processVideoUploadedEvent,
} = require('../services/videoProcessing.service');

const { kafka, producer } = require('../config/kafka');
const logger = require('../config/logger');

let metricsServer;
const consumer = kafka.consumer({
  groupId: 'video-worker-group',
});

const ORIGINAL_TOPIC = 'video-uploaded';
const DLQ_TOPIC = 'video-uploaded.dlq';

const RETRY_DELAY_SCALE = Number(
  process.env.RETRY_DELAY_SCALE || 0.1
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

async function sleepWithHeartbeat(ms, heartbeat) {
  const endTime = Date.now() + ms;

  while (Date.now() < endTime) {
    const remaining = endTime - Date.now();

    await sleep(Math.min(5000, remaining));

    await heartbeat();
  }
}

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
  videoDlqMessagesTotal.inc({
  source_topic: sourceTopic,
});

  logger.error(
    {
      eventId,
      videoId: event?.videoId,
      sourceTopic,
      dlqTopic: DLQ_TOPIC,
      err: error,
    },
    'Message sent to dead-letter queue'
  );
}

async function publishRetry({
  eventId,
  event,
  sourceTopic,
  error,
}) {
  const retryTopic = NEXT_RETRY_TOPIC[sourceTopic];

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
  videoRetriesTotal.inc({
  source_topic: sourceTopic,
  retry_topic: retryTopic,
});

  logger.warn(
    {
      eventId,
      videoId: event.videoId,
      sourceTopic,
      retryTopic,
      retryCount: retryEvent.retryCount,
      err: error,
    },
    'Video processing retry scheduled'
  );
}

async function handleMessage({ topic, message, heartbeat }) {
  const rawValue = message.value?.toString();

  const eventId =
    message.headers?.eventId?.toString();

  let event;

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

  if (!eventId) {
    await publishToDlq({
      event,
      rawValue,
      sourceTopic: topic,
      error: new Error('Kafka message is missing eventId'),
    });

    return;
  }

  const retryConfig = RETRY_TOPICS[topic];

  if (retryConfig) {
    logger.info(
      {
        eventId,
        videoId: event.videoId,
        topic,
        delayMs: retryConfig.delayMs,
      },
      'Waiting before retry processing'
    );

    // await sleep(retryConfig.delayMs);
    await sleepWithHeartbeat(
    retryConfig.delayMs,
      heartbeat
);
  }

      const startTime = process.hrtime.bigint();

    try {
      const result = await processVideoUploadedEvent(
        eventId,
        event
      );

      const status = result?.status || 'success';

      videoJobsTotal.inc({
        result: status,
      });

      videoJobDuration.observe(
        {
          source_topic: topic,
          result: status,
        },
        Number(process.hrtime.bigint() - startTime) / 1e9
      );

    } catch (error) {
      videoProcessingAttemptsFailed.inc({
        source_topic: topic,
      });

      videoJobDuration.observe(
        {
          source_topic: topic,
          result: 'failed',
        },
        Number(process.hrtime.bigint() - startTime) / 1e9
      );

      logger.error(
        {
          eventId,
          videoId: event.videoId,
          topic,
          retryCount: Number(event.retryCount) || 0,
          err: error,
        },
        'Video event processing failed'
      );

      await publishRetry({
        eventId,
        event,
        sourceTopic: topic,
        error,
      });
    }
}

async function startMetricsServer() {
  const port = Number(
    process.env.WORKER_METRICS_PORT || 9101
  );

  metricsServer = http.createServer(async (req, res) => {
    if (req.method !== 'GET' || req.url !== '/metrics') {
      res.writeHead(404);
      return res.end('Not found');
    }

    try {
      res.setHeader('Content-Type', register.contentType);
      res.end(await register.metrics());
    } catch (error) {
      logger.error(
        { err: error },
        'Failed to expose worker metrics'
      );

      res.writeHead(500);
      res.end('Failed to collect metrics');
    }
  });

  await new Promise((resolve, reject) => {
    metricsServer.once('error', reject);

    metricsServer.listen(port, () => {
      metricsServer.removeListener('error', reject);
      logger.info(
        { port },
        'Worker metrics server started'
      );
      resolve();
    });
  });
}

async function startVideoWorker() {
  await startMetricsServer();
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

  logger.info(
    {
      groupId: 'video-worker-group',
      topics,
    },
    'Video worker connected and subscribed to Kafka'
  );

  await consumer.run({
    eachMessage: async ({ topic, message, heartbeat }) => {
      await handleMessage({ topic, message, heartbeat });
    },
  });
}

let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) {
    logger.warn('Video worker shutdown already in progress');
    return;
  }

  isShuttingDown = true;

  logger.info(
    { signal },
    'Video worker graceful shutdown started'
  );

  try {
    await consumer.stop();

    logger.info('Kafka consumer stopped');

    if (metricsServer?.listening) {
  await new Promise((resolve, reject) => {
    metricsServer.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });

  logger.info('Worker metrics server closed');
}

    await consumer.disconnect();

    logger.info('Kafka consumer disconnected');

    await producer.disconnect();

    logger.info('Kafka producer disconnected');

    logger.info('Video worker stopped successfully');

    process.exitCode = 0;
  } catch (error) {
    logger.error(
      { err: error, signal },
      'Video worker graceful shutdown failed'
    );

    process.exitCode = 1;
  }
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

startVideoWorker().catch((error) => {
  logger.fatal(
    { err: error },
    'Video worker startup failed'
  );

  process.exit(1);
});