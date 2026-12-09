const dotenv = require("dotenv");
dotenv.config();

const app = require("./app");
const pool = require("./config/database");
const redisClient = require("./config/redis");
const logger = require("./config/logger");

const port = process.env.PORT || 5000;

let server;
let isShuttingDown = false;

async function startServer() {
  try {
    await redisClient.connect();

    logger.info("Redis connected successfully");

    server = app.listen(port, () => {
      logger.info(
        { port },
        "Server is running successfully"
      );
    });
  } catch (error) {
    logger.fatal(
      { err: error },
      "Application startup failed"
    );

    if (redisClient.isOpen) {
      await redisClient.quit();
    }

    await pool.end();
    process.exit(1);
  }
}

async function gracefulShutdown(signal) {
  if (isShuttingDown) return;

  isShuttingDown = true;

  logger.info(
    { signal },
    "Application graceful shutdown started"
  );

  const timeout = setTimeout(() => {
    logger.fatal("Application shutdown timed out");
    process.exit(1);
  }, 10000);

  let shutdownFailed = false;

  try {
    if (server?.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });

      logger.info("HTTP server closed");
    } else {
      logger.info("HTTP server was already stopped");
    }
  } catch (error) {
    shutdownFailed = true;

    logger.error(
      { err: error },
      "HTTP server shutdown failed"
    );
  }

  try {
    if (redisClient.isOpen) {
      await redisClient.quit();
      logger.info("Redis connection closed");
    }
  } catch (error) {
    shutdownFailed = true;

    logger.error(
      { err: error },
      "Redis shutdown failed"
    );
  }

  try {
    await pool.end();
    logger.info("MySQL pool closed");
  } catch (error) {
    shutdownFailed = true;

    logger.error(
      { err: error },
      "MySQL shutdown failed"
    );
  }

  clearTimeout(timeout);

  logger.info(
    { shutdownFailed },
    "Application shutdown completed"
  );

  process.exit(shutdownFailed ? 1 : 0);
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));

startServer();