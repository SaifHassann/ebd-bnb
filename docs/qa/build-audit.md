# Production build audit

Initial JavaScript (entry + home and all static imports, each file counted once): **213,935 bytes gzip** / 250,000. CSS, fonts and images are reported by Vite separately. Route cold loads include the entry and shared dependencies; warm navigation generally needs only uncached chunks.

Scanned 112 output files against configured private values, server-only environment names, Stripe secret prefixes and private-key markers: **0 findings**. Values are never included in this report.

| Route module | Own chunk gzip bytes | Cold JavaScript gzip bytes |
|---|---:|---:|
| src/pages/account/AccountPage.jsx | 1072 | 192027 |
| src/pages/account/PersonalInfoPage.jsx | 1670 | 205076 |
| src/pages/account/PrivacyPage.jsx | 2026 | 197014 |
| src/pages/account/SecurityPage.jsx | 4043 | 198612 |
| src/pages/admin/AdminListingsPage.jsx | 625 | 196138 |
| src/pages/admin/AnalyticsPage.jsx | 1615 | 304352 |
| src/pages/admin/AuditPage.jsx | 1002 | 195571 |
| src/pages/admin/BookingPage.jsx | 2012 | 311819 |
| src/pages/admin/BookingsPage.jsx | 862 | 306998 |
| src/pages/admin/ReportPage.jsx | 1477 | 307613 |
| src/pages/admin/ReportsPage.jsx | 782 | 306918 |
| src/pages/admin/ReviewQueuePage.jsx | 1496 | 196477 |
| src/pages/admin/SettingsPage.jsx | 1161 | 208349 |
| src/pages/admin/UserPage.jsx | 2922 | 310002 |
| src/pages/admin/UsersPage.jsx | 932 | 195501 |
| src/pages/auth/AuthPage.jsx | 2269 | 206790 |
| src/pages/auth/TwoFactorPage.jsx | 1098 | 192077 |
| src/pages/auth/VerifyEmailPage.jsx | 1119 | 191621 |
| src/pages/booking/CheckoutPage.jsx | 7866 | 213810 |
| src/pages/booking/NotificationsPage.jsx | 645 | 195214 |
| src/pages/booking/PaymentsPage.jsx | 760 | 195329 |
| src/pages/booking/ReceiptPage.jsx | 976 | 194301 |
| src/pages/booking/TripPage.jsx | 2469 | 205228 |
| src/pages/booking/TripsPage.jsx | 697 | 195266 |
| src/pages/credits/CreditsPage.jsx | 5223 | 195725 |
| src/pages/dev/MailPage.jsx | 1252 | 191754 |
| src/pages/error/AccessPage.jsx | 506 | 191008 |
| src/pages/error/NotFoundPage.jsx | 661 | 191163 |
| src/pages/home/HomePage.jsx | 769 | 213935 |
| src/pages/hosting/CalendarPage.jsx | 2473 | 194850 |
| src/pages/hosting/DraftEditorPage.jsx | 7896 | 212946 |
| src/pages/hosting/EarningsPage.jsx | 1513 | 307923 |
| src/pages/hosting/GuidebookPage.jsx | 1084 | 204525 |
| src/pages/hosting/InsightsPage.jsx | 1427 | 307837 |
| src/pages/hosting/ListingsPage.jsx | 1884 | 194348 |
| src/pages/hosting/PayoutsPage.jsx | 934 | 303469 |
| src/pages/hosting/ReservationsPage.jsx | 2344 | 205103 |
| src/pages/hosting/TodayPage.jsx | 1367 | 303710 |
| src/pages/listings/ListingPage.jsx | 6582 | 224370 |
| src/pages/messaging/InboxPage.jsx | 2997 | 203368 |
| src/pages/messaging/NotificationPreferencesPage.jsx | 1168 | 192420 |
| src/pages/messaging/QuickRepliesPage.jsx | 1582 | 196901 |
| src/pages/messaging/ScheduledMessagesPage.jsx | 1369 | 196688 |
| src/pages/profiles/ProfilePage.jsx | 1103 | 217805 |
| src/pages/reviews/HostingReviewsPage.jsx | 1035 | 211796 |
| src/pages/reviews/ReviewFormPage.jsx | 1731 | 208617 |
| src/pages/search/SearchPage.jsx | 299 | 213465 |
| src/pages/wishlists/SharedWishlistPage.jsx | 735 | 212582 |
| src/pages/wishlists/WishlistPage.jsx | 2344 | 214191 |
| src/pages/wishlists/WishlistsPage.jsx | 839 | 206429 |
