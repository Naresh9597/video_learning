require("dotenv").config();

const { producer } = require("../config/kafka");
const pool = require("../config/database");
const logger = require("../config/logger");

const {
  publishPendingEvents,
} = require("../services/outboxPublisher.service");

let stopping = false;

async function startPublisher() {
  await producer.connect();

  logger.info("Outbox publisher worker started");

  while (!stopping) {
    try {
      logger.debug("Outbox publisher polling");

      await publishPendingEvents();
    } catch (error) {
      logger.error(
        { err: error },
        "Outbox publisher failed to publish events"
      );
    }

    // Poll every 10 seconds (existing behavior).
    if (!stopping) {
      await new Promise((resolve) =>
        setTimeout(resolve, 10000)
      );
    }
  }

  await producer.disconnect();
  await pool.end();

  logger.info("Outbox publisher worker stopped");
}

process.on("SIGINT", () => {
  stopping = true;
});

process.on("SIGTERM", () => {
  stopping = true;
});

startPublisher().catch((error) => {
  logger.fatal(
    { err: error },
    "Outbox publisher worker failed to start"
  );

  process.exitCode = 1;
});