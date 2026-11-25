import { formatDate } from '../../lib/format.js';
import { Inline, Section } from '../layout/Layout.jsx';
import { useState } from 'react';
import { dateOnlySchema } from '@ebd/shared';
import { useCalendar } from '../../hooks/useListings.js';
import { Button } from '../ui/Button.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
export function AvailabilityCalendar({ id, trip, onSelect }) {
  const [month, setMonth] = useState(() =>
    dateOnlySchema.safeParse(trip.checkIn).success
      ? trip.checkIn.slice(0, 7)
      : new Date().toISOString().slice(0, 7),
  );
  const first = new Date(`${month}-01T00:00:00Z`);
  const shifted = (n) =>
    new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + n, 1))
      .toISOString()
      .slice(0, 10);
  const calendar = useCalendar(id, {
    from: shifted(0),
    to: shifted(2),
  });
  return (
    <Section className="availability" as="section">
      <div className="calendar-heading">
        <h2>Choose your dates</h2>
        <Inline className="actions">
          <Button
            variant="secondary"
            aria-label="Previous calendar month"
            onClick={() => setMonth(shifted(-1).slice(0, 7))}
          >
            ←
          </Button>
          <Button
            variant="secondary"
            aria-label="Next calendar month"
            onClick={() => setMonth(shifted(1).slice(0, 7))}
          >
            →
          </Button>
        </Inline>
      </div>
      <p>
        Crossed-out nights are unavailable. Select check-in, then checkout. You can check out on an
        unavailable night.
      </p>
      {calendar.isPending ? (
        <p role="status">Loading availability…</p>
      ) : calendar.isError ? (
        <ErrorState
          title="Availability unavailable"
          message={calendar.error.message}
          onRetry={() => calendar.refetch()}
        />
      ) : (
        <div className="two-months">
          {[0, 1].map((offset) => {
            const start = shifted(offset);
            const dates = calendar.data.data.filter(
              (d) => d.date.slice(0, 7) === start.slice(0, 7),
            );
            const weekday = new Date(`${start}T00:00:00Z`).getUTCDay();
            return (
              <div key={start}>
                <h3>{formatDate(`${start}T00:00:00Z`, 'month')}</h3>
                <div className="calendar-grid">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                    <span key={day} className="weekday">
                      {day}
                    </span>
                  ))}
                  {Array.from(
                    {
                      length: weekday,
                    },
                    (_, i) => (
                      <span key={`blank${i}`} />
                    ),
                  )}
                  {dates.map((day) => (
                    <button
                      key={day.date}
                      className={`${!day.available ? 'unavailable' : ''} ${day.date === trip.checkIn || day.date === trip.checkOut ? 'selected' : ''} ${day.date > trip.checkIn && day.date < trip.checkOut ? 'in-range' : ''}`}
                      aria-label={`${Number(day.date.slice(-2))}, ${day.date}${day.available ? ' available' : ' unavailable night'}`}
                      aria-pressed={day.date === trip.checkIn || day.date === trip.checkOut}
                      disabled={
                        !day.available &&
                        (!trip.checkIn || Boolean(trip.checkOut) || day.date <= trip.checkIn)
                      }
                      onClick={() =>
                        onSelect(
                          !trip.checkIn || trip.checkOut || day.date <= trip.checkIn
                            ? {
                                checkIn: day.date,
                                checkOut: '',
                              }
                            : {
                                checkOut: day.date,
                              },
                        )
                      }
                    >
                      {Number(day.date.slice(-2))}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Section>
  );
}
