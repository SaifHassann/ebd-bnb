import { PageContainer, PageHeader } from '../components/layout/Layout.jsx';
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
      <PageContainer as="main" width="narrow" className="boot-state" aria-busy="true">
        <Wordmark />
        <PageHeader title={query.isPending ? 'Getting things ready' : 'Site unavailable'} />
        <p role="status">Getting things ready…</p>
        <Skeleton className="boot-skeleton" />
        <Skeleton className="boot-skeleton short" />
      </PageContainer>
    );
  if (query.isError && !query.data)
    return (
      <PageContainer as="main" width="narrow" className="boot-state">
        <Wordmark />
        <PageHeader title={query.isPending ? 'Getting things ready' : 'Site unavailable'} />
        <ErrorState
          title="We couldn’t load the site"
          message="Check your connection and try again."
          onRetry={() => query.refetch()}
        />
      </PageContainer>
    );
  return <ConfigContext.Provider value={query.data}>{children}</ConfigContext.Provider>;
}
export function useConfig() {
  const config = useContext(ConfigContext);
  if (!config) throw new Error('useConfig requires ConfigProvider');
  return config;
}
