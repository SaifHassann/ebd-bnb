import { PageContainer, PageHeader } from '../../components/layout/Layout.jsx';
export function RouteError() {
  return (
    <PageContainer as="main" width="narrow" className="boot-state">
      <PageHeader subtitle={<>Please reload to try again.</>}>
        We couldn’t open this page
      </PageHeader>

      <a href="/" className="button button-primary">
        Back to explore
      </a>
    </PageContainer>
  );
}
