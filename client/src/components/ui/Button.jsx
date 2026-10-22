import { clsx } from 'clsx';
export function Button({ className, variant = 'primary', type = 'button', children, ...props }) {
  return (
    <button type={type} className={clsx('button', `button-${variant}`, className)} {...props}>
      {children}
    </button>
  );
}
