// require("dotenv").config();

// const redisClient = require("./redis");

// async function testRedis() {
//   try {
//     await redisClient.connect();

//     await redisClient.set("backend_test", "Redis connected from Node.js");

//     const result = await redisClient.get("backend_test");

//     console.log("Redis response:", result);
//   } catch (error) {
//     console.error("Redis test failed:", error);
//   } finally {
//     if (redisClient.isOpen) {
//       await redisClient.quit();
//     }
//   }
// }

// testRedis();

require("dotenv").config();

const redisClient = require("./redis");
const cacheService = require("../services/cache.service");

async function testCache() {
  try {
    await redisClient.connect();

    const sample = {
      courses: [{ id: "123", title: "Backend Development" }],
      pagination: { page: 1, limit: 10 },
    };

    await cacheService.set("test:courses", sample);

    const result = await cacheService.get("test:courses");

    console.log("Cached result:", result);

    await cacheService.del("test:courses");

    console.log("Cache test completed");
  } finally {
    if (redisClient.isOpen) {
      await redisClient.quit();
    }
  }
}

testCache().catch(console.error);