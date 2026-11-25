const day = 86400000;
export const ratio = (numerator, denominator) => (denominator ? numerator / denominator : null);
export function occupancy(bookedNights, rangeNights, blockedNights) {
  const bookableNights = Math.max(0, rangeNights - blockedNights);
  return {
    bookedNights,
    blockedNights,
    bookableNights,
    occupancy: ratio(bookedNights, bookableNights),
  };
}
/** Trailing elapsed-year cohorts; unanswered requests are eligible only at their deadline. */
export function superhostMetrics(bookings, reviews, instant) {
  const from = new Date(instant.getTime() - 365 * day);
  const within = (value) => value && new Date(value) >= from && new Date(value) <= instant;
  const completedStays = bookings.filter(
    (b) => b.status === 'completed' && within(b.bookedTerms.scheduledCheckOutAt),
  ).length;
  const confirmed = bookings.filter((b) =>
    b.statusHistory.some((h) => h.status === 'confirmed' && within(h.at)),
  );
  const cancellationCount = confirmed.filter(
    (b) => b.status === 'cancelled_by_host' && within(b.cancellation?.at),
  ).length;
  const requests = bookings.filter((b) => b.type === 'request' && within(b.createdAt));
  let eligibleRequests = 0,
    answeredRequests = 0;
  for (const booking of requests) {
    const decision = booking.statusHistory.find(
      (h) =>
        ['pending_payment', 'declined'].includes(h.status) &&
        String(h.by) === String(booking.hostId),
    );
    // Withdrawn requests that never needed a host decision do not reduce the response rate.
    if (!decision && booking.status === 'withdrawn') continue;
    const deadline = Math.min(
      new Date(booking.createdAt).getTime() + day,
      new Date(booking.requestExpiresAt ?? Infinity).getTime() || Infinity,
    );
    if (!decision && deadline > instant.getTime()) continue;
    eligibleRequests++;
    if (decision && new Date(decision.at).getTime() <= deadline && new Date(decision.at) <= instant)
      answeredRequests++;
  }
  const published = reviews.filter(
    (r) => r.direction === 'guest_to_listing' && !r.hiddenAt && within(r.publishedAt),
  );
  const reviewCount = published.length;
  const averageRating = ratio(
    published.reduce((s, r) => s + r.ratings.overall, 0),
    reviewCount,
  );
  const responseRate = ratio(answeredRequests, eligibleRequests);
  const cancellationRate = ratio(cancellationCount, confirmed.length);
  return {
    completedStays,
    reviewCount,
    averageRating,
    eligibleRequests,
    answeredRequests,
    responseRate,
    cancellationCount,
    confirmedReservations: confirmed.length,
    cancellationRate,
    superhost:
      completedStays >= 10 &&
      reviewCount >= 5 &&
      averageRating >= 4.8 &&
      cancellationRate !== null &&
      cancellationRate < 0.01 &&
      responseRate !== null &&
      responseRate >= 0.9,
    windowFrom: from,
    lastComputedAt: instant,
  };
}
