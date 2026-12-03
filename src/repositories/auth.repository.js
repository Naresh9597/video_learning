const pool = require("../config/database");

async function findUserByEmail(email) {
  const [rows] = await pool.query(
    "SELECT id, email, role, password_hash FROM users WHERE email = ?",
    [email]
  );

  return rows[0] || null;
}

async function createUser({ id, email, passwordHash, role }) {
  await pool.query(
    `INSERT INTO users (id, email, password_hash, role)
     VALUES (?, ?, ?, ?)`,
    [id, email, passwordHash, role]
  );

  return {
    id,
    email,
    role,
  };
}

module.exports = {
  findUserByEmail,
  createUser,
};