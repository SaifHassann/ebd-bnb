import { faker } from '@faker-js/faker';
import { addDays, dateInTimezone } from '@ebd/shared';
import { offsetLocation } from '../src/utils/publicLocation.js';

export const demoAccounts = [
  {
    firstName: 'Nour',
    lastName: 'Adel',
    email: 'guest@ebdbnb.test',
    password: 'Nile!Stay602',
    roles: ['guest'],
  },
  {
    firstName: 'Salma',
    lastName: 'Hassan',
    email: 'host@ebdbnb.test',
    password: 'Cedar!Home602',
    roles: ['guest', 'host'],
  },
  {
    firstName: 'Omar',
    lastName: 'Mansour',
    email: 'admin@ebdbnb.test',
    password: 'Atlas!Desk602',
    roles: ['guest'],
  },
];
export const fixtureId = (number) => number.toString(16).padStart(24, '0');
const places = [
  ['Cairo', 'Cairo', 'Zamalek', 31.2243, 30.0617, 'Nile views'],
  ['North Coast', 'Matrouh', 'Sidi Abdel Rahman', 28.746, 30.943, 'Beachfront'],
  ['Siwa', 'Matrouh', 'Siwa Oasis', 25.519, 29.204, 'Desert'],
  ['Cairo', 'Cairo', 'Garden City', 31.233, 30.033, 'City'],
  ['Cairo', 'Cairo', 'Maadi', 31.256, 29.96, 'City'],
  ['Cairo', 'Cairo', 'New Cairo', 31.476, 30.028, 'Amazing pools'],
  ['Giza', 'Giza', 'Nazlet El-Semman', 31.14, 29.98, 'Historic'],
  ['Alexandria', 'Alexandria', 'Stanley', 29.95, 31.235, 'Beachfront'],
  ['El Gouna', 'Red Sea', 'Abu Tig Marina', 33.674, 27.407, 'Beachfront'],
  ['Hurghada', 'Red Sea', 'El Kawther', 33.823, 27.192, 'Beachfront'],
  ['Dahab', 'South Sinai', 'Lighthouse', 34.517, 28.503, 'Beachfront'],
  ['Sharm El Sheikh', 'South Sinai', 'Naama Bay', 34.329, 27.914, 'Amazing pools'],
  ['Fayoum', 'Fayoum', 'Tunis Village', 30.491, 29.398, 'Countryside'],
  ['Luxor', 'Luxor', 'West Bank', 32.624, 25.715, 'Historic'],
  ['Aswan', 'Aswan', 'Gharb Soheil', 32.869, 24.064, 'Nile views'],
];
const berlin = [
  ['Kreuzberg', 13.403, 52.493],
  ['Mitte', 13.399, 52.527],
  ['Prenzlauer Berg', 13.424, 52.54],
  ['Friedrichshain', 13.454, 52.514],
];

