import { MapPinOff } from 'lucide-react';
import { PageHeader, PageContainer } from '../../components/layout/Layout.jsx';
import { Link } from 'react-router';
export function NotFoundPage() {
  return (
    <PageContainer className="not-found">
      <MapPinOff className="state-icon" size={40} aria-hidden="true" />
      <PageHeader
        eyebrow={<>404 · A SMALL DETOUR</>}
        subtitle={
          <>The page you’re looking for doesn’t exist. Let’s get you back to familiar ground.</>
        }
      >
        This place is off the map.
      </PageHeader>

      <Link to="/" className="button button-primary">
        Back to explore
      </Link>
    </PageContainer>
  );
}
