import { Section } from '../layout/Layout.jsx';
import { Link } from 'react-router';
import { listingQuality } from '@ebd/shared';
export function QualityChecklist({ listing, onNavigate, label = 'Listing quality' }) {
  const quality = listingQuality(listing);
  return (
    <Section className="quality-panel" aria-label={label} as="section">
      <h2>
        Quality score <strong>{quality.score}/100</strong>
      </h2>
      <progress max="100" value={quality.score} aria-label="Quality score" />
      <ul>
        {quality.checklist.map((item) => (
          <li key={item.label}>
            <span aria-label={item.complete ? 'Complete' : 'Improve'}>
              {item.complete ? '✓' : '○'}
            </span>{' '}
            <Link
              to={`/hosting/listings/${listing._id}/edit/${item.step}`}
              onClick={(event) => {
                if (onNavigate) {
                  event.preventDefault();
                  onNavigate(item.step);
                }
              }}
            >
              {item.label}
            </Link>
            <span className="muted"> · {item.weight} points</span>
          </li>
        ))}
      </ul>
      <p className="muted">
        A guide to a stronger listing. You need 5 photos to publish; 8 earns the photo
        recommendation.
      </p>
    </Section>
  );
}
