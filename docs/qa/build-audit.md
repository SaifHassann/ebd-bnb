# Production build audit

Initial JavaScript (entry + home and all static imports, each file counted once): **213,000 bytes gzip** / 250,000. CSS, fonts and images are reported by Vite separately. Route cold loads include the entry and shared dependencies; warm navigation generally needs only uncached chunks.

Scanned 112 output files against configured private values, server-only environment names, Stripe secret prefixes and private-key markers: **0 findings**. Values are never included in this report.

| Route module | Own chunk gzip bytes | Cold JavaScript gzip bytes |
|---|---:|---:|
| src/pages/account/AccountPage.jsx | 1070 | 191107 |
| src/pages/account/PersonalInfoPage.jsx | 1667 | 204155 |
| src/pages/account/PrivacyPage.jsx | 2024 | 196090 |
| src/pages/account/SecurityPage.jsx | 4041 | 197688 |
| src/pages/admin/AdminListingsPage.jsx | 625 | 195216 |
| src/pages/admin/AnalyticsPage.jsx | 1614 | 303432 |
| src/pages/admin/AuditPage.jsx | 1003 | 194650 |
| src/pages/admin/BookingPage.jsx | 2006 | 310884 |
| src/pages/admin/BookingsPage.jsx | 859 | 306074 |
| src/pages/admin/ReportPage.jsx | 1475 | 306690 |
| src/pages/admin/ReportsPage.jsx | 780 | 305995 |
| src/pages/admin/ReviewQueuePage.jsx | 1497 | 195556 |
| src/pages/admin/SettingsPage.jsx | 1161 | 207427 |
| src/pages/admin/UserPage.jsx | 2923 | 309082 |
| src/pages/admin/UsersPage.jsx | 932 | 194579 |
| src/pages/auth/AuthPage.jsx | 2268 | 205871 |
| src/pages/auth/TwoFactorPage.jsx | 1096 | 191157 |
| src/pages/auth/VerifyEmailPage.jsx | 1116 | 190700 |
| src/pages/booking/CheckoutPage.jsx | 7862 | 212881 |
| src/pages/booking/NotificationsPage.jsx | 642 | 194289 |
| src/pages/booking/PaymentsPage.jsx | 758 | 194405 |
| src/pages/booking/ReceiptPage.jsx | 972 | 193372 |
| src/pages/booking/TripPage.jsx | 2466 | 204288 |
| src/pages/booking/TripsPage.jsx | 694 | 194341 |
| src/pages/credits/CreditsPage.jsx | 5221 | 194805 |
| src/pages/dev/MailPage.jsx | 1250 | 190834 |
| src/pages/error/AccessPage.jsx | 503 | 190087 |
| src/pages/error/NotFoundPage.jsx | 660 | 190244 |
| src/pages/home/HomePage.jsx | 765 | 213000 |
| src/pages/hosting/CalendarPage.jsx | 2472 | 193927 |
| src/pages/hosting/DraftEditorPage.jsx | 7899 | 212025 |
| src/pages/hosting/EarningsPage.jsx | 1509 | 306998 |
| src/pages/hosting/GuidebookPage.jsx | 1083 | 203606 |
| src/pages/hosting/InsightsPage.jsx | 1425 | 306914 |
| src/pages/hosting/ListingsPage.jsx | 1881 | 193425 |
| src/pages/hosting/PayoutsPage.jsx | 934 | 302549 |
| src/pages/hosting/ReservationsPage.jsx | 2339 | 204161 |
| src/pages/hosting/TodayPage.jsx | 1364 | 302790 |
| src/pages/listings/ListingPage.jsx | 6576 | 223425 |
| src/pages/messaging/InboxPage.jsx | 2994 | 202439 |
| src/pages/messaging/NotificationPreferencesPage.jsx | 1164 | 191497 |
| src/pages/messaging/QuickRepliesPage.jsx | 1577 | 195973 |
| src/pages/messaging/ScheduledMessagesPage.jsx | 1363 | 195759 |
| src/pages/profiles/ProfilePage.jsx | 1099 | 216867 |
| src/pages/reviews/HostingReviewsPage.jsx | 1035 | 210870 |
| src/pages/reviews/ReviewFormPage.jsx | 1731 | 207692 |
| src/pages/search/SearchPage.jsx | 298 | 212533 |
| src/pages/wishlists/SharedWishlistPage.jsx | 735 | 211653 |
| src/pages/wishlists/WishlistPage.jsx | 2339 | 213257 |
| src/pages/wishlists/WishlistsPage.jsx | 837 | 205505 |
