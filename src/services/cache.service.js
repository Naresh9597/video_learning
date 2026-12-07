
const redisClient = require("../config/redis");

async function get(key) {
  try {
      // Redis is unavailable: treat it as a cache miss
  if (!redisClient.isReady) {
    return null;
  }
    const cachedData = await redisClient.get(key);

    if (!cachedData) {
      return null;
    }

    return JSON.parse(cachedData);
  } catch (error) {
    console.error("Redis GET failed:", error.message);
    return null;
  }
}

async function set(key, value, ttl=300) {
  try {

      // Redis is unavailable: treat it as a cache miss
  if (!redisClient.isReady) {
    return null;
  }
    await redisClient.set(key, value, {
      expiration: {
        type: "EX",
        value: ttl,
      }
    });
  } catch (error) {
    console.error("Redis SET failed:", error.message);
  }
}

async function del(key) {
  try {
      // Redis is unavailable: treat it as a cache miss
  if (!redisClient.isReady) {
    return null;
  }
    await redisClient.del(key);
  } catch (error) {
    console.error("Redis DELETE failed:", error.message);
  }
}

async function invalidateCourseListings() {
  try {
      // Redis is unavailable: treat it as a cache miss
  if (!redisClient.isReady) {
    return null;
  }
    for await (const key of redisClient.scanIterator({
      MATCH: "courses:published:*",
      COUNT: 100,
    })) {
      await redisClient.del(key);
    }

    console.log("Course listing cache invalidated");
  } catch (error) {
    console.error("Cache invalidation failed:", error.message);
  }
}

module.exports = { get, set, del,invalidateCourseListings };
