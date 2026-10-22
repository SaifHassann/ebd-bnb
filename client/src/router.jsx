import { createBrowserRouter } from 'react-router';
import { App } from './App.jsx';
import { RouteError } from './pages/error/RouteError.jsx';
export const router = createBrowserRouter([
  {
    path: '/',
    Component: App,
    ErrorBoundary: RouteError,
    children: [
      {
        index: true,
        lazy: async () => ({ Component: (await import('./pages/home/HomePage.jsx')).HomePage }),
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
