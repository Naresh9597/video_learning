const pool = require("../config/database.js");
async function getHealthData() {
    const [rows] = await pool.query("SELECT 1 AS status");

  return rows[0];
}

module.exports = { getHealthData };