const { getHealthData } = require("../repositories/health.repository");

async function getHealthStatus() {
  const data = await getHealthData();

  return {
    success: true,
    message: "Video Learning Platform API is running",
    database: data.status,
  };
}

module.exports = { getHealthStatus };