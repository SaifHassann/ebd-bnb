import { createContext, useContext } from 'react';
import { useConfigQuery } from '../hooks/useConfigQuery.js';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { Wordmark } from '../components/layout/Wordmark.jsx';
const ConfigContext = createContext(null);
export function ConfigProvider({ children }) {
  const query = useConfigQuery();
  if (query.isPending)
    return (
      <main className="boot-state" aria-busy="true">
        <Wordmark />
        <p role="status">Getting things ready…</p>
        <Skeleton className="boot-skeleton" />
        <Skeleton className="boot-skeleton short" />
      </main>
    );
  if (query.isError && !query.data)
    return (
      <main className="boot-state">
        <Wordmark />
        <ErrorState
          title="We couldn’t load the site"
          message="Check your connection and try again."
          onRetry={() => query.refetch()}
        />
      </main>
    );
  return <ConfigContext.Provider value={query.data}>{children}</ConfigContext.Provider>;
}
export function useConfig() {
  const config = useContext(ConfigContext);
  if (!config) throw new Error('useConfig requires ConfigProvider');
  return config;
}
