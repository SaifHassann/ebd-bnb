import { DEFAULT_FEES } from './constants.js';
import { nightRange, isWeekendNight, parseDateOnly } from './dates.js';

function integer(value, label, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(value) || value < 0 || value > max)
    throw new RangeError(`${label} must be a nonnegative integer within range`);
  return value;
}

/** Pure quote in integer minor units; overrides are a date-to-price object. */
export function calculatePrice({
  checkIn,
  checkOut,
  asOfDate,
  pricing,
  overrides = {},
  fees = DEFAULT_FEES,
}) {
  const {
    pricePerNight,
    weekendPrice,
    cleaningFee = 0,
    weeklyDiscountBps = 0,
    monthlyDiscountBps = 0,
  } = pricing;
  integer(pricePerNight, 'pricePerNight');
  if (weekendPrice != null) integer(weekendPrice, 'weekendPrice');
  integer(cleaningFee, 'cleaningFee');
  for (const [name, value] of Object.entries({
    weeklyDiscountBps,
    monthlyDiscountBps,
    guestBps: fees.guestBps,
    hostBps: fees.hostBps,
    taxBps: fees.taxBps,
  }))
    integer(value, name, 10000);
  const perNight = nightRange(checkIn, checkOut).map((date) => ({
    date,
    price: integer(
      overrides[date] ?? (isWeekendNight(date) && weekendPrice ? weekendPrice : pricePerNight),
      'nightly rate',
    ),
  }));
  const nights = perNight.length;
  const accommodation = integer(
    perNight.reduce((sum, night) => sum + night.price, 0),
    'accommodation',
  );
  // The contracted monthly rate takes precedence on long stays, including historic listings.
  const lengthBps =
    nights >= 28 && monthlyDiscountBps ? monthlyDiscountBps : nights >= 7 ? weeklyDiscountBps : 0;
  let winningBps = lengthBps;
  let promotion;
  const leadDays = asOfDate
    ? (parseDateOnly(checkIn) - parseDateOnly(asOfDate)) / 86400000
    : undefined;
  for (const [kind, bps, days] of [
    ['early_bird', pricing.earlyBirdDiscountBps ?? 0, pricing.earlyBirdDays ?? 30],
    ['last_minute', pricing.lastMinuteDiscountBps ?? 0, pricing.lastMinuteDays ?? 3],
  ]) {
    integer(bps, kind + ' discount', 10000);
    integer(days, kind + ' threshold', 366);
    if (
      leadDays >= 0 &&
      bps > winningBps &&
      (kind === 'early_bird' ? leadDays >= days : leadDays <= days)
    ) {
      winningBps = bps;
      promotion = { kind, bps, thresholdDays: days, leadDays, asOfDate };
    }
  }
  const deduction = Math.round((accommodation * winningBps) / 10000);
  const lengthDiscount = promotion ? 0 : deduction;
  if (promotion) promotion.amount = deduction;
  const discounted = accommodation - deduction;
  const guestServiceFee = Math.round(((discounted + cleaningFee) * fees.guestBps) / 10000);
  const taxes = Math.round(((discounted + cleaningFee + guestServiceFee) * fees.taxBps) / 10000);
  const total = integer(discounted + cleaningFee + guestServiceFee + taxes, 'total');
  const hostServiceFee = Math.round(((discounted + cleaningFee) * fees.hostBps) / 10000);
  const hostPayout = discounted + cleaningFee - hostServiceFee;
  return {
    nights,
    perNight,
    accommodation,
    lengthDiscount,
    ...(promotion ? { promotion } : {}),
    discounted,
    cleaningFee,
    guestServiceFee,
    taxes,
    total,
    hostServiceFee,
    hostPayout,
  };
}
