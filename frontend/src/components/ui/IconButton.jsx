import { clsx } from 'clsx';
export function IconButton({ label, children, className, ...props }) {
  return (
    <button type="button" aria-label={label} className={clsx('icon-button', className)} {...props}>
      {children}
    </button>
  );
}
