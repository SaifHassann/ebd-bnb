import { Link } from 'react-router';
export function NotFoundPage() {
  return (
    <section className="not-found">
      <p className="eyebrow">404 · A SMALL DETOUR</p>
      <h1>This place is off the map.</h1>
      <p>The page you’re looking for doesn’t exist. Let’s get you back to familiar ground.</p>
      <Link to="/" className="button button-primary">
        Back to explore
      </Link>
    </section>
  );
}
