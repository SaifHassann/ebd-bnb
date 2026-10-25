import { expect, it } from 'vitest';
import { BOOKING_STATUSES } from '@ebd/shared';
import { assertTransition, bookingTransitions } from '../../src/services/bookingStateMachine.js';

for (const [from, targets] of Object.entries(bookingTransitions)) {
  for (const to of targets)
    it(`${from} → ${to} is legal`, () => {
      expect(assertTransition(from, to, { verifiedLatePayment: true, reacquired: true })).toBe(to);
    });
}
it('rejects every undeclared edge, repeated state and terminal resurrection', () => {
  for (const from of ['create', ...BOOKING_STATUSES, 'unknown'])
    for (const to of BOOKING_STATUSES)
      if (!bookingTransitions[from]?.includes(to))
        expect(() => assertTransition(from, to)).toThrow(
          expect.objectContaining({ status: 409, code: 'ILLEGAL_TRANSITION' }),
        );
});
it('expired recovery requires both a verified payment and reacquired eligible inventory', () => {
  for (const options of [{}, { verifiedLatePayment: true }, { reacquired: true }])
    expect(() => assertTransition('expired', 'confirmed', options)).toThrow(
      expect.objectContaining({ code: 'ILLEGAL_TRANSITION' }),
    );
});
