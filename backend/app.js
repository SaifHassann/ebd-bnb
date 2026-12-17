import { createGoogleVerifier } from './providers/google/index.js';
import express from 'express';
import { createPaymentProvider } from './providers/payments/index.js';
import { createEmailProvider } from './providers/email/index.js';
import { storeDevEmail } from './services/emailService.js';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { extname } from 'node:path';
import { apiRouters, paymentWebhookRoute } from './routes/registry.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { uploadsDirectory } from './providers/storage/local.js';
import { safeInputSchema } from '@ebd/shared';
import { validate } from './middleware/validate.js';

export function createApp({
  env,
  logger,
  emailTransport,
  emailFetch,
  paymentProvider,
  googleVerifier,
  clientDirectory = fileURLToPath(new URL('../frontend/dist', import.meta.url)),
}) {
  const app = express();
  app.locals.env = env;
  app.locals.googleVerifier = googleVerifier ?? createGoogleVerifier(env);
  app.locals.logger = logger;
  app.locals.payments = paymentProvider ?? createPaymentProvider(env);
  app.locals.email = createEmailProvider(env, {
    storeEmail: storeDevEmail,
    transport: emailTransport,
    fetchImpl: emailFetch,
  });
  app.disable('x-powered-by');
  if (env.NODE_ENV === 'production') app.set('trust proxy', 1);
  app.use(
    pinoHttp({
      logger,
      genReqId: () => randomUUID(),
      serializers: {
        req: (req) => ({ id: req.id, method: req.method, path: req.url?.split('?')[0] }),
        res: (res) => ({ statusCode: res.statusCode }),
        err: (error) => ({ type: error.name, code: error.code }),
      },
    }),
  );
  app.use((req, res, next) => {
    res.set('X-Request-Id', req.id);
    next();
  });
  app.use(
    helmet({
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", 'https://js.stripe.com', 'https://accounts.google.com'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style'],
          imgSrc: [
            "'self'",
            'data:',
            'blob:',
            'https://*.tile.openstreetmap.org',
            'https://res.cloudinary.com',
          ],
          fontSrc: ["'self'"],
          connectSrc: ["'self'", 'https://api.stripe.com', 'https://accounts.google.com'],
          frameSrc: [
            "'self'",
            'https://js.stripe.com',
            'https://hooks.stripe.com',
            'https://accounts.google.com',
          ],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: env.APP_URL.startsWith('https:') ? [] : null,
        },
      },
    }),
  );
  app.use(cookieParser());
  // L3.8 body parsing: signed Stripe events need the original bytes, before JSON and origin checks.
  app[paymentWebhookRoute.method](
    `/api${paymentWebhookRoute.path}`,
    express.raw({ type: 'application/json', limit: '64kb' }),
    paymentWebhookRoute.controller,
  );
  app.use(express.json({ limit: '64kb' }));
  app.use('/api', validate(safeInputSchema, 'query'), validate(safeInputSchema));
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  for (const { createRouter, developmentOnly } of apiRouters)
    if (!developmentOnly || env.NODE_ENV !== 'production') app.use('/api', createRouter());
  app.use('/api', notFound);
  app.use('/uploads', express.static(uploadsDirectory, { immutable: true, maxAge: '1y' }));
  app.use(
    '/seed-assets',
    express.static(fileURLToPath(new URL('./seed/assets/photos/', import.meta.url)), {
      immutable: true,
      maxAge: '1y',
      index: false,
      dotfiles: 'deny',
    }),
  );
  app.get('/photo-credits', (req, res, next) => {
    res.vary('Accept');
    if (env.NODE_ENV === 'production' && req.get('Accept')?.includes('text/html')) return next();
    res.type('text/plain').sendFile(fileURLToPath(new URL('../CREDITS.md', import.meta.url)));
  });
  if (env.NODE_ENV === 'production') {
    app.use(express.static(clientDirectory, { index: false }));
    app.get('/{*splat}', (req, res, next) => {
      if (extname(req.path)) return next();
      res.set('Cache-Control', 'no-store');
      res.sendFile('index.html', { root: clientDirectory });
    });
  }
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
