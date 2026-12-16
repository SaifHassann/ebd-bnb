# Production build audit

Initial JavaScript (entry + home and all static imports, each file counted once): **214,057 bytes gzip** / 250,000. CSS, fonts and images are reported by Vite separately. Route cold loads include the entry and shared dependencies; warm navigation generally needs only uncached chunks.

Scanned 112 output files against configured private values, server-only environment names, Stripe secret prefixes and private-key markers: **0 findings**. Values are never included in this report.

| Route module | Own chunk gzip bytes | Cold JavaScript gzip bytes |
|---|---:|---:|
| src/pages/account/AccountPage.jsx | 1071 | 192119 |
| src/pages/account/PersonalInfoPage.jsx | 1664 | 205168 |
| src/pages/account/PrivacyPage.jsx | 2030 | 197118 |
| src/pages/account/SecurityPage.jsx | 4032 | 198701 |
| src/pages/admin/AdminListingsPage.jsx | 622 | 196233 |
| src/pages/admin/AnalyticsPage.jsx | 1613 | 304444 |
| src/pages/admin/AuditPage.jsx | 1002 | 195671 |
| src/pages/admin/BookingPage.jsx | 2016 | 311939 |
| src/pages/admin/BookingsPage.jsx | 855 | 307092 |
| src/pages/admin/ReportPage.jsx | 1478 | 307715 |
| src/pages/admin/ReportsPage.jsx | 779 | 307016 |
| src/pages/admin/ReviewQueuePage.jsx | 1497 | 196578 |
| src/pages/admin/SettingsPage.jsx | 1167 | 208455 |
| src/pages/admin/UserPage.jsx | 2922 | 310101 |
| src/pages/admin/UsersPage.jsx | 930 | 195599 |
| src/pages/auth/AuthPage.jsx | 2283 | 206896 |
| src/pages/auth/TwoFactorPage.jsx | 1101 | 192173 |
| src/pages/auth/VerifyEmailPage.jsx | 1121 | 191716 |
| src/pages/booking/CheckoutPage.jsx | 7862 | 213919 |
| src/pages/booking/NotificationsPage.jsx | 641 | 195310 |
| src/pages/booking/PaymentsPage.jsx | 759 | 195428 |
| src/pages/booking/ReceiptPage.jsx | 971 | 194409 |
| src/pages/booking/TripPage.jsx | 2478 | 205490 |
| src/pages/booking/TripsPage.jsx | 691 | 195360 |
| src/pages/credits/CreditsPage.jsx | 5220 | 195815 |
| src/pages/dev/MailPage.jsx | 1256 | 191851 |
| src/pages/error/AccessPage.jsx | 507 | 191102 |
| src/pages/error/NotFoundPage.jsx | 661 | 191256 |
| src/pages/home/HomePage.jsx | 768 | 214057 |
| src/pages/hosting/CalendarPage.jsx | 2489 | 194960 |
| src/pages/hosting/DraftEditorPage.jsx | 7908 | 213052 |
| src/pages/hosting/EarningsPage.jsx | 1517 | 308028 |
| src/pages/hosting/GuidebookPage.jsx | 1081 | 204615 |
| src/pages/hosting/InsightsPage.jsx | 1426 | 307937 |
| src/pages/hosting/ListingsPage.jsx | 1886 | 194446 |
| src/pages/hosting/PayoutsPage.jsx | 933 | 303562 |
| src/pages/hosting/ReservationsPage.jsx | 2351 | 205363 |
| src/pages/hosting/TodayPage.jsx | 1367 | 303804 |
| src/pages/listings/ListingPage.jsx | 6585 | 224490 |
| src/pages/messaging/InboxPage.jsx | 2991 | 203596 |
| src/pages/messaging/NotificationPreferencesPage.jsx | 1165 | 192508 |
| src/pages/messaging/QuickRepliesPage.jsx | 1583 | 197000 |
| src/pages/messaging/ScheduledMessagesPage.jsx | 1365 | 196782 |
| src/pages/profiles/ProfilePage.jsx | 1099 | 217900 |
| src/pages/reviews/HostingReviewsPage.jsx | 1027 | 211889 |
| src/pages/reviews/ReviewFormPage.jsx | 1721 | 208701 |
| src/pages/search/SearchPage.jsx | 301 | 213590 |
| src/pages/wishlists/SharedWishlistPage.jsx | 738 | 212686 |
| src/pages/wishlists/WishlistPage.jsx | 2346 | 214294 |
| src/pages/wishlists/WishlistsPage.jsx | 839 | 206523 |
