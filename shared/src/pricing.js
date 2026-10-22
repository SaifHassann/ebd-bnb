import { DEFAULT_FEES } from './constants.js';
import { nightRange, isWeekendNight } from './dates.js';

function integer(value, label, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(value) || value < 0 || value > max)
    throw new RangeError(`${label} must be a nonnegative integer within range`);
  return value;
}

/** Pure quote in integer minor units; overrides are a date-to-price object. */
export function calculatePrice({
  checkIn,
  checkOut,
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
  const discountBps =
    nights >= 28 && monthlyDiscountBps ? monthlyDiscountBps : nights >= 7 ? weeklyDiscountBps : 0;
  const lengthDiscount = Math.round((accommodation * discountBps) / 10000);
  const discounted = accommodation - lengthDiscount;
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
    discounted,
    cleaningFee,
    guestServiceFee,
    taxes,
    total,
    hostServiceFee,
    hostPayout,
  };
}
