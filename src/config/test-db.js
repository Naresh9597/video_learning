const pool = require("./database");

console.log("pool established");
async function testConnection() {
  try {
    const connection = await pool.getConnection();

    console.log("MySQL connected successfully!");

    connection.release();
    await pool.end();
  } catch (error) {
    console.error("MySQL connection failed:", error.message);
    process.exitCode = 1;
  }
}

testConnection();