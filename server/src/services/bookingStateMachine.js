import { AppError } from '../utils/AppError.js';

export const bookingTransitions = Object.freeze({
  create: ['requested', 'pending_payment'],
  requested: ['pending_payment', 'declined', 'withdrawn', 'expired'],
  pending_payment: ['confirmed', 'expired', 'cancelled_by_guest'],
  expired: ['confirmed'],
  confirmed: ['completed', 'cancelled_by_guest', 'cancelled_by_host', 'cancelled_by_admin'],
  completed: [],
  declined: [],
  withdrawn: [],
  cancelled_by_guest: [],
  cancelled_by_host: [],
  cancelled_by_admin: [],
});

export function assertTransition(
  from,
  to,
  { verifiedLatePayment = false, reacquired = false } = {},
) {
  if (
    !bookingTransitions[from]?.includes(to) ||
    (from === 'expired' && !(verifiedLatePayment && reacquired))
  )
    throw new AppError(409, 'ILLEGAL_TRANSITION', 'This booking can no longer make that change');
  return to;
}