export function buildFixtures(instant, privacySecret) {
  faker.seed(602);
  const users = [
    ...demoAccounts.map(({ password: _password, ...account }, index) => ({
      ...account,
      _id: fixtureId(index + 1),
    })),
    ...Array.from({ length: 42 }, (_, index) => ({
      _id: fixtureId(index + 4),
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      email: `demo-${index + 1}@ebdbnb.test`,
      roles: index < 12 ? ['guest', 'host'] : ['guest'],
    })),
  ].map((user) => ({
    ...user,
    emailVerifiedAt: instant,
    languages: ['English'],
    bio: 'I enjoy welcoming people and discovering new neighbourhoods.',
    createdAt: new Date(instant.getTime() - 365 * 86400000),
    updatedAt: instant,
  }));
  const listings = Array.from({ length: 53 }, (_, index) => {
    const isBerlin = index >= 45;
    const [city, region, neighbourhood, lon, lat, category] = isBerlin
      ? [
          'Berlin',
          'Berlin',
          berlin[(index - 45) % 4][0],
          berlin[(index - 45) % 4][1],
          berlin[(index - 45) % 4][2],
          'City',
        ]
      : places[index % places.length];
    const id = fixtureId(1001 + index);
    const title =
      ['Nile View Apartment', 'Beach House', 'Desert Eco-Lodge'][index] ??
      `${neighbourhood} ${['Retreat', 'Hideaway', 'Home'][index % 3]} ${index + 1}`;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const coordinates = [
      lon + faker.number.float({ min: -0.002, max: 0.002 }),
      lat + faker.number.float({ min: -0.002, max: 0.002 }),
    ];
    return {
      _id: id,
      hostId: index < 6 ? fixtureId(2) : fixtureId(4 + ((index - 6) % 12)),
      status: 'listed',
      title,
      description: `Settle into a relaxed stay in ${neighbourhood}, ${city}. Enjoy a comfortable living space, a well-equipped kitchen and a quiet place to rest after exploring the neighbourhood. This is a fictional university-project listing; the photographs are generic demo images.`,
      propertyType:
        index === 2
          ? 'eco_lodge'
          : city === 'Aswan'
            ? 'guesthouse'
            : index === 1
              ? 'house'
              : 'apartment',
      roomType: 'entire',
      categories: [category, ...(index % 7 === 0 ? ['Trending'] : [])],
      capacity: {
        guests: 2 + (index % 5),
        bedrooms: 1 + (index % 3),
        beds: 2 + (index % 3),
        bathrooms: 1 + (index % 2),
      },
      amenities: [
        'wifi',
        'kitchen',
        'air_conditioning',
        'smoke_alarm',
        'first_aid_kit',
        ...(index % 3 === 0 ? ['balcony'] : []),
      ],
      address: {
        line1: `${10 + index} Demo Lane`,
        city,
        region,
        country: isBerlin ? 'Germany' : 'Egypt',
        postalCode: isBerlin ? '10115' : '11511',
      },
      neighbourhood,
      location: { type: 'Point', coordinates },
      publicLocation: offsetLocation(id, coordinates, privacySecret),
      timezone: isBerlin ? 'Europe/Berlin' : 'Africa/Cairo',
      photos: Array.from({ length: 5 }, (_, photo) => ({
        _id: fixtureId(10000 + index * 5 + photo),
        url: `https://picsum.photos/seed/${slug}-${photo + 1}/1200/800`,
        caption: `Illustrative demo photograph ${photo + 1} for ${title}`,
        order: photo,
      })),
      pricing: {
        pricePerNight: 4500 + index * 250,
        weekendPrice: 5500 + index * 250,
        cleaningFee: 2000,
        weeklyDiscountBps: 1000,
        monthlyDiscountBps: 2000,
      },
      settings: {
        instantBook: index % 3 !== 2,
        minNights: 2,
        maxNights: 90,
        advanceNoticeDays: 0,
        bookingWindowMonths: 12,
        checkInFrom: '15:00',
        checkInTo: '22:00',
        checkOut: '11:00',
        cancellationPolicy: ['flexible', 'moderate', 'strict'][index % 3],
      },
      houseRules: {
        pets: index % 2 === 0,
        smoking: false,
        events: false,
        quietHours: '22:00–08:00',
        additional: 'Please respect the neighbours.',
      },
      safety: {
        smokeAlarm: true,
        carbonMonoxideAlarm: false,
        exteriorCamera: false,
        cameraDetails: '',
      },
      checkInInstructions: 'Private demo instructions: meet your host at the entrance.',
      ratingSummary: { avg: 0, count: 0 },
      publishedAt: new Date(instant.getTime() - index * 86400000),
      createdAt: instant,
      updatedAt: instant,
    };
  });
  const today = dateInTimezone(instant, 'Africa/Cairo');
  return {
    users,
    listings,
    overrides: [
      { _id: fixtureId(20001), listingId: fixtureId(1001), date: addDays(today, 14), price: 8000 },
    ],
    reservedNights: [
      {
        _id: fixtureId(30001),
        listingId: fixtureId(1001),
        date: addDays(today, 21),
        kind: 'block',
      },
    ],
  };
}
