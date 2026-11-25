import { CircleAlert } from 'lucide-react';
import { Button } from './Button.jsx';
export function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <section className="error-state" role="alert">
      <CircleAlert size={32} aria-hidden="true" />
      <h2>{title}</h2>
      <p>{message}</p>
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </section>
  );
}
