import { createBrowserRouter } from 'react-router';
import { RequireVerified } from './components/auth/Guards.jsx';
import { App } from './App.jsx';
import { RouteError } from './pages/error/RouteError.jsx';
import { RouteLoading } from './components/layout/RouteLoading.jsx';
export const router = createBrowserRouter([
  {
    path: '/',
    Component: App,
    ErrorBoundary: RouteError,
    HydrateFallback: RouteLoading,
    children: [
      {
        index: true,
        lazy: async () => ({ Component: (await import('./pages/home/HomePage.jsx')).HomePage }),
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
      {
        path: 'dev/mail',
        lazy: async () => ({ Component: (await import('./pages/dev/MailPage.jsx')).MailPage }),
      },
      {
        Component: RequireVerified,
        children: [
          {
            path: 'hosting/listings',
            lazy: async () => ({
              Component: (await import('./pages/hosting/ListingsPage.jsx')).ListingsPage,
            }),
          },
          ...['hosting/listings/new', 'hosting/listings/:id/edit/basics'].map((path) => ({
            path,
            lazy: async () => ({
              Component: (await import('./pages/hosting/DraftEditorPage.jsx')).DraftEditorPage,
            }),
          })),
        ],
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
