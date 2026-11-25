# Actual service query plans

Captured actual queries from API requests and scheduled jobs against the seeded database, then replayed with `explain("executionStats")`. No index hints or simplified replacement queries. Every winning plan uses an index and contains no COLLSCAN. Small seed measurements establish plan selection, not production-scale latency.

| Query | Indexes | Returned | Keys examined | Documents examined |
|---|---|---:|---:|---:|
| Search: text | title_text_address.city_text_address.region_text_address.country_text | 8 | 8 | 16 |
| Search: map bounds | publicLocation_2dsphere | 8 | 8 | 8 |
| Availability: reserved nights | listingId_1_date_1 | 3 | 3 | 3 |
| Availability: price overrides | listingId_1_date_1 | 1 | 1 | 1 |
| Bookings: guest | guestId_1_checkIn_1 | 2 | 5 | 5 |
| Bookings: host | status_1 | 2 | 6 | 5 |
| Inbox: all | guestId_1_lastMessageAt_-1, hostId_1_lastMessageAt_-1 | 4 | 4 | 4 |
| Inbox: guest | guestId_1_lastMessageAt_-1 | 4 | 4 | 4 |
| Inbox: host | hostId_1_lastMessageAt_-1 | 20 | 35 | 35 |
| Inbox: message cursor | conversationId_1_createdAt_-1 | 6 | 6 | 6 |
| Wishlist: public share digest | shareTokenHash_1 | 1 | 1 | 1 |
| Job: open review reminders | status_1_reviewWindowClosesAt_1 | 1 | 2 | 2 |
| Job: unsettled payments and refunds | payment.provider_1_payment.status_1, refunds.status_1 | 1 | 2 | 1 |
