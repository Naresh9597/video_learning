// function errorHandler(err, req, res, next) {
//   console.error(err);

//   res.status(err.statusCode || 500).json({
//     success: false,
//     message: err.message || "Internal Server Error",
//   });
// }

// module.exports = errorHandler;

const logger = require('../config/logger');

function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;

  logger.error(
    {
      err,
      method: req.method,
      path: req.originalUrl,
      statusCode,
    },
    'HTTP request failed'
  );

  res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500
        ? 'Internal Server Error'
        : err.message || 'Request failed',
  });
}

module.exports = errorHandler;