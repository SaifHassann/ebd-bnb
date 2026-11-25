# Production build audit

Initial JavaScript (entry + home and all static imports, each file counted once): **212,035 bytes gzip** / 250,000. CSS, fonts and images are reported by Vite separately. Route cold loads include the entry and shared dependencies; warm navigation generally needs only uncached chunks.

Scanned 111 output files against configured private values, server-only environment names, Stripe secret prefixes and private-key markers: **0 findings**. Values are never included in this report.

| Route module | Own chunk gzip bytes | Cold JavaScript gzip bytes |
|---|---:|---:|
| src/pages/account/AccountPage.jsx | 1086 | 190343 |
| src/pages/account/PersonalInfoPage.jsx | 1662 | 203037 |
| src/pages/account/PrivacyPage.jsx | 1071 | 189875 |
| src/pages/account/SecurityPage.jsx | 4039 | 196906 |
| src/pages/admin/AdminListingsPage.jsx | 616 | 194408 |
| src/pages/admin/AnalyticsPage.jsx | 1611 | 302655 |
| src/pages/admin/AuditPage.jsx | 998 | 193865 |
| src/pages/admin/BookingPage.jsx | 1901 | 306540 |
| src/pages/admin/BookingsPage.jsx | 852 | 305285 |
| src/pages/admin/ReportPage.jsx | 1478 | 305911 |
| src/pages/admin/ReportsPage.jsx | 774 | 305207 |
| src/pages/admin/ReviewQueuePage.jsx | 1491 | 194770 |
| src/pages/admin/SettingsPage.jsx | 1158 | 206644 |
| src/pages/admin/UserPage.jsx | 2876 | 308234 |
| src/pages/admin/UsersPage.jsx | 923 | 193790 |
| src/pages/auth/AuthPage.jsx | 2266 | 205090 |
| src/pages/auth/TwoFactorPage.jsx | 1090 | 190371 |
| src/pages/auth/VerifyEmailPage.jsx | 1134 | 189938 |
| src/pages/booking/CheckoutPage.jsx | 7852 | 212025 |
| src/pages/booking/NotificationsPage.jsx | 639 | 193506 |
| src/pages/booking/PaymentsPage.jsx | 748 | 193615 |
| src/pages/booking/ReceiptPage.jsx | 965 | 192519 |
| src/pages/booking/TripPage.jsx | 2464 | 203128 |
| src/pages/booking/TripsPage.jsx | 683 | 193550 |
| src/pages/credits/CreditsPage.jsx | 5238 | 194042 |
| src/pages/dev/MailPage.jsx | 1243 | 190047 |
| src/pages/error/AccessPage.jsx | 501 | 189305 |
| src/pages/error/NotFoundPage.jsx | 675 | 189479 |
| src/pages/home/HomePage.jsx | 912 | 212035 |
| src/pages/hosting/CalendarPage.jsx | 2435 | 193103 |
| src/pages/hosting/DraftEditorPage.jsx | 7401 | 210732 |
| src/pages/hosting/EarningsPage.jsx | 1505 | 306212 |
| src/pages/hosting/GuidebookPage.jsx | 1076 | 202819 |
| src/pages/hosting/InsightsPage.jsx | 1419 | 306126 |
| src/pages/hosting/ListingsPage.jsx | 1835 | 192590 |
| src/pages/hosting/PayoutsPage.jsx | 928 | 301756 |
| src/pages/hosting/ReservationsPage.jsx | 2332 | 202996 |
| src/pages/hosting/TodayPage.jsx | 1361 | 302005 |
| src/pages/listings/ListingPage.jsx | 6590 | 222460 |
| src/pages/messaging/InboxPage.jsx | 2992 | 201342 |
| src/pages/messaging/NotificationPreferencesPage.jsx | 1162 | 190717 |
| src/pages/messaging/QuickRepliesPage.jsx | 1574 | 195192 |
| src/pages/messaging/ScheduledMessagesPage.jsx | 1366 | 194984 |
| src/pages/profiles/ProfilePage.jsx | 1095 | 215602 |
| src/pages/reviews/HostingReviewsPage.jsx | 1020 | 210044 |
| src/pages/reviews/ReviewFormPage.jsx | 1723 | 206868 |
| src/pages/search/SearchPage.jsx | 292 | 211415 |
| src/pages/wishlists/WishlistPage.jsx | 1888 | 211911 |
| src/pages/wishlists/WishlistsPage.jsx | 832 | 204624 |
