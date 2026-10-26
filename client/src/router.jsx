import { lazy, Suspense } from 'react';
const CalendarPage = lazy(() =>
  import('./pages/hosting/CalendarPage.jsx').then((m) => ({ default: m.CalendarPage })),
);
function HostCalendarRoute() {
  return (
    <Suspense fallback={<RouteLoading />}>
      <CalendarPage />
    </Suspense>
  );
}
import { createBrowserRouter, Navigate } from 'react-router';
import { RequireVerified, RequireRole, RequireAuth } from './components/auth/Guards.jsx';
import { App } from './App.jsx';
import { HostLayout } from './components/layout/HostLayout.jsx';
import { AdminLayout } from './components/layout/AdminLayout.jsx';
import { RouteError } from './pages/error/RouteError.jsx';
import { RouteLoading } from './components/layout/RouteLoading.jsx';
const common = { ErrorBoundary: RouteError, HydrateFallback: RouteLoading };
export const router = createBrowserRouter([
  {
    ...common,
    path: '/hosting',
    element: (
      <RequireVerified>
        <HostLayout />
      </RequireVerified>
    ),
    children: [
      { index: true, element: <Navigate to="listings" replace /> },
      {
        path: 'reservations',
        element: <RequireRole role="host" />,
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await import('./pages/hosting/ReservationsPage.jsx')).ReservationsPage,
            }),
          },
        ],
      },
      {
        path: 'listings/:id/guidebook',
        lazy: async () => ({
          Component: (await import('./pages/hosting/GuidebookPage.jsx')).GuidebookPage,
        }),
      },
      {
        path: 'listings',
        lazy: async () => ({
          Component: (await import('./pages/hosting/ListingsPage.jsx')).ListingsPage,
        }),
      },
      {
        path: 'calendar',
        element: (
          <RequireRole role={['host', 'admin']}>
            <HostCalendarRoute />
          </RequireRole>
        ),
      },
      {
        path: 'listings/:id/calendar',
        lazy: async () => ({
          Component: (await import('./pages/hosting/CalendarPage.jsx')).CalendarPage,
        }),
      },
      ...['listings/new', 'listings/:id/edit/:step'].map((path) => ({
        path,
        lazy: async () => ({
          Component: (await import('./pages/hosting/DraftEditorPage.jsx')).DraftEditorPage,
        }),
      })),
    ],
  },
  {
    ...common,
    path: '/admin',
    element: (
      <RequireRole role="admin">
        <RequireVerified>
          <AdminLayout />
        </RequireVerified>
      </RequireRole>
    ),
    children: [
      { index: true, element: <Navigate to="users" replace /> },
      {
        path: 'users',
        lazy: async () => ({ Component: (await import('./pages/admin/UsersPage.jsx')).UsersPage }),
      },
      {
        path: 'users/:id',
        lazy: async () => ({ Component: (await import('./pages/admin/UserPage.jsx')).UserPage }),
      },
      {
        path: 'listings',
        lazy: async () => ({
          Component: (await import('./pages/admin/AdminListingsPage.jsx')).AdminListingsPage,
        }),
      },
      {
        path: 'listing-reviews',
        lazy: async () => ({
          Component: (await import('./pages/admin/ReviewQueuePage.jsx')).ReviewQueuePage,
        }),
      },
      {
        path: 'audit',
        lazy: async () => ({ Component: (await import('./pages/admin/AuditPage.jsx')).AuditPage }),
      },
      {
        path: 'settings',
        lazy: async () => ({
          Component: (await import('./pages/admin/SettingsPage.jsx')).SettingsPage,
        }),
      },
    ],
  },
  {
    ...common,
    path: '/',
    Component: App,
    children: [
      {
        element: <RequireVerified />,
        children: [
          {
            path: 'book/:listingId',
            lazy: async () => ({
              Component: (await import('./pages/booking/CheckoutPage.jsx')).CheckoutPage,
            }),
          },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            path: 'trips',
            lazy: async () => ({
              Component: (await import('./pages/booking/TripsPage.jsx')).TripsPage,
            }),
          },
          {
            path: 'trips/:id',
            lazy: async () => ({
              Component: (await import('./pages/booking/TripPage.jsx')).TripPage,
            }),
          },
          {
            path: 'trips/:id/receipt',
            lazy: async () => ({
              Component: (await import('./pages/booking/ReceiptPage.jsx')).ReceiptPage,
            }),
          },
          {
            path: 'account/payments',
            lazy: async () => ({
              Component: (await import('./pages/booking/PaymentsPage.jsx')).PaymentsPage,
            }),
          },
          {
            path: 'notifications',
            lazy: async () => ({
              Component: (await import('./pages/booking/NotificationsPage.jsx')).NotificationsPage,
            }),
          },
        ],
      },
      {
        index: true,
        lazy: async () => ({ Component: (await import('./pages/home/HomePage.jsx')).HomePage }),
      },
      {
        path: 's',
        lazy: async () => ({
          Component: (await import('./pages/search/SearchPage.jsx')).SearchPage,
        }),
      },
      {
        path: 'rooms/:id',
        lazy: async () => ({
          Component: (await import('./pages/listings/ListingPage.jsx')).ListingPage,
        }),
      },
      ...['login', 'signup', 'forgot-password', 'reset-password'].map((path) => ({
        path,
        lazy: async () => ({ Component: (await import('./pages/auth/AuthPage.jsx')).AuthPage }),
      })),
      {
        path: 'verify-email',
        lazy: async () => ({
          Component: (await import('./pages/auth/VerifyEmailPage.jsx')).VerifyEmailPage,
        }),
      },
      ...['verify-required', 'access-denied'].map((path) => ({
        path,
        lazy: async () => ({
          Component: (await import('./pages/error/AccessPage.jsx')).AccessPage,
        }),
      })),
      {
        path: 'dev/mail',
        lazy: async () => ({ Component: (await import('./pages/dev/MailPage.jsx')).MailPage }),
      },
      {
        path: 'photo-credits',
        lazy: async () => ({
          Component: (await import('./pages/credits/CreditsPage.jsx')).CreditsPage,
        }),
      },
      {
        path: '*',
        lazy: async () => ({
          Component: (await import('./pages/error/NotFoundPage.jsx')).NotFoundPage,
        }),
      },
    ],
  },
]);
