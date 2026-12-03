function validateAuthInput(req, res, next) {
  const { email, password } = req.body ?? {};

  if (
    //typeof email !== "string" ||
    //typeof password !== "string" ||
    !email.trim() ||
    !password
  ) {
    const error = new Error("Email and password are required");
    error.statusCode = 400;
    return next(error);
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(email.trim())) {
    const error = new Error("Invalid email format");
    error.statusCode = 400;
    return next(error);
  }

  if (password.length < 8) {
    const error = new Error("Password must be at least 8 characters");
    error.statusCode = 400;
    return next(error);
  }

  req.body.email = email.trim().toLowerCase();

  next();
}

module.exports = { validateAuthInput };