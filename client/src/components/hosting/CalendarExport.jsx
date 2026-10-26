import { Card } from '../ui/Card.jsx';
import { useState } from 'react';
import { useHostingAction } from '../../hooks/useHosting.js';
import { Button } from '../ui/Button.jsx';
import { Input } from '../ui/Input.jsx';
export function CalendarExport({ id }) {
  const [feed, setFeed] = useState('');
  const token = useHostingAction('rotateCalendar');
  return (
    <Card className="form-card" id="calendar-export" as="section">
      <h2>Export availability</h2>
      <p>
        Anyone with this secret iCal link can read unavailable dates. It contains no guest identity,
        address or access instructions. Generating a new link immediately revokes the previous link.
      </p>
      <Button
        variant="secondary"
        disabled={token.isPending}
        onClick={async () => {
          try {
            setFeed(
              (
                await token.mutateAsync({
                  id,
                })
              ).url,
            );
          } catch {
            /* Preserve the previous link and show the error. */
          }
        }}
      >
        {token.isPending ? 'Generating…' : 'Generate new iCal link'}
      </Button>
      {token.error && <p role="alert">{token.error.message}</p>}
      {feed && (
        <>
          <Input label="Secret iCal URL" value={feed} readOnly />
          <a className="text-link" href={feed}>
            Download calendar (.ics)
          </a>
          <p>
            Copy this URL into your calendar’s subscription settings. It is shown only after
            generation.
          </p>
        </>
      )}
    </Card>
  );
}
