import { PageHeader, PageContainer } from '../../components/layout/Layout.jsx';
import { ListingBrowser } from '../../components/listings/ListingBrowser.jsx';
export function SearchPage() {
  return (
    <PageContainer className="search-page">
      <PageHeader eyebrow={<>FIND YOUR NEXT CHAPTER</>}>Places to make yourself at home</PageHeader>
      <ListingBrowser results />
    </PageContainer>
  );
}
