import { useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { tripParams } from '../lib/search.js';
function valuesFor(search) {
  return {
    adults: '1',
    children: '0',
    infants: '0',
    pets: '0',
    ...Object.fromEntries(tripParams(Object.fromEntries(new URLSearchParams(search)))),
  };
}
export function useTripSelection(id) {
  const [params, setParams] = useSearchParams();
  const search = params.toString();
  const [trip, setTrip] = useState(() => valuesFor(search));
  const edits = useRef({ id, search, values: null, pending: new Set() });
  // Acknowledgements must be consumed after commit. Strict Mode may repeat or
  // discard a render, so deleting pending edits during render can erase dates.
  useLayoutEffect(() => {
    const current = edits.current;
    if (current.id === id && current.search === search) return;
    const ownNavigation = current.id === id && current.pending.delete(search);
    current.search = search;
    if (ownNavigation) return;
    edits.current = { id, search, values: null, pending: new Set() };
    setTrip(valuesFor(search));
  }, [id, search]);
  function updateTrip(patch) {
    const next = { ...(edits.current.values ?? trip), ...patch };
    const target = tripParams(next);
    edits.current.values = next;
    edits.current.pending.add(target.toString());
    setTrip(next);
    setParams(target, { replace: true, flushSync: true });
  }
  return [trip, updateTrip];
}
