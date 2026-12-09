const pino = require('pino');

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',

  base: {
    service: 'video-learning-platform',
  },

  timestamp: pino.stdTimeFunctions.isoTime,

  serializers: {
    err: pino.stdSerializers.err,
  },

  redact: {
    paths: [
      'password',
      'token',
      'authorization',
      'cookie',
      'secret',
    ],
    censor: '[REDACTED]',
  },
});

module.exports = logger;