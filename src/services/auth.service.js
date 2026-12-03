const bcrypt = require("bcrypt");
const { randomUUID } = require("crypto");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const pool = require("../config/database");
const { createRefreshToken,findRefreshToken,revokeRefreshToken,rotateRefreshToken } = require("../repositories/refresh-token.repository");

const {
  findUserByEmail,
  createUser,
} = require("../repositories/auth.repository");

async function registerUser({ email, password }) {
  // 1. Check whether email already exists
  const existingUser = await findUserByEmail(email);

  if (existingUser) {
    const error = new Error("Email is already registered");
    error.statusCode = 409;
    throw error;
  }

  // 2. Hash password
  const passwordHash = await bcrypt.hash(password, 12);

  // 3. Create user
  try {
    return await createUser({
      id: randomUUID(),
      email,
      passwordHash,
      role: "STUDENT",
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      const conflictError = new Error("Email is already registered");
      conflictError.statusCode = 409;
      throw conflictError;
    }

    throw error;
  }
}

//helper function to hash the refresh token
function hashToken(token) {
  return crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");
}

async function loginUser({ email, password }) {
  // 1. Find user by email
  const user = await findUserByEmail(email);

  if (!user) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

//   // 2. Retrieve password hash for verification
//   const passwordHash = await findPasswordHashByEmail(email);

  // 3. Compare entered password with stored hash
  const isPasswordValid = await bcrypt.compare(
    password,
    user.password_hash
  );


  if (!isPasswordValid) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  // 4. Generate access token
  const accessToken = jwt.sign(
    {
      sub: user.id,
      role: user.role,
    },
    process.env.JWT_ACCESS_SECRET,
    {
      expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    }
  );

  // 5. Generate refresh token
  const refreshToken = jwt.sign(
    {
      sub: user.id,
    },
    process.env.JWT_REFRESH_SECRET,
    {
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
    }
  );


    const tokenHash = hashToken(refreshToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await createRefreshToken({
    id: randomUUID(),
    userId: user.id,
    tokenHash,
    expiresAt,
    }); 

  //to avoid returning the passwordHash
  const safeUser = {
  id: user.id,
  email: user.email,
  role: user.role,
};

  return {
    user: safeUser,
    accessToken,
    refreshToken,
  };
}


async function validateRefreshToken(refreshToken) {
  let decoded;

  try {
    decoded = jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET
    );
  } catch (error) {
    throw Object.assign(new Error("Invalid or expired refresh token"), {
      statusCode: 401,
    });
  }

  const tokenHash = hashToken(refreshToken);
  const storedToken = await findRefreshToken(tokenHash);

  if (
    !storedToken ||
    storedToken.revoked_at ||
    storedToken.user_id !== decoded.sub
  ) {
    throw Object.assign(new Error("Invalid refresh token"), {
      statusCode: 401,
    });
  }

  if (new Date(storedToken.expires_at) <= new Date()) {
    throw Object.assign(new Error("Refresh token has expired"), {
      statusCode: 401,
    });
  }

  return storedToken;
}

async function refreshUserSession(refreshToken) {
  const storedToken = await validateRefreshToken(refreshToken);

  const [users] = await pool.query(
    `SELECT id, email, role
     FROM users
     WHERE id = ?`,
    [storedToken.user_id]
  );

  const user = users[0];

  if (!user) {
    throw Object.assign(new Error("User not found"), {
      statusCode: 401,
    });
  }

  const accessToken = jwt.sign(
    { sub: user.id, role: user.role },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m" }
  );

  const newRefreshToken = jwt.sign(
    { sub: user.id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d" }
  );

  const tokenHash = hashToken(newRefreshToken);

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

 await rotateRefreshToken({
  oldTokenId: storedToken.id,
  newToken: {
    id: randomUUID(),
    userId: user.id,
    tokenHash,
    expiresAt,
  },
});

  return {
    user,
    accessToken,
    refreshToken: newRefreshToken,
  };
}


async function logoutUser(refreshToken) {
  if (!refreshToken) return;

  const tokenHash = hashToken(refreshToken);
  const storedToken = await findRefreshToken(tokenHash);

  if (storedToken && !storedToken.revoked_at) {
    await revokeRefreshToken(storedToken.id);
  }
}


module.exports = { registerUser,loginUser,validateRefreshToken,refreshUserSession,logoutUser };