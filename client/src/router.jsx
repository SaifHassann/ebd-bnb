import { createBrowserRouter } from 'react-router';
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
      {
        path: '*',
        lazy: async () => ({
          Component: (await import('./pages/error/NotFoundPage.jsx')).NotFoundPage,
        }),
      },
    ],
  },
]);
