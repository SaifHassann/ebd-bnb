# Production build audit

Initial JavaScript (entry + home and all static imports, each file counted once): **213,916 bytes gzip** / 250,000. CSS, fonts and images are reported by Vite separately. Route cold loads include the entry and shared dependencies; warm navigation generally needs only uncached chunks.

Scanned 112 output files against configured private values, server-only environment names, Stripe secret prefixes and private-key markers: **0 findings**. Values are never included in this report.

| Route module | Own chunk gzip bytes | Cold JavaScript gzip bytes |
|---|---:|---:|
| src/pages/account/AccountPage.jsx | 1071 | 192013 |
| src/pages/account/PersonalInfoPage.jsx | 1669 | 205062 |
| src/pages/account/PrivacyPage.jsx | 2024 | 197002 |
| src/pages/account/SecurityPage.jsx | 4041 | 198600 |
| src/pages/admin/AdminListingsPage.jsx | 623 | 196126 |
| src/pages/admin/AnalyticsPage.jsx | 1616 | 304343 |
| src/pages/admin/AuditPage.jsx | 1002 | 195561 |
| src/pages/admin/BookingPage.jsx | 2008 | 311802 |
| src/pages/admin/BookingsPage.jsx | 860 | 306986 |
| src/pages/admin/ReportPage.jsx | 1477 | 307603 |
| src/pages/admin/ReportsPage.jsx | 779 | 306905 |
| src/pages/admin/ReviewQueuePage.jsx | 1498 | 196469 |
| src/pages/admin/SettingsPage.jsx | 1161 | 208339 |
| src/pages/admin/UserPage.jsx | 2922 | 309992 |
| src/pages/admin/UsersPage.jsx | 932 | 195491 |
| src/pages/auth/AuthPage.jsx | 2270 | 206777 |
| src/pages/auth/TwoFactorPage.jsx | 1097 | 192063 |
| src/pages/auth/VerifyEmailPage.jsx | 1118 | 191607 |
| src/pages/booking/CheckoutPage.jsx | 7865 | 213794 |
| src/pages/booking/NotificationsPage.jsx | 643 | 195202 |
| src/pages/booking/PaymentsPage.jsx | 758 | 195317 |
| src/pages/booking/ReceiptPage.jsx | 975 | 194285 |
| src/pages/booking/TripPage.jsx | 2468 | 205350 |
| src/pages/booking/TripsPage.jsx | 694 | 195253 |
| src/pages/credits/CreditsPage.jsx | 5223 | 195712 |
| src/pages/dev/MailPage.jsx | 1252 | 191741 |
| src/pages/error/AccessPage.jsx | 507 | 190996 |
| src/pages/error/NotFoundPage.jsx | 661 | 191150 |
| src/pages/home/HomePage.jsx | 767 | 213916 |
| src/pages/hosting/CalendarPage.jsx | 2474 | 194838 |
| src/pages/hosting/DraftEditorPage.jsx | 7899 | 212936 |
| src/pages/hosting/EarningsPage.jsx | 1512 | 307912 |
| src/pages/hosting/GuidebookPage.jsx | 1083 | 204511 |
| src/pages/hosting/InsightsPage.jsx | 1425 | 307825 |
| src/pages/hosting/ListingsPage.jsx | 1883 | 194334 |
| src/pages/hosting/PayoutsPage.jsx | 934 | 303456 |
| src/pages/hosting/ReservationsPage.jsx | 2340 | 205222 |
| src/pages/hosting/TodayPage.jsx | 1367 | 303697 |
| src/pages/listings/ListingPage.jsx | 6578 | 224348 |
| src/pages/messaging/InboxPage.jsx | 2995 | 203495 |
| src/pages/messaging/NotificationPreferencesPage.jsx | 1168 | 192407 |
| src/pages/messaging/QuickRepliesPage.jsx | 1578 | 196887 |
| src/pages/messaging/ScheduledMessagesPage.jsx | 1367 | 196676 |
| src/pages/profiles/ProfilePage.jsx | 1102 | 217787 |
| src/pages/reviews/HostingReviewsPage.jsx | 1035 | 211784 |
| src/pages/reviews/ReviewFormPage.jsx | 1732 | 208603 |
| src/pages/search/SearchPage.jsx | 299 | 213448 |
| src/pages/wishlists/SharedWishlistPage.jsx | 735 | 212569 |
| src/pages/wishlists/WishlistPage.jsx | 2341 | 214175 |
| src/pages/wishlists/WishlistsPage.jsx | 836 | 206413 |
