
const dotenv = require("dotenv");
dotenv.config();

const http = require("http");
const { initializeSocket } = require("./config/socket");

const app = require("./app");
const pool = require("./config/database");
const redisClient = require("./config/redis");

const port = process.env.PORT || 5000;

let server;
let isShuttingDown = false;

async function startServer() {
  try {
    await redisClient.connect();
    console.log("Redis connected successfully");

    server = app.listen(port, () => {
      console.log(`Server is running successfully on ${port}`);
    });

//     server = http.createServer(app);

// initializeSocket(server);

// server.listen(port, () => {
//   console.log(`Server is running successfully on ${port}`);
// });
  } catch (error) {
    console.error("Application startup failed:", error);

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
  console.log(`${signal} received. Shutting down...`);

  const timeout = setTimeout(() => {
    console.error("Shutdown timed out!");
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

      console.log("HTTP server closed");
    } else {
      console.log("HTTP server was already stopped");
    }
  } catch (error) {
    shutdownFailed = true;
    console.error("HTTP server shutdown failed:", error);
  }

  try {
    if (redisClient.isOpen) {
      await redisClient.quit();
      console.log("Redis connection closed");
    }
  } catch (error) {
    shutdownFailed = true;
    console.error("Redis shutdown failed:", error);
  }

  try {
    await pool.end();
    console.log("MySQL pool closed");
  } catch (error) {
    shutdownFailed = true;
    console.error("MySQL shutdown failed:", error);
  }

  clearTimeout(timeout);
  process.exit(shutdownFailed ? 1 : 0);
}


process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));

startServer();
