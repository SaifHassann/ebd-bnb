# Production build audit

Initial JavaScript (entry + home and all static imports, each file counted once): **213,951 bytes gzip** / 250,000. CSS, fonts and images are reported by Vite separately. Route cold loads include the entry and shared dependencies; warm navigation generally needs only uncached chunks.

Scanned 112 output files against configured private values, server-only environment names, Stripe secret prefixes and private-key markers: **0 findings**. Values are never included in this report.

| Route module | Own chunk gzip bytes | Cold JavaScript gzip bytes |
|---|---:|---:|
| src/pages/account/AccountPage.jsx | 1071 | 192024 |
| src/pages/account/PersonalInfoPage.jsx | 1669 | 205073 |
| src/pages/account/PrivacyPage.jsx | 2024 | 197008 |
| src/pages/account/SecurityPage.jsx | 4040 | 198605 |
| src/pages/admin/AdminListingsPage.jsx | 622 | 196131 |
| src/pages/admin/AnalyticsPage.jsx | 1614 | 304350 |
| src/pages/admin/AuditPage.jsx | 1002 | 195567 |
| src/pages/admin/BookingPage.jsx | 2006 | 311823 |
| src/pages/admin/BookingsPage.jsx | 857 | 306989 |
| src/pages/admin/ReportPage.jsx | 1476 | 307608 |
| src/pages/admin/ReportsPage.jsx | 780 | 306912 |
| src/pages/admin/ReviewQueuePage.jsx | 1495 | 196472 |
| src/pages/admin/SettingsPage.jsx | 1160 | 208344 |
| src/pages/admin/UserPage.jsx | 2919 | 309995 |
| src/pages/admin/UsersPage.jsx | 931 | 195496 |
| src/pages/auth/AuthPage.jsx | 2274 | 206793 |
| src/pages/auth/TwoFactorPage.jsx | 1096 | 192073 |
| src/pages/auth/VerifyEmailPage.jsx | 1118 | 191618 |
| src/pages/booking/CheckoutPage.jsx | 7865 | 213824 |
| src/pages/booking/NotificationsPage.jsx | 644 | 195209 |
| src/pages/booking/PaymentsPage.jsx | 758 | 195323 |
| src/pages/booking/ReceiptPage.jsx | 975 | 194315 |
| src/pages/booking/TripPage.jsx | 2471 | 205379 |
| src/pages/booking/TripsPage.jsx | 697 | 195262 |
| src/pages/credits/CreditsPage.jsx | 5223 | 195723 |
| src/pages/dev/MailPage.jsx | 1252 | 191752 |
| src/pages/error/AccessPage.jsx | 506 | 191006 |
| src/pages/error/NotFoundPage.jsx | 661 | 191161 |
| src/pages/home/HomePage.jsx | 768 | 213951 |
| src/pages/hosting/CalendarPage.jsx | 2473 | 194848 |
| src/pages/hosting/DraftEditorPage.jsx | 7899 | 212947 |
| src/pages/hosting/EarningsPage.jsx | 1513 | 307919 |
| src/pages/hosting/GuidebookPage.jsx | 1084 | 204523 |
| src/pages/hosting/InsightsPage.jsx | 1425 | 307831 |
| src/pages/hosting/ListingsPage.jsx | 1883 | 194345 |
| src/pages/hosting/PayoutsPage.jsx | 934 | 303467 |
| src/pages/hosting/ReservationsPage.jsx | 2344 | 205252 |
| src/pages/hosting/TodayPage.jsx | 1367 | 303708 |
| src/pages/listings/ListingPage.jsx | 6582 | 224378 |
| src/pages/messaging/InboxPage.jsx | 2998 | 203503 |
| src/pages/messaging/NotificationPreferencesPage.jsx | 1167 | 192417 |
| src/pages/messaging/QuickRepliesPage.jsx | 1580 | 196895 |
| src/pages/messaging/ScheduledMessagesPage.jsx | 1368 | 196683 |
| src/pages/profiles/ProfilePage.jsx | 1104 | 217797 |
| src/pages/reviews/HostingReviewsPage.jsx | 1034 | 211789 |
| src/pages/reviews/ReviewFormPage.jsx | 1731 | 208613 |
| src/pages/search/SearchPage.jsx | 299 | 213482 |
| src/pages/wishlists/SharedWishlistPage.jsx | 735 | 212578 |
| src/pages/wishlists/WishlistPage.jsx | 2343 | 214186 |
| src/pages/wishlists/WishlistsPage.jsx | 836 | 206424 |
