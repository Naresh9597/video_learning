const pool = require("../config/database");

async function createRefreshToken({
  id,
  userId,
  tokenHash,
  expiresAt,
}) {
  await pool.query(
    `INSERT INTO refresh_tokens
      (id, user_id, token_hash, expires_at)
     VALUES (?, ?, ?, ?)`,
    [id, userId, tokenHash, expiresAt]
  );
}

async function findRefreshToken(tokenHash) {
  const [rows] = await pool.query(
    `SELECT id, user_id, token_hash, expires_at, revoked_at
     FROM refresh_tokens
     WHERE token_hash = ?`,
    [tokenHash]
  );

  return rows[0] || null;
}

async function revokeRefreshToken(id) {
  await pool.query(
    `UPDATE refresh_tokens
     SET revoked_at = CURRENT_TIMESTAMP
     WHERE id = ? AND revoked_at IS NULL`,
    [id]
  );
}

async function rotateRefreshToken({
  oldTokenId,
  newToken,
}) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [result] = await connection.query(
      `UPDATE refresh_tokens
       SET revoked_at = CURRENT_TIMESTAMP
       WHERE id = ? AND revoked_at IS NULL`,
      [oldTokenId]
    );

    if (result.affectedRows !== 1) {
      const error = new Error("Refresh token already used or revoked");
      error.statusCode = 401;
      throw error;
    }

    await connection.query(
      `INSERT INTO refresh_tokens
       (id, user_id, token_hash, expires_at)
       VALUES (?, ?, ?, ?)`,
      [
        newToken.id,
        newToken.userId,
        newToken.tokenHash,
        newToken.expiresAt,
      ]
    );

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  createRefreshToken,
  findRefreshToken,
  revokeRefreshToken,
  rotateRefreshToken
};