import { createPlatformRouter, platformRoutes } from './platformRoutes.js';
import { createAuthRouter, authRoutes } from './authRoutes.js';
import { createSecurityRouter, securityRoutes } from './securityRoutes.js';
import { createMailRouter, mailRoutes } from './mailRoutes.js';
import { createListingRouter, listingRoutes } from './listingRoutes.js';
import { createAdminRouter, adminRoutes } from './adminRoutes.js';
import { createBookingRouter, bookingRoutes } from './bookingRoutes.js';
import {
  createBookingExperienceRouter,
  bookingExperienceRoutes,
} from './bookingExperienceRoutes.js';
import { createHostMessagingRouter, hostMessagingRoutes } from './hostMessagingRoutes.js';
import { createReviewRouter, reviewRoutes } from './reviewRoutes.js';
import { createWishlistRouter, wishlistRoutes } from './wishlistRoutes.js';
import { createProfileRouter, profileRoutes } from './profileRoutes.js';
import { createHostReportingRouter, hostReportingRoutes } from './hostReportingRoutes.js';
import { webhook } from '../controllers/paymentController.js';

// The same small registry mounts routers and drives documentation coverage.
export const apiRouters = [
  { createRouter: createPlatformRouter, routes: platformRoutes, access: 'public' },
  { createRouter: createAuthRouter, routes: authRoutes, access: 'auth-entrypoint' },
  { createRouter: createSecurityRouter, routes: securityRoutes, access: 'session' },
  { createRouter: createMailRouter, routes: mailRoutes, access: 'public', developmentOnly: true },
  { createRouter: createListingRouter, routes: listingRoutes, access: 'listing' },
  { createRouter: createAdminRouter, routes: adminRoutes, access: 'admin' },
  { createRouter: createBookingRouter, routes: bookingRoutes, access: 'session' },
  {
    createRouter: createBookingExperienceRouter,
    routes: bookingExperienceRoutes,
    access: 'session',
  },
  { createRouter: createHostMessagingRouter, routes: hostMessagingRoutes, access: 'host' },
  { createRouter: createReviewRouter, routes: reviewRoutes, access: 'review' },
  { createRouter: createWishlistRouter, routes: wishlistRoutes, access: 'session' },
  { createRouter: createProfileRouter, routes: profileRoutes, access: 'profile' },
  { createRouter: createHostReportingRouter, routes: hostReportingRoutes, access: 'host' },
];
export const paymentWebhookRoute = {
  method: 'post',
  path: '/payments/webhook',
  controller: webhook,
};
export const apiRouteRegistry = [
  ...apiRouters.flatMap(({ routes, access, developmentOnly = false }) =>
    routes.map((route) => ({ ...route, access, developmentOnly })),
  ),
  { ...paymentWebhookRoute, access: 'signature', developmentOnly: false },
];
