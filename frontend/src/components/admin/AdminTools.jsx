import { RecentAuthenticationPrompt } from '../auth/RecentAuthenticationPrompt.jsx';
import { formatDate, formatCount } from '../../lib/format.js';
import { EmptyState } from '../ui/EmptyState.jsx';
import { Select } from '../ui/Select.jsx';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { reasonBodySchema } from '@ebd/shared';
import { useAdminWrite } from '../../hooks/useAdmin.js';
import { Dialog } from '../ui/Dialog.jsx';
import { Input } from '../ui/Input.jsx';
import { Button } from '../ui/Button.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
import { Skeleton } from '../ui/Skeleton.jsx';
export function QueryView({ query, children, empty = 'No results found.' }) {
  if (query.isPending)
    return (
      <div aria-busy="true">
        <p role="status">Loading…</p>
        <Skeleton className="boot-skeleton" />
      </div>
    );
  if (query.isError) return <ErrorState message={query.error.message} onRetry={query.refetch} />;
  if (query.data.data?.length === 0) return <EmptyState title="Nothing to show" message={empty} />;
  return children(query.data);
}
export function Pager({ result, onPage, label = 'Results pagination' }) {
  return (
    <nav className="admin-pager" aria-label={label}>
      <span>
        {formatCount(result.total, 'result')} · Page {result.page} of{' '}
        {Math.max(1, Math.ceil(result.total / result.limit))}
      </span>
      <Button
        variant="secondary"
        disabled={result.page <= 1}
        onClick={() => onPage(result.page - 1)}
      >
        Previous
      </Button>
      <Button
        variant="secondary"
        disabled={result.page * result.limit >= result.total}
        onClick={() => onPage(result.page + 1)}
      >
        Next
      </Button>
    </nav>
  );
}
export function useFilters() {
  const [params, setParams] = useSearchParams();
  const query = Object.fromEntries(params);
  const submit = (event) => {
    event.preventDefault();
    setParams(
      Object.fromEntries([...new FormData(event.currentTarget)].filter(([, v]) => v !== '')),
    );
  };
  return {
    query,
    submit,
    page: (page) =>
      setParams({
        ...query,
        page,
      }),
  };
}
export function SelectFilter({ name, label, values, value = '' }) {
  return (
    <div className="field">
      <label htmlFor={`filter-${name}`}>{label}</label>
      <Select id={`filter-${name}`} name={name} defaultValue={value}>
        <option value="">All</option>
        {values.map((value) => (
          <option key={value}>{value}</option>
        ))}
      </Select>
    </div>
  );
}
export function AdminAction({
  label,
  path,
  method,
  body = {},
  explanation,
  disabled = false,
  variant = 'secondary',
  onCompleted,
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const mutation = useAdminWrite();
  const submit = async (event) => {
    event.preventDefault();
    const parsed = reasonBodySchema.safeParse({
      reason,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setError('');
    try {
      await mutation.mutateAsync({
        path,
        method,
        body: {
          ...body,
          ...parsed.data,
        },
      });
      setOpen(false);
      setDone(`${label} completed`);
      onCompleted?.(`${label} completed`);
    } catch {
      /* Keep the entered reason and show the server error. */
    }
  };
  return (
    <>
      <Button
        variant={variant}
        disabled={disabled}
        onClick={() => {
          setOpen(true);
          setDone('');
          mutation.reset();
        }}
      >
        {label}
      </Button>
      {done && !onCompleted && (
        <p role="status" className="action-result">
          {done}
        </p>
      )}
      <Dialog open={open} onClose={() => !mutation.isPending && setOpen(false)} title={label}>
        <form className="admin-action-form" onSubmit={submit}>
          <p>{explanation}</p>
          <Input
            label="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={error}
            maxLength={500}
            required
          />
          {mutation.error && <p role="alert">{mutation.error.message}</p>}
          {mutation.error?.code === 'RECENT_AUTH_REQUIRED' && (
            <RecentAuthenticationPrompt
              onConfirmed={() => {
                mutation.reset();
                setDone('Identity confirmed. Confirm your action again.');
              }}
            />
          )}
          {done && open && <p role="status">{done}</p>}
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Applying…' : 'Confirm'}
          </Button>
        </form>
      </Dialog>
    </>
  );
}
export const timestamp = (value) => formatDate(value, 'datetime');
