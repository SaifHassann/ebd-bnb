import { Button } from './Button.jsx';
export function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <section className="error-state" role="alert">
      <h1>{title}</h1>
      <p>{message}</p>
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </section>
  );
}
