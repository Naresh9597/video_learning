const redisClient = require("../config/redis");
const logger = require("../config/logger");

async function get(key) {
  try {
    if (!redisClient.isReady) {
      return null;
    }

    const cachedData = await redisClient.get(key);

    if (!cachedData) {
      return null;
    }

    return JSON.parse(cachedData);
  } catch (error) {
    logger.error(
      { err: error, cacheKey: key },
      "Redis GET failed"
    );

    return null;
  }
}

async function set(key, value, ttl = 300) {
  try {
    if (!redisClient.isReady) {
      return null;
    }

    await redisClient.set(key, value, {
      expiration: {
        type: "EX",
        value: ttl,
      },
    });
  } catch (error) {
    logger.error(
      { err: error, cacheKey: key },
      "Redis SET failed"
    );
  }
}

async function del(key) {
  try {
    if (!redisClient.isReady) {
      return null;
    }

    await redisClient.del(key);
  } catch (error) {
    logger.error(
      { err: error, cacheKey: key },
      "Redis DELETE failed"
    );
  }
}

async function invalidateCourseListings() {
  try {
    if (!redisClient.isReady) {
      return null;
    }

    let deletedCount = 0;

    for await (const key of redisClient.scanIterator({
      MATCH: "courses:published:*",
      COUNT: 100,
    })) {
      await redisClient.del(key);
      deletedCount++;
    }

    logger.info(
      { deletedCount },
      "Course listing cache invalidated"
    );
  } catch (error) {
    logger.error(
      { err: error },
      "Cache invalidation failed"
    );
  }
}

module.exports = {
  get,
  set,
  del,
  invalidateCourseListings,
};