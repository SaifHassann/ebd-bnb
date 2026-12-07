import {
  addDays,
  calculatePrice,
  CANCELLATION_POLICIES,
  DEFAULT_FEES,
  PROPERTY_TYPES,
  ROOM_TYPES,
} from '@ebd/shared';

export const ML_BOOKING_DATASET_KEY = 'ebdnb-synthetic-bookings-v1';
export const ML_BOOKING_DATASET_VERSION = 1;
export const ML_BOOKING_RECORD_COUNT = 2000;
export const ML_BOOKING_SEED = 503602;

const guestProfileCount = 500;
const baseCreatedDate = '2022-01-01';
const createdDateRangeDays = 1095;
const places = [
  { city: 'Cairo', region: 'Cairo', country: 'Egypt', rateFactor: 1.0 },
  { city: 'Giza', region: 'Giza', country: 'Egypt', rateFactor: 0.9 },
  { city: 'Alexandria', region: 'Alexandria', country: 'Egypt', rateFactor: 1.05 },
  { city: 'North Coast', region: 'Matrouh', country: 'Egypt', rateFactor: 1.35 },
  { city: 'Hurghada', region: 'Red Sea', country: 'Egypt', rateFactor: 1.25 },
  { city: 'Dahab', region: 'South Sinai', country: 'Egypt', rateFactor: 1.1 },
  { city: 'Luxor', region: 'Luxor', country: 'Egypt', rateFactor: 0.85 },
  { city: 'Aswan', region: 'Aswan', country: 'Egypt', rateFactor: 0.95 },
  { city: 'Berlin', region: 'Berlin', country: 'Germany', rateFactor: 1.85 },
];

function makeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

function choose(random, values) {
  return values[Math.floor(random() * values.length)];
}

function makeListings(random) {
  return Array.from({ length: 53 }, (_, index) => {
    const place = places[index % places.length];
    const propertyType = choose(random, PROPERTY_TYPES);
    const roomType = random() < 0.72 ? 'entire' : random() < 0.84 ? 'private' : 'shared';
    const capacity = randomInt(random, 1, 8);
    const pricePerNightCents = Math.round(randomInt(random, 4500, 18000) * place.rateFactor);
    const cancellationPolicy = choose(random, CANCELLATION_POLICIES);
    return {
      listingProfileId: 'SYN-LISTING-' + String(index + 1).padStart(3, '0'),
      city: place.city,
      region: place.region,
      country: place.country,
      propertyType,
      roomType,
      capacity,
      ratingAvg: Number((3.7 + random() * 1.3).toFixed(1)),
      reviewCount: randomInt(random, 0, 240),
      hostSuperhost: random() < 0.22,
      pricePerNightCents,
      weekendPriceCents: Math.round(pricePerNightCents * (1.05 + random() * 0.2)),
      cleaningFeeCents: randomInt(random, 0, 8000),
      weeklyDiscountBps: choose(random, [0, 0, 500, 700, 1000]),
      monthlyDiscountBps: choose(random, [0, 0, 1000, 1500, 2000]),
      earlyBirdDays: choose(random, [21, 30, 45, 60]),
      earlyBirdDiscountBps: choose(random, [0, 0, 500, 1000, 1500]),
      lastMinuteDays: choose(random, [1, 2, 3, 7]),
      lastMinuteDiscountBps: choose(random, [0, 0, 500, 1000]),
      cancellationPolicy,
      instantBook: random() < 0.7,
      petsAllowed: random() < 0.38,
    };
  });
}

function makeGuests(random, count) {
  return Array.from({ length: count }, (_, index) => ({
    guestProfileId: 'SYN-GUEST-' + String(index + 1).padStart(4, '0'),
    leadTimeFactor: 0.55 + random() * 1.35,
    partySizePreference: randomInt(random, 1, 5),
    familyLikelihood: random(),
    petLikelihood: random(),
    cancellationRisk: -0.45 + random() * 0.9,
    history: {
      previousBookings: 0,
      previousCancellations: 0,
      previousCompletedStays: 0,
      lastBookingAt: null,
    },
  }));
}

function bookingProbability({
  leadTimeDays,
  previousCancellations,
  previousCompletedStays,
  cancellationPolicy,
  type,
  guestCancellationRisk,
}) {
  const policyEffect =
    cancellationPolicy === 'flexible' ? 0.18 : cancellationPolicy === 'strict' ? -0.12 : 0;
  const logit =
    -1.45 +
    (leadTimeDays / 180) * 0.75 +
    Math.min(previousCancellations, 3) * 0.45 +
    policyEffect +
    (type === 'request' ? 0.12 : 0) +
    guestCancellationRisk -
    (previousCompletedStays > 0 ? 0.18 : 0);
  return 1 / (1 + Math.exp(-logit));
}

function partyFor(random, guest, listing) {
  const adults = Math.min(1 + Math.floor(random() * guest.partySizePreference), listing.capacity);
  let remaining = listing.capacity - adults;
  const family = guest.familyLikelihood > 0.55;
  const children =
    family && remaining > 0 && random() < 0.55 ? randomInt(random, 1, Math.min(2, remaining)) : 0;
  remaining -= children;
  const infants = family && remaining > 0 && random() < 0.12 ? 1 : 0;
  const pets = listing.petsAllowed && guest.petLikelihood > 0.7 && random() < 0.45 ? 1 : 0;
  return { adults, children, infants, pets };
}

function bookingNights(random) {
  const draw = random();
  if (draw < 0.5) return randomInt(random, 1, 3);
  if (draw < 0.85) return randomInt(random, 4, 7);
  if (draw < 0.97) return randomInt(random, 8, 14);
  return randomInt(random, 15, 21);
}

function specialRequests(random, party) {
  const ceiling = party.children || party.infants || party.pets ? 4 : 3;
  const request = random() + (ceiling === 4 ? 0.15 : 0);
  if (request < 0.46) return 0;
  if (request < 0.76) return 1;
  return randomInt(random, 2, ceiling);
}

function shuffle(random, records) {
  for (let index = records.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [records[index], records[other]] = [records[other], records[index]];
  }
  return records;
}

