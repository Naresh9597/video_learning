
require('dotenv').config();

const { producer } = require('../config/kafka');
const pool = require('../config/database');
const logger = require('../config/logger');

const {
  publishPendingEvents,
} = require('../services/outboxPublisher.service');

const POLL_INTERVAL_MS = 10000;

let stopping = false;
let isShuttingDown = false;
let pollTimer = null;
let resolvePollDelay = null;

function waitForNextPoll() {
  return new Promise((resolve) => {
    resolvePollDelay = resolve;

    pollTimer = setTimeout(() => {
      pollTimer = null;
      resolvePollDelay = null;
      resolve();
    }, POLL_INTERVAL_MS);
  });
}

async function startPublisher() {
  await producer.connect();

  logger.info('Outbox publisher worker started');

  while (!stopping) {
    try {
      logger.debug('Outbox publisher polling');

      await publishPendingEvents();
    } catch (error) {
      logger.error(
        { err: error },
        'Outbox publisher failed to publish events'
      );
    }

    if (!stopping) {
      await waitForNextPoll();
    }
  }

  logger.info('Outbox publisher polling stopped');

  logger.info('Disconnecting Kafka producer');

  await producer.disconnect();

  logger.info('Kafka producer disconnected');

  logger.info('Closing MySQL connection pool');

  await pool.end();

  logger.info('MySQL connection pool closed');

  logger.info('Outbox publisher worker stopped successfully');
}

// --------------------------------------------------
// GRACEFUL SHUTDOWN
// --------------------------------------------------

async function shutdown(signal) {
  if (isShuttingDown) {
    logger.warn(
      { signal },
      'Outbox publisher shutdown already in progress'
    );
    return;
  }

  isShuttingDown = true;
  stopping = true;

  logger.info(
    { signal },
    'Outbox publisher graceful shutdown started'
  );

  // Interrupt the polling delay immediately.
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = null;

    if (resolvePollDelay) {
      resolvePollDelay();
      resolvePollDelay = null;
    }
  }

  // startPublisher() will finish the current publish operation
  // and then disconnect Kafka and MySQL.
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

// --------------------------------------------------
// APPLICATION STARTUP
// --------------------------------------------------

startPublisher().catch((error) => {
  logger.fatal(
    { err: error },
    'Outbox publisher worker failed'
  );

  process.exitCode = 1;
});
