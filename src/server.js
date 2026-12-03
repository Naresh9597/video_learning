
const dotenv=require("dotenv");
dotenv.config();

const app=require("./app");
const pool = require("./config/database.js");
const port=process.env.PORT || 5000;

const server=app.listen(port,()=>{
    console.log(`server is running successfully ${port}`)
});

let isShuttingDown = false;

function gracefulShutdown(signal) {
  if (isShuttingDown) return;

  isShuttingDown = true;

  console.log(`${signal} received. Shutting down...`);

  const timeout = setTimeout(() => {
    console.error("Shutdown timed out!");
    process.exit(1);
  }, 10000);

  server.close(async (error) => {
    if (error) {
      console.error("HTTP server shutdown failed:", error);
      clearTimeout(timeout);
      process.exit(1);
      return;
    }

    console.log("HTTP server closed");

    try {
      await pool.end();

      console.log("MySQL pool closed");

      clearTimeout(timeout);
      process.exit(0);
    } catch (error) {
      console.error("MySQL shutdown failed:", error);

      clearTimeout(timeout);
      process.exit(1);
    }
  });
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));