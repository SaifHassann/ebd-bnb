import { Compass } from 'lucide-react';
export function EmptyState({ title, children, message }) {
  return (
    <section className="empty-state">
      <div className="empty-icon">
        <Compass size={28} aria-hidden="true" />
      </div>
      <h2>{title}</h2>
      <p>{children ?? message}</p>
    </section>
  );
}
