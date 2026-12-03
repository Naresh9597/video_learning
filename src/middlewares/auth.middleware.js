const jwt = require("jsonwebtoken");

function authenticate(req, res, next) {
  const token = req.cookies?.accessToken;

  if (!token) {
    const error = new Error("Authentication required");
    error.statusCode = 401;
    return next(error);
  }

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_ACCESS_SECRET
    );

    req.user = {
      id: decoded.sub,
      role: decoded.role,
    };

    next();
  } catch (error) {
    const authError = new Error("Invalid or expired access token");
    authError.statusCode = 401;
    next(authError);
  }
}

module.exports = { authenticate };