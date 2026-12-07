# ebdnb synthetic booking dataset

`ebdnb-synthetic-bookings-v1.csv` contains 2,000 reproducible synthetic booking records for the separate AI coursework project. It contains no real guest names, contact details, account IDs, payment data, or booking history. The seed profiles and listings are fictional. Regenerate the same dataset with `npm run data:export:ml-bookings`.

The database loader writes only to the isolated `ml_booking_records` collection. It upserts by dataset key and booking ID and never clears, replaces, or modifies the marketplace `bookings` collection. To load it, set `MONGODB_URI` privately in `backend/.env` and run `npm run seed:ml-bookings`. Use `npm run seed:ml-bookings -- --dry-run` to inspect counts without connecting to MongoDB.

## Modeling targets

| Problem type   | Target / grouping                          | Suitable features                                                                                                                                                                                                                                                            |
| -------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Classification | `isCancelled`                              | Booking lead time, stay length, party size, booking type, city, property/room type, quoted rates, cancellation policy, instant-book setting, repeat-guest and prior-history counts. Do not include `status`, `cancellationActor`, or `cancellationReason` as input features. |
| Regression     | `totalPriceCents`                          | Check-in month/day, nights, guests, location, property/room type, nightly and weekend rates, cleaning fee, and discounts. Do not include the target itself or post-booking outcome fields.                                                                                   |
| Clustering     | Group on `guestProfileId`; no target label | Aggregate booking count, cancellation rate, average lead time, stay length, party size, nightly price, and special-request count per synthetic guest. Exclude the ID from the numeric feature matrix.                                                                        |

All prices are integer US cents. `bookingCreatedAt`, `checkIn`, and `checkOut` preserve the booking timeline; lead time is measured from the booking date to check-in. The dataset includes 500 pseudonymous synthetic guest profiles and 53 fictional listing profiles. `bookingId`, `guestProfileId`, and `listingProfileId` are generated IDs, not account identifiers.

## Course requirement note

The team reports that the TA approved using this synthetic dataset for the ML project. The file remains team-generated synthetic data, not a public dataset; do not describe it as publicly sourced. Preserve the TA confirmation with the submission. See `PLANS.md` for the recorded decision.
