# Production build audit

Initial JavaScript (entry + home and all static imports, each file counted once): **211,906 bytes gzip** / 250,000. CSS, fonts and images are reported by Vite separately. Route cold loads include the entry and shared dependencies; warm navigation generally needs only uncached chunks.

Scanned 111 output files against configured private values, server-only environment names, Stripe secret prefixes and private-key markers: **0 findings**. Values are never included in this report.

| Route module | Own chunk gzip bytes | Cold JavaScript gzip bytes |
|---|---:|---:|
| src/pages/account/AccountPage.jsx | 1086 | 190217 |
| src/pages/account/PersonalInfoPage.jsx | 1660 | 202909 |
| src/pages/account/PrivacyPage.jsx | 1071 | 189749 |
| src/pages/account/SecurityPage.jsx | 4037 | 196767 |
| src/pages/admin/AdminListingsPage.jsx | 615 | 194268 |
| src/pages/admin/AnalyticsPage.jsx | 1609 | 302524 |
| src/pages/admin/AuditPage.jsx | 997 | 193727 |
| src/pages/admin/BookingPage.jsx | 1898 | 306402 |
| src/pages/admin/BookingsPage.jsx | 849 | 305145 |
| src/pages/admin/ReportPage.jsx | 1476 | 305772 |
| src/pages/admin/ReportsPage.jsx | 772 | 305068 |
| src/pages/admin/ReviewQueuePage.jsx | 1492 | 194634 |
| src/pages/admin/SettingsPage.jsx | 1156 | 206505 |
| src/pages/admin/UserPage.jsx | 2872 | 308091 |
| src/pages/admin/UsersPage.jsx | 920 | 193650 |
| src/pages/auth/AuthPage.jsx | 2278 | 204975 |
| src/pages/auth/TwoFactorPage.jsx | 1088 | 190243 |
| src/pages/auth/VerifyEmailPage.jsx | 1133 | 189811 |
| src/pages/booking/CheckoutPage.jsx | 7853 | 211897 |
| src/pages/booking/NotificationsPage.jsx | 639 | 193369 |
| src/pages/booking/PaymentsPage.jsx | 750 | 193480 |
| src/pages/booking/ReceiptPage.jsx | 965 | 192390 |
| src/pages/booking/TripPage.jsx | 2463 | 202983 |
| src/pages/booking/TripsPage.jsx | 684 | 193414 |
| src/pages/credits/CreditsPage.jsx | 5238 | 193916 |
| src/pages/dev/MailPage.jsx | 1243 | 189921 |
| src/pages/error/AccessPage.jsx | 499 | 189177 |
| src/pages/error/NotFoundPage.jsx | 675 | 189353 |
| src/pages/home/HomePage.jsx | 911 | 211906 |
| src/pages/hosting/CalendarPage.jsx | 2434 | 192976 |
| src/pages/hosting/DraftEditorPage.jsx | 7401 | 210606 |
| src/pages/hosting/EarningsPage.jsx | 1505 | 306075 |
| src/pages/hosting/GuidebookPage.jsx | 1075 | 202692 |
| src/pages/hosting/InsightsPage.jsx | 1419 | 305989 |
| src/pages/hosting/ListingsPage.jsx | 1835 | 192464 |
| src/pages/hosting/PayoutsPage.jsx | 926 | 301628 |
| src/pages/hosting/ReservationsPage.jsx | 2333 | 202853 |
| src/pages/hosting/TodayPage.jsx | 1361 | 301879 |
| src/pages/listings/ListingPage.jsx | 6589 | 222313 |
| src/pages/messaging/InboxPage.jsx | 2992 | 201199 |
| src/pages/messaging/NotificationPreferencesPage.jsx | 1163 | 190592 |
| src/pages/messaging/QuickRepliesPage.jsx | 1575 | 195056 |
| src/pages/messaging/ScheduledMessagesPage.jsx | 1366 | 194847 |
| src/pages/profiles/ProfilePage.jsx | 1096 | 215460 |
| src/pages/reviews/HostingReviewsPage.jsx | 1018 | 209901 |
| src/pages/reviews/ReviewFormPage.jsx | 1721 | 206736 |
| src/pages/search/SearchPage.jsx | 290 | 211285 |
| src/pages/wishlists/WishlistPage.jsx | 1886 | 211772 |
| src/pages/wishlists/WishlistsPage.jsx | 832 | 204498 |
