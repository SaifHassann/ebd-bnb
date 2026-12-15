import { applyTheme, savedTheme } from './lib/theme.js';
import React from 'react';
import { AuthProvider } from './context/AuthContext.jsx';
import { SocketProvider } from './context/SocketContext.jsx';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConfigProvider } from './context/ConfigContext.jsx';
import { router } from './router.jsx';
import '@fontsource-variable/plus-jakarta-sans';
import './styles.css';

applyTheme(savedTheme());
if (import.meta.env.DEV) window.__ebdRouterForAudit = router;
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60000, retry: 1, refetchOnWindowFocus: true, refetchOnReconnect: true },
  },
});
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <ConfigProvider>
        <AuthProvider>
          <SocketProvider>
            <RouterProvider router={router} />
          </SocketProvider>
        </AuthProvider>
      </ConfigProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
