import { clsx } from 'clsx';
export function Select({ className, children, ...props }) {
  return (
    <select className={clsx('ui-control', className)} {...props}>
      {children}
    </select>
  );
}
