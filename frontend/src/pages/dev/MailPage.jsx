import { formatDate } from '../../lib/format.js';
import { PageHeader, PageContainer } from '../../components/layout/Layout.jsx';
import { useState } from 'react';
import { Link } from 'react-router';
import { useMail } from '../../hooks/useAuthQueries.js';
import { Button } from '../../components/ui/Button.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
export function MailPage() {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const query = useMail(page);
  const email = query.data?.data.find((mail) => mail._id === selected);
  return (
    <PageContainer className="content-page">
      <PageHeader eyebrow={<>DEVELOPMENT ONLY</>}>Development mailbox</PageHeader>
      <p className="mail-warning">
        Local test emails for every account are visible here. This mailbox is unavailable in
        production.
      </p>
      <Button variant="secondary" disabled={query.isFetching} onClick={() => query.refetch()}>
        Refresh mailbox
      </Button>
      {query.isPending ? (
        <Skeleton className="boot-skeleton" />
      ) : query.isError ? (
        query.error.status === 404 ? (
          <p role="alert">The development mailbox is not available on this server.</p>
        ) : (
          <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
        )
      ) : query.data.data.length === 0 ? (
        <EmptyState
          title="No emails yet"
          message="Sign up or request a password reset to receive your first test email."
        />
      ) : (
        <div className="mail-layout">
          <div>
            <ul className="mail-list">
              {query.data.data.map((mail) => (
                <li key={mail._id}>
                  <button
                    onClick={() => setSelected(mail._id)}
                    aria-pressed={selected === mail._id}
                  >
                    <strong>{mail.subject}</strong>
                    <span>{mail.to}</span>
                    <time>{formatDate(mail.createdAt, 'datetime')}</time>
                  </button>
                </li>
              ))}
            </ul>
            <div className="listing-pagination">
              <Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <span>Page {page}</span>
              <Button
                variant="secondary"
                disabled={page * 20 >= query.data.total}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
          {email ? (
            <article className="mail-preview">
              <h2>{email.subject}</h2>
              <p>To: {email.to}</p>
              <iframe
                title="Email preview"
                sandbox="allow-popups allow-popups-to-escape-sandbox"
                referrerPolicy="no-referrer"
                srcDoc={email.html}
              />
              <details>
                <summary>Plain text</summary>
                <pre>{email.text}</pre>
              </details>
              {[...email.text.matchAll(/https?:\/\/[^\s]+/g)].map(([url]) => {
                const parsed = new URL(url);
                return parsed.origin === window.location.origin &&
                  ['/verify-email', '/reset-password'].includes(parsed.pathname) ? (
                  <Link
                    className="button button-primary"
                    key={url}
                    to={parsed.pathname + parsed.search}
                  >
                    {parsed.pathname === '/verify-email'
                      ? 'Open verification link'
                      : 'Open password reset link'}
                  </Link>
                ) : null;
              })}
            </article>
          ) : (
            <p>Select an email to read it.</p>
          )}
        </div>
      )}
    </PageContainer>
  );
}
