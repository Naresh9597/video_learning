const { getHealthStatus } = require("../services/health.service");
async function getHealth(req, res) {
    const data= await getHealthStatus();
  res.status(200).json(data);
}

module.exports = { getHealth };