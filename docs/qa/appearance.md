# Light and dark appearance verification

Chromium opened each of the 76 route and view cases as an identity that can reach it. Each case ran with system light and dark appearance at 375 and 1280 pixels. All 304 axe analyses finished with zero violations. The five reports record the route, identity, viewport, theme and individual results.

| Identity                                    | Views | axe analyses |
| ------------------------------------------- | ----: | -----------: |
| [Visitor](themes/visitor.json)              |    15 |           60 |
| [Unverified member](themes/unverified.json) |     1 |            4 |
| [Guest](themes/guest.json)                  |    18 |           72 |
| [Host](themes/host.json)                    |    29 |          116 |
| [Administrator](themes/admin.json)          |    13 |           52 |

The crawl exposed low contrast in the desktop account menu, skipped heading levels in search and reviews, ambiguous pagination and listing-quality landmarks, and missing or incomplete accessible names on property pins and calendar buttons. The corrected day buttons announce the visible day, date, price or availability. The unchanged booking and hosting journeys still select the intended dates.

The [appearance and price-filter journey](../../e2e/phase12.spec.js) also opens the filter dialog, runs axe in both themes, dismisses it with Escape, verifies that the explicit appearance survives reload, and restores the device preference. The [component tests](../../frontend/src/components/layout/ThemeToggle.test.jsx) cover the preference control. The [five-role route audit](route-audit.md) exercises access and layout separately with seeded and identity-only databases.
