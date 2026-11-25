import { clsx } from 'clsx';
export function Button({
  className,
  variant = 'primary',
  size = 'md',
  type = 'button',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={clsx('button', `button-${variant}`, `button-${size}`, className)}
      {...props}
    >
      {children}
    </button>
  );
}
