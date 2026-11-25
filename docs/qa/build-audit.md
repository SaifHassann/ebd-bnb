# Production build audit

Initial JavaScript (entry + home and all static imports, each file counted once): **212,991 bytes gzip** / 250,000. CSS, fonts and images are reported by Vite separately. Route cold loads include the entry and shared dependencies; warm navigation generally needs only uncached chunks.

Scanned 112 output files against configured private values, server-only environment names, Stripe secret prefixes and private-key markers: **0 findings**. Values are never included in this report.

| Route module | Own chunk gzip bytes | Cold JavaScript gzip bytes |
|---|---:|---:|
| src/pages/account/AccountPage.jsx | 1071 | 191100 |
| src/pages/account/PersonalInfoPage.jsx | 1668 | 204148 |
| src/pages/account/PrivacyPage.jsx | 2023 | 196082 |
| src/pages/account/SecurityPage.jsx | 4042 | 197682 |
| src/pages/admin/AdminListingsPage.jsx | 624 | 195208 |
| src/pages/admin/AnalyticsPage.jsx | 1614 | 303425 |
| src/pages/admin/AuditPage.jsx | 1002 | 194642 |
| src/pages/admin/BookingPage.jsx | 2011 | 310885 |
| src/pages/admin/BookingsPage.jsx | 861 | 306069 |
| src/pages/admin/ReportPage.jsx | 1476 | 306684 |
| src/pages/admin/ReportsPage.jsx | 780 | 305988 |
| src/pages/admin/ReviewQueuePage.jsx | 1495 | 195547 |
| src/pages/admin/SettingsPage.jsx | 1159 | 207418 |
| src/pages/admin/UserPage.jsx | 2923 | 309075 |
| src/pages/admin/UsersPage.jsx | 932 | 194572 |
| src/pages/auth/AuthPage.jsx | 2270 | 205867 |
| src/pages/auth/TwoFactorPage.jsx | 1097 | 191150 |
| src/pages/auth/VerifyEmailPage.jsx | 1117 | 190693 |
| src/pages/booking/CheckoutPage.jsx | 7864 | 212877 |
| src/pages/booking/NotificationsPage.jsx | 644 | 194284 |
| src/pages/booking/PaymentsPage.jsx | 760 | 194400 |
| src/pages/booking/ReceiptPage.jsx | 974 | 193368 |
| src/pages/booking/TripPage.jsx | 2468 | 204291 |
| src/pages/booking/TripsPage.jsx | 695 | 194335 |
| src/pages/credits/CreditsPage.jsx | 5221 | 194797 |
| src/pages/dev/MailPage.jsx | 1250 | 190826 |
| src/pages/error/AccessPage.jsx | 504 | 190080 |
| src/pages/error/NotFoundPage.jsx | 660 | 190236 |
| src/pages/home/HomePage.jsx | 764 | 212991 |
| src/pages/hosting/CalendarPage.jsx | 2453 | 193900 |
| src/pages/hosting/DraftEditorPage.jsx | 7899 | 212017 |
| src/pages/hosting/EarningsPage.jsx | 1510 | 306992 |
| src/pages/hosting/GuidebookPage.jsx | 1084 | 203599 |
| src/pages/hosting/InsightsPage.jsx | 1426 | 306908 |
| src/pages/hosting/ListingsPage.jsx | 1882 | 193418 |
| src/pages/hosting/PayoutsPage.jsx | 934 | 302541 |
| src/pages/hosting/ReservationsPage.jsx | 2341 | 204164 |
| src/pages/hosting/TodayPage.jsx | 1366 | 302784 |
| src/pages/listings/ListingPage.jsx | 6577 | 223425 |
| src/pages/messaging/InboxPage.jsx | 2997 | 202439 |
| src/pages/messaging/NotificationPreferencesPage.jsx | 1165 | 191490 |
| src/pages/messaging/QuickRepliesPage.jsx | 1578 | 195967 |
| src/pages/messaging/ScheduledMessagesPage.jsx | 1363 | 195752 |
| src/pages/profiles/ProfilePage.jsx | 1099 | 216864 |
| src/pages/reviews/HostingReviewsPage.jsx | 1034 | 210865 |
| src/pages/reviews/ReviewFormPage.jsx | 1731 | 207687 |
| src/pages/search/SearchPage.jsx | 297 | 212524 |
| src/pages/wishlists/SharedWishlistPage.jsx | 735 | 211646 |
| src/pages/wishlists/WishlistPage.jsx | 2343 | 213254 |
| src/pages/wishlists/WishlistsPage.jsx | 838 | 205498 |
