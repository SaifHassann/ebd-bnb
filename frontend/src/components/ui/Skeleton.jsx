import { clsx } from 'clsx';
export function Skeleton({ className }) {
  return <div aria-hidden="true" className={clsx('skeleton', className)} />;
}
