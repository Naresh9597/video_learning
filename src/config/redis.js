const { createClient } = require("redis");
const logger = require("./logger");

const redisClient = createClient({
  url: process.env.REDIS_URL || "redis://127.0.0.1:6379",
  disableOfflineQueue: true,
});

redisClient.on("error", (error) => {
  logger.error(
    { err: error },
    "Redis connection error"
  );
});

module.exports = redisClient;