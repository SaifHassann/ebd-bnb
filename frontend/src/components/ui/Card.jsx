import { clsx } from 'clsx';
export function Card({ as: Tag = 'div', padding = true, className, children, ...props }) {
  return (
    <Tag className={clsx('ui-card', !padding && 'card-flush', className)} {...props}>
      {children}
    </Tag>
  );
}
