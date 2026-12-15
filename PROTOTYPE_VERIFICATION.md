# Campus Table mock run

Production build on Next.js 16.4.6 with Node 24. ESLint and TypeScript passed. Chromium ran the application at 1440 px desktop and 390 px mobile.

- [x] Six fictional restaurants, 12 dishes, 18 image placements and the thali hero load
- [x] Restaurant selection, search, veg filter, empty state, price range and both sort options
- [x] Three-way dish comparison, ₹150/₹165 checkout math, persisted receipt and coupon threshold
- [x] Roommates: same outlet, ₹140 shares, over-budget rejection and ₹280 receipt
- [x] Pass tier guard, cancellation release, full slot, named Jain pickup and single-use handoff
- [x] 160-plate event rejects invalid split, confirms 70/90 and survives reload with other orders
- [x] Desktop and 390px mobile render, horizontal restaurant browsing and zero browser exceptions

A full slot now defaults to the next available time on opening the booking view. Real payments, live integrations and multi-device state were outside the simulated run.

## V3 party and Instamart verification

Node 24 and Next.js 16.4.6. `npm run check` passed ESLint, TypeScript and the production build. Served the built standalone app with the bundled public assets.

| Check | Verified behavior |
| --- | --- |
| Desktop and mobile Chromium | 1440 px host, 390 px guest, WebGL canvas, reduced-motion fallback, interactive highlights and the focused Food search |
| Two separate browser profiles | Invite copied and opened, two members synchronized, Jain preference filtered the menu, and the completed guest receipt reopened on reload |
| Combined delivery | Tea Day and nighttime shelves, grocery quantity in the party cart, on-route option, delayed-store fallback and three named packs with preparation and kitchen note in the ₹537 receipt |
| Orders and kitchen | Party order in history, grocery delivery details in the receipt and the aggregated kitchen prep count |
| API | Host and guest permissions, same-restaurant validation, incompatible preparation rejection, simultaneous item additions, budget check, long-detour fallback, retry-safe checkout and exact share reconciliation |
| Prior flows retested | ₹150/₹165 coupon comparison, Jain pickup, single thali-pass redemption, repeat handoff rejection and 70 Jain + 90 regular event confirmation |

Route timings and payout amounts are simulation fixtures. Production inventory, payments, rider assignment and live routing are outside the verified scope.
