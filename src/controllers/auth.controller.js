const { registerUser,loginUser,refreshUserSession,logoutUser } = require("../services/auth.service");

async function register(req, res) {
  const user = await registerUser(req.body);

  res.status(201).json({
    success: true,
    message: "User registered successfully",
    data: user,
  });
}

async function login(req, res) {
  const result = await loginUser(req.body);

  // Store access token in HttpOnly cookie
  res.cookie("accessToken", result.accessToken, {
    httpOnly: true,
    secure: "true",
    sameSite: "lax",
    maxAge: 15 * 60 * 1000,
  });

  // Store refresh token in HttpOnly cookie
  res.cookie("refreshToken", result.refreshToken, {
    httpOnly: true,
    secure: "true",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/api/v1/auth",
  });

  res.status(200).json({
    success: true,
    message: "Login successful",
    data: {
      user: result.user,
    },
  });
}

async function refresh(req, res) {
  const refreshToken = req.cookies?.refreshToken;

  if (!refreshToken) {
    const error = new Error("Refresh token required");
    error.statusCode = 401;
    throw error;
  }

  const result = await refreshUserSession(refreshToken);

  res.cookie("accessToken", result.accessToken, {
    httpOnly: true,
    secure: "true",
    sameSite: "lax",
    maxAge: 15 * 60 * 1000,
  });

  res.cookie("refreshToken", result.refreshToken, {
    httpOnly: true,
    secure: "true",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/api/v1/auth",
  });

  res.status(200).json({
    success: true,
    message: "Session refreshed successfully",
    data: { user: result.user },
  });
}

function getCurrentUser(req, res) {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
}

async function logout(req, res) {
  const refreshToken = req.cookies?.refreshToken;

  await logoutUser(refreshToken);

  res.clearCookie("accessToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  });

  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/v1/auth",
  });

  res.status(200).json({
    success: true,
    message: "Logout successful",
  });
}

module.exports = { register,login,refresh,getCurrentUser,logout};