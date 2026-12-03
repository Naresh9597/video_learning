function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      const error = new Error("Authentication required");
      error.statusCode = 401;
      return next(error);
    }

    if (!allowedRoles.includes(req.user.role)) {
      const error = new Error("You don't have permission to perform this action");
      error.statusCode = 403;
      return next(error);
    }

    next();
  };
}

module.exports = { authorize };