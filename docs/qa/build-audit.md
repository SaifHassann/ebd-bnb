# Production build audit

Initial JavaScript (entry + home and all static imports, each file counted once): **212,015 bytes gzip** / 250,000. CSS, fonts and images are reported by Vite separately. Route cold loads include the entry and shared dependencies; warm navigation generally needs only uncached chunks.

Scanned 111 output files against configured private values, server-only environment names, Stripe secret prefixes and private-key markers: **0 findings**. Values are never included in this report.

| Route module | Own chunk gzip bytes | Cold JavaScript gzip bytes |
|---|---:|---:|
| src/pages/account/AccountPage.jsx | 1085 | 190329 |
| src/pages/account/PersonalInfoPage.jsx | 1659 | 203021 |
| src/pages/account/PrivacyPage.jsx | 1071 | 189862 |
| src/pages/account/SecurityPage.jsx | 4037 | 196878 |
| src/pages/admin/AdminListingsPage.jsx | 615 | 194379 |
| src/pages/admin/AnalyticsPage.jsx | 1608 | 302634 |
| src/pages/admin/AuditPage.jsx | 996 | 193837 |
| src/pages/admin/BookingPage.jsx | 1899 | 306514 |
| src/pages/admin/BookingsPage.jsx | 847 | 305254 |
| src/pages/admin/ReportPage.jsx | 1476 | 305883 |
| src/pages/admin/ReportsPage.jsx | 771 | 305178 |
| src/pages/admin/ReviewQueuePage.jsx | 1490 | 194743 |
| src/pages/admin/SettingsPage.jsx | 1155 | 206615 |
| src/pages/admin/UserPage.jsx | 2872 | 308202 |
| src/pages/admin/UsersPage.jsx | 921 | 193762 |
| src/pages/auth/AuthPage.jsx | 2265 | 205074 |
| src/pages/auth/TwoFactorPage.jsx | 1087 | 190355 |
| src/pages/auth/VerifyEmailPage.jsx | 1133 | 189924 |
| src/pages/booking/CheckoutPage.jsx | 7854 | 212010 |
| src/pages/booking/NotificationsPage.jsx | 638 | 193479 |
| src/pages/booking/PaymentsPage.jsx | 744 | 193585 |
| src/pages/booking/ReceiptPage.jsx | 967 | 192504 |
| src/pages/booking/TripPage.jsx | 2463 | 203090 |
| src/pages/booking/TripsPage.jsx | 683 | 193524 |
| src/pages/credits/CreditsPage.jsx | 5238 | 194029 |
| src/pages/dev/MailPage.jsx | 1243 | 190034 |
| src/pages/error/AccessPage.jsx | 499 | 189290 |
| src/pages/error/NotFoundPage.jsx | 675 | 189466 |
| src/pages/home/HomePage.jsx | 911 | 212015 |
| src/pages/hosting/CalendarPage.jsx | 2434 | 193089 |
| src/pages/hosting/DraftEditorPage.jsx | 7400 | 210718 |
| src/pages/hosting/EarningsPage.jsx | 1505 | 306186 |
| src/pages/hosting/GuidebookPage.jsx | 1075 | 202805 |
| src/pages/hosting/InsightsPage.jsx | 1419 | 306100 |
| src/pages/hosting/ListingsPage.jsx | 1834 | 192576 |
| src/pages/hosting/PayoutsPage.jsx | 928 | 301743 |
| src/pages/hosting/ReservationsPage.jsx | 2332 | 202959 |
| src/pages/hosting/TodayPage.jsx | 1359 | 301990 |
| src/pages/listings/ListingPage.jsx | 6589 | 222423 |
| src/pages/messaging/InboxPage.jsx | 2993 | 201310 |
| src/pages/messaging/NotificationPreferencesPage.jsx | 1163 | 190705 |
| src/pages/messaging/QuickRepliesPage.jsx | 1572 | 195164 |
| src/pages/messaging/ScheduledMessagesPage.jsx | 1364 | 194956 |
| src/pages/profiles/ProfilePage.jsx | 1096 | 215569 |
| src/pages/reviews/HostingReviewsPage.jsx | 1017 | 210012 |
| src/pages/reviews/ReviewFormPage.jsx | 1722 | 206851 |
| src/pages/search/SearchPage.jsx | 290 | 211394 |
| src/pages/wishlists/WishlistPage.jsx | 1886 | 211880 |
| src/pages/wishlists/WishlistsPage.jsx | 831 | 204610 |
