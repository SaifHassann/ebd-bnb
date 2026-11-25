import pino from 'pino';

export function createLogger(env, destination) {
  return pino(
    {
      level: env.LOG_LEVEL,
      redact: {
        paths: [
          'password',
          'passwordHash',
          'token',
          'accessToken',
          'refreshToken',
          'card',
          'cardNumber',
          'req.headers.authorization',
          'req.headers.cookie',
          'res.headers["set-cookie"]',
          '*.password',
          '*.token',
          '*.cardNumber',
        ],
        censor: '[REDACTED]',
      },
    },
    destination,
  );
}