/** Generate a reproducible, synthetic booking dataset without personal data. */
export function generateSyntheticMlBookings({
  count = ML_BOOKING_RECORD_COUNT,
  seed = ML_BOOKING_SEED,
} = {}) {
  if (!Number.isSafeInteger(count) || count < 1)
    throw new RangeError('Booking count must be a positive safe integer');
  if (!Number.isSafeInteger(seed)) throw new RangeError('Seed must be a safe integer');

  const random = makeRandom(seed);
  const guests = makeGuests(random, Math.min(guestProfileCount, count));
  const listings = makeListings(random);
  const counts = guests.map(() => 1);
  for (let index = guests.length; index < count; index++)
    counts[randomInt(random, 0, counts.length - 1)] += 1;

  const records = [];
  for (const [guestIndex, guest] of guests.entries()) {
    const events = Array.from({ length: counts[guestIndex] }, () => {
      const offset = randomInt(random, 0, createdDateRangeDays - 1);
      const date = new Date(Date.parse(baseCreatedDate + 'T00:00:00.000Z') + offset * 86400000);
      date.setUTCHours(randomInt(random, 8, 21), randomInt(random, 0, 59), 0, 0);
      return date;
    }).sort((left, right) => left - right);

    for (const bookingCreatedAt of events) {
      const listing = choose(random, listings);
      const createdDate = bookingCreatedAt.toISOString().slice(0, 10);
      const leadTimeDays = Math.min(
        180,
        Math.round(randomInt(random, 0, 180) * guest.leadTimeFactor),
      );
      const checkIn = addDays(createdDate, leadTimeDays);
      const nights = bookingNights(random);
      const checkOut = addDays(checkIn, nights);
      const party = partyFor(random, guest, listing);
      const type = listing.instantBook && random() < 0.82 ? 'instant' : 'request';
      const previousBookings = guest.history.previousBookings;
      const previousCancellations = guest.history.previousCancellations;
      const previousCompletedStays = guest.history.previousCompletedStays;
      const daysSinceLastBooking = guest.history.lastBookingAt
        ? Math.max(
            1,
            Math.floor(
              (bookingCreatedAt.getTime() - guest.history.lastBookingAt.getTime()) / 86400000,
            ),
          )
        : null;
      const isCancelled =
        random() <
        bookingProbability({
          leadTimeDays,
          previousCancellations,
          previousCompletedStays,
          cancellationPolicy: listing.cancellationPolicy,
          type,
          guestCancellationRisk: guest.cancellationRisk,
        });
      const cancellationActor =
        isCancelled && random() < 0.08 ? 'host' : isCancelled ? 'guest' : null;
      const status = isCancelled
        ? cancellationActor === 'host'
          ? 'cancelled_by_host'
          : 'cancelled_by_guest'
        : 'completed';
      const cancellationReason = isCancelled
        ? choose(
            random,
            cancellationActor === 'host'
              ? ['host_unavailable', 'property_issue', 'other']
              : ['guest_plan_change', 'travel_disruption', 'price_change', 'other'],
          )
        : null;
      const pricing = {
        pricePerNight: listing.pricePerNightCents,
        weekendPrice: listing.weekendPriceCents,
        cleaningFee: listing.cleaningFeeCents,
        weeklyDiscountBps: listing.weeklyDiscountBps,
        monthlyDiscountBps: listing.monthlyDiscountBps,
        earlyBirdDays: listing.earlyBirdDays,
        earlyBirdDiscountBps: listing.earlyBirdDiscountBps,
        lastMinuteDays: listing.lastMinuteDays,
        lastMinuteDiscountBps: listing.lastMinuteDiscountBps,
      };
      const price = calculatePrice({
        checkIn,
        checkOut,
        asOfDate: createdDate,
        pricing,
        fees: DEFAULT_FEES,
      });
      const discountBps = price.accommodation
        ? Math.round(((price.accommodation - price.discounted) / price.accommodation) * 10000)
        : 0;
      const weekday = new Date(checkIn + 'T00:00:00.000Z').getUTCDay();

      records.push({
        datasetKey: ML_BOOKING_DATASET_KEY,
        datasetVersion: ML_BOOKING_DATASET_VERSION,
        sourceType: 'synthetic',
        guestProfileId: guest.guestProfileId,
        listingProfileId: listing.listingProfileId,
        type,
        status,
        bookingCreatedAt: bookingCreatedAt.toISOString(),
        checkIn,
        checkOut,
        leadTimeDays,
        checkInMonth: Number(checkIn.slice(5, 7)),
        checkInDayOfWeek: weekday,
        nights,
        adults: party.adults,
        children: party.children,
        infants: party.infants,
        pets: party.pets,
        guestCount: party.adults + party.children + party.infants,
        city: listing.city,
        region: listing.region,
        country: listing.country,
        propertyType: listing.propertyType,
        roomType: listing.roomType,
        listingCapacity: listing.capacity,
        listingRatingAvg: listing.ratingAvg,
        listingReviewCount: listing.reviewCount,
        hostSuperhost: listing.hostSuperhost,
        cancellationPolicy: listing.cancellationPolicy,
        instantBook: listing.instantBook,
        petsAllowed: listing.petsAllowed,
        pricePerNightCents: listing.pricePerNightCents,
        weekendPriceCents: listing.weekendPriceCents,
        cleaningFeeCents: listing.cleaningFeeCents,
        weeklyDiscountBps: listing.weeklyDiscountBps,
        monthlyDiscountBps: listing.monthlyDiscountBps,
        earlyBirdDays: listing.earlyBirdDays,
        earlyBirdDiscountBps: listing.earlyBirdDiscountBps,
        lastMinuteDays: listing.lastMinuteDays,
        lastMinuteDiscountBps: listing.lastMinuteDiscountBps,
        discountBps,
        currency: 'USD',
        previousBookings,
        previousCancellations,
        previousCompletedStays,
        daysSinceLastBooking,
        isRepeatGuest: previousBookings > 0,
        numberSpecialRequests: specialRequests(random, party),
        totalPriceCents: price.total,
        isCancelled,
        cancellationActor,
        cancellationReason,
      });

      guest.history.previousBookings += 1;
      if (isCancelled) guest.history.previousCancellations += 1;
      else guest.history.previousCompletedStays += 1;
      guest.history.lastBookingAt = bookingCreatedAt;
    }
  }

  shuffle(random, records);
  return records.map((record, index) => ({
    ...record,
    bookingId: 'SYN-BOOKING-' + String(index + 1).padStart(6, '0'),
  }));
}

export const ML_BOOKING_SUPPORTED_TASKS = Object.freeze({
  classification: { target: 'isCancelled' },
  regression: { target: 'totalPriceCents' },
  clustering: { groupingKey: 'guestProfileId' },
});

export const ML_BOOKING_SUPPORTED_PROPERTY_TYPES = PROPERTY_TYPES;
export const ML_BOOKING_SUPPORTED_ROOM_TYPES = ROOM_TYPES;
