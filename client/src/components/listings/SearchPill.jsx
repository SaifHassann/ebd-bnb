import { formatCount } from '../../lib/format.js';
import { FormRow } from '../layout/Layout.jsx';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useDestinations } from '../../hooks/useListings.js';
import { searchParams } from '../../lib/search.js';
import { Input } from '../ui/Input.jsx';
import { Button } from '../ui/Button.jsx';
import { Dialog } from '../ui/Dialog.jsx';
export function GuestFields({ values, onChange }) {
  return (
    <FormRow className="guest-fields">
      {[
        ['adults', 'Adults', 1, 16],
        ['children', 'Children', 0, 15],
        ['infants', 'Infants', 0, 5],
        ['pets', 'Pets', 0, 5],
      ].map(([key, title, min, max]) => (
        <Input
          key={key}
          label={title}
          name={key}
          type="number"
          min={min}
          max={max}
          value={values[key] ?? min}
          onChange={(e) =>
            onChange({
              [key]: e.target.value,
            })
          }
        />
      ))}
    </FormRow>
  );
}
export function SearchPill() {
  const [params] = useSearchParams();
  return <SearchForm key={params.toString()} initial={Object.fromEntries(params)} />;
}
function SearchForm({ initial }) {
  const navigate = useNavigate();
  const [values, setValues] = useState(initial);
  const [open, setOpen] = useState(false);
  const destinations = useDestinations(values.q ?? '');
  function submit(event) {
    event.preventDefault();
    navigate(
      `/s?${searchParams({
        ...values,
        page: undefined,
        limit: undefined,
      })}`,
    );
  }
  return (
    <form className="search-pill" role="search" aria-label="Find stays" onSubmit={submit}>
      <div>
        <Input
          label="City or listing name"
          name="q"
          placeholder="Where? Try Cairo or Nile"
          maxLength={100}
          list="destinations"
          value={values.q ?? ''}
          onChange={(e) =>
            setValues({
              ...values,
              q: e.target.value,
            })
          }
        />
        <datalist id="destinations">
          {destinations.data?.data.map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
        {destinations.isError && (
          <small>Suggestions unavailable. You can still type a destination.</small>
        )}
      </div>
      <Input
        label="Check-in"
        name="checkIn"
        type="date"
        value={values.checkIn ?? ''}
        onChange={(e) =>
          setValues({
            ...values,
            checkIn: e.target.value,
          })
        }
      />
      <Input
        label="Checkout"
        name="checkOut"
        type="date"
        value={values.checkOut ?? ''}
        onChange={(e) =>
          setValues({
            ...values,
            checkOut: e.target.value,
          })
        }
      />
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Who · {formatCount(Number(values.adults ?? 1) + Number(values.children ?? 0), 'guest')}
      </Button>
      <Button type="submit">Find stays</Button>
      <Dialog title="Who is coming?" open={open} onClose={() => setOpen(false)}>
        <p>Adults and children count toward capacity. Infants and pets are counted separately.</p>
        <GuestFields
          values={values}
          onChange={(patch) =>
            setValues((current) => ({
              ...current,
              ...patch,
            }))
          }
        />
        <Button onClick={() => setOpen(false)}>Done</Button>
      </Dialog>
    </form>
  );
}
