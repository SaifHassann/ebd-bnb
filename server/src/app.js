import { createSecurityRouter } from './routes/securityRoutes.js';
import { createGoogleVerifier } from './providers/google/index.js';
import { createHostReportingRouter } from './routes/hostReportingRoutes.js';
import { createProfileRouter } from './routes/profileRoutes.js';
import { createHostMessagingRouter } from './routes/hostMessagingRoutes.js';
import { createWishlistRouter } from './routes/wishlistRoutes.js';
import express from 'express';
import { createReviewRouter } from './routes/reviewRoutes.js';
import { createBookingExperienceRouter } from './routes/bookingExperienceRoutes.js';
import { createBookingRouter } from './routes/bookingRoutes.js';
import { createPaymentProvider } from './providers/payments/index.js';
import { webhook } from './controllers/paymentController.js';
import { createAdminRouter } from './routes/adminRoutes.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createMailRouter } from './routes/mailRoutes.js';
import { createEmailProvider } from './providers/email/index.js';
import { storeDevEmail } from './services/emailService.js';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { extname } from 'node:path';
import { createPlatformRouter } from './routes/platformRoutes.js';
import { createListingRouter } from './routes/listingRoutes.js';
import { originCheck } from './middleware/originCheck.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { uploadsDirectory } from './providers/storage/local.js';
import { safeInputSchema } from '@ebd/shared';
import { validate } from './middleware/validate.js';

export function createApp({
  env,
  logger,
  emailTransport,
  paymentProvider,
  googleVerifier,
  clientDirectory = fileURLToPath(new URL('../../client/dist', import.meta.url)),
}) {
  const app = express();
  app.locals.env = env;
  app.locals.googleVerifier = googleVerifier ?? createGoogleVerifier(env);
  app.locals.logger = logger;
  app.locals.payments = paymentProvider ?? createPaymentProvider(env);
  app.locals.email = createEmailProvider(env, {
    storeEmail: storeDevEmail,
    transport: emailTransport,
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
  app.post(
    '/api/payments/webhook',
    express.raw({ type: 'application/json', limit: '64kb' }),
    webhook,
  );
  app.use('/api', originCheck(env.APP_URL));
  app.use(express.json({ limit: '64kb' }));
  app.use('/api', validate(safeInputSchema, 'query'), validate(safeInputSchema));
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', createPlatformRouter());
  app.use('/api', createAuthRouter());
  app.use('/api', createSecurityRouter());
  if (env.NODE_ENV !== 'production') app.use('/api', createMailRouter());
  app.use('/api', createListingRouter());
  app.use('/api', createAdminRouter());
  app.use('/api', createBookingRouter());
  app.use('/api', createBookingExperienceRouter());
  app.use('/api', createHostMessagingRouter());
  app.use('/api', createReviewRouter());
  app.use('/api', createWishlistRouter());
  app.use('/api', createProfileRouter());
  app.use('/api', createHostReportingRouter());
  app.use('/api', notFound);
  app.use('/uploads', express.static(uploadsDirectory, { immutable: true, maxAge: '1y' }));
  app.get('/photo-credits', (req, res, next) => {
    res.vary('Accept');
    if (env.NODE_ENV === 'production' && req.get('Accept')?.includes('text/html')) return next();
    res.type('text/plain').sendFile(fileURLToPath(new URL('../../CREDITS.md', import.meta.url)));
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
