import { Router } from 'express';
import {
  emptyQuerySchema,
  emptyBodySchema,
  paginationSchema,
  listingIdParamsSchema,
  googleCredentialSchema,
  challengeSchema,
  reauthenticationSchema,
  changePasswordSchema,
  totpCodeSchema,
  disableTwoFactorSchema,
} from '@ebd/shared';
import * as controller from '../controllers/securityController.js';
import { auth, requireVerified } from '../middleware/auth.js';
import { requireRecentAuth } from '../middleware/recentAuth.js';
import { validate } from '../middleware/validate.js';
import { authRateLimit } from '../middleware/rateLimits.js';
export const securityRoutes = [
  {
    method: 'post',
    path: '/auth/google',
    body: googleCredentialSchema,
    public: true,
    controller: controller.googleLogin,
    limit: 10,
  },
  {
    method: 'post',
    path: '/auth/login/2fa',
    body: challengeSchema,
    public: true,
    controller: controller.challenge,
    limit: 10,
  },
  { method: 'get', path: '/auth/security', controller: controller.security },
  {
    method: 'post',
    path: '/auth/reauthentication',
    body: reauthenticationSchema,
    controller: controller.reauthenticate,
    limit: 5,
  },
  {
    method: 'patch',
    path: '/auth/password',
    body: changePasswordSchema,
    recent: true,
    controller: controller.password,
    limit: 5,
  },
  {
    method: 'get',
    path: '/auth/sessions',
    query: paginationSchema,
    controller: controller.sessions,
  },
  {
    method: 'delete',
    path: '/auth/sessions/:id',
    params: listingIdParamsSchema,
    body: emptyBodySchema,
    controller: controller.revokeSession,
  },
  {
    method: 'delete',
    path: '/auth/sessions',
    body: emptyBodySchema,
    controller: controller.revokeOthers,
  },
  {
    method: 'post',
    path: '/auth/2fa/setup',
    body: emptyBodySchema,
    verified: true,
    recent: true,
    controller: controller.setup,
    limit: 5,
  },
  {
    method: 'post',
    path: '/auth/2fa',
    body: totpCodeSchema,
    verified: true,
    recent: true,
    controller: controller.enable,
    limit: 10,
  },
  {
    method: 'delete',
    path: '/auth/2fa',
    body: disableTwoFactorSchema,
    recent: true,
    controller: controller.disable,
    limit: 5,
  },
  {
    method: 'post',
    path: '/auth/2fa/backup-codes',
    body: emptyBodySchema,
    recent: true,
    controller: controller.backupCodes,
    limit: 5,
  },
  {
    method: 'post',
    path: '/auth/google-link',
    body: googleCredentialSchema,
    recent: true,
    controller: controller.link,
    limit: 5,
  },
  {
    method: 'delete',
    path: '/auth/google-link',
    body: emptyBodySchema,
    recent: true,
    controller: controller.unlink,
    limit: 5,
  },
];
export function createSecurityRouter() {
  const router = Router();
  for (const route of securityRoutes)
    router[route.method](
      route.path,
      ...(!route.public ? [auth] : []),
      ...(route.verified ? [requireVerified] : []),
      ...(route.recent ? [requireRecentAuth] : []),
      ...(route.limit
        ? [
            authRateLimit(
              route.limit,
              60000,
              route.public ? undefined : (req) => String(req.auth.user._id),
            ),
          ]
        : []),
      ...(route.params ? [validate(route.params, 'params')] : []),
      validate(route.query ?? emptyQuerySchema, 'query'),
      ...(route.body ? [validate(route.body)] : []),
      route.controller,
    );
  return router;
}
