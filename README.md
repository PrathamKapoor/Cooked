# Campus Table

A standalone food-ordering prototype for MPSTME Mumbai, seeded from the MIT-licensed [AI Website Cloner starter](https://github.com/JCodesMore/ai-website-cloner-template). The interface and branding are designed for Campus Table.

## Run

Use Node.js 24 or later.

```bash
npm ci
npm run dev
```

Open http://localhost:3000. Run `npm run check` for ESLint, TypeScript and a production build.

## Try the demo

- Select two momo dishes and compare the portions, sample ratings and totals. Open the Momo Junction bill and toggle the regular-price coupon and item offer.
- Activate a Large thali pass. Book a Jain thali for 1:40 pm. Open **Demo kitchen** from the footer, mark it ready, then confirm handoff with the order code. The pass records one meal used.
- Open **Group & events** for a single-browser roommate cart with two budgets or a 160-plate event request. Confirm the Jain and regular quantities in **Demo kitchen**.
- Open **Orders** for the resulting order history. The app stores demo state in this browser. A fresh browser profile starts empty.

## Party orders and food + Instamart

1. Open **Party**, choose Parle Pav House and enter a host name. Copy the invite and open it in a second browser profile. Both browsers must reach the same running Node server. For devices on your local network, run `npm run dev -- --hostname 0.0.0.0` on a trusted network and open the app by its LAN address before copying the link.
2. Add butter pav bhaji as the host. Save Jain as the guest’s preference and add two Jain packs. Each participant can select a supported preparation, attach a kitchen note, set a food budget and mark their own selection ready. All quantities become separate named packs.
3. As host, open **Instamart**, add masala chai, return to the party and select **One rider, two stops**. Try **Store delayed** or **Long detour** to see why the route becomes unavailable. Choose separate deliveries to proceed when the combined trip is ineligible.
4. Mark both participants ready and place the demo order. **Orders** shows the receipt, quantities and itemized shares. **Demo kitchen** shows prep counts and the individual packing list. To pair groceries with a meal for one, use **Pair with Instamart** from a dish bill or create a party without inviting additional participants.

Both categories keep their own basket lines and delivery fee in this prototype. Grocery charges go to the host. The rider scenario compares restaurant → Instamart → campus with separate deliveries. The combined example pays the illustrative food and grocery legs plus a stop premium. It models a 32-minute delivery versus 28 minutes for food alone, rejects long detours and excessive grocery waits, and caps the combined load. The example does not use live traffic, merchant inventory, dispatch, emissions or rider income data. A future pilot should measure rider earnings per active hour, actual detours, waiting, food arrival quality and late grocery pickups before asserting gains. Swiggy described Instamart riders as largely dedicated to its network in the August 2025 earnings call, so a real pilot would also need an eligible cross-trained rider pool. [Call transcript](https://bsmedia.business-standard.com/_media/bs/data/announcements/bse/06082025/a3352d61-aa36-4bbd-aaa6-788164ec0def.pdf#page=15)

The restaurant catalogue and prior campus flows still use demo data. Party rooms are written to `.campus-parties/` on one Node server, or the directory specified by `CAMPUS_PARTY_DIR`, and synchronize across browsers. Share invite links with demo participants only. Order history, kitchen view and the rest of the campus demo still use browser-local state. Payment, fulfilment, support and Swiggy/Instamart provider integrations are simulated. A production deployment would require durable multi-instance storage and staff authorization.

## Research notes

| Signal | Prototype decision |
| --- | --- |
| Swiggy already supports building one shared cart, as covered by [Moneycontrol](https://www.moneycontrol.com/news/business/startup/swiggy-launches-group-ordering-feature-that-allows-multiple-users-to-build-the-same-cart-12799594.html) and demonstrated in a [YouTube walkthrough](https://www.youtube.com/watch?v=_MshpWkmh34). | Extend the shared cart with personal budgets, explicit preparation, kitchen batching, and separately labelled packs. |
| A [Reddit discussion on cooking notes](https://www.reddit.com/r/swiggy/comments/1gvtk1r/how_to_check_cooking_instructions_history/) describes difficulty seeing the instruction after checkout. A [portion thread](https://www.reddit.com/r/swiggy/comments/1urrg60/insufficient_food_quantity/) describes uncertain sizing. | Keep the selected preparation and note on the receipt. Show pieces/weight where available, serving estimates, and listed allergens on the menu. |
| A [consumer forum complaint](https://www.consumercomplaints.in/swiggy-served-non-veg-food-at-place-of-vegetarian-order-c3207727) describes receiving a non-vegetarian item in place of a vegetarian one. A [Reddit grocery thread](https://www.reddit.com/r/swiggy/comments/1ps5c64/repeated_missing_items_in_instamart_orders/) describes missing items. | Show name and preparation on each meal pack and retain a separate grocery checklist. Identify kitchen-listed choices and disclose shared-kitchen cross-contact. |
| [Swiggy’s FY25 annual report](https://www.swiggy.com/corporate/wp-content/uploads/2025/07/Swiggy-AR-FY25_Interative_Spread-View_29.07.25.pdf#page=90) calls its opt-in batching feature Eco Saver. [Instamart checkout documentation](https://mcp.swiggy.com/builders/docs/reference/instamart/checkout/) covers grocery checkout. | Offer same-address, two-pickup delivery as a demo scenario with explicit consent and eligibility checks. |
| The [United Nations](https://www.un.org/en/observances/international-tea-day) lists International Tea Day on May 21. | Instamart highlights tea that day and uses Mumbai local time for the daily collection. Shelf Preview provides repeatable tea-day and nighttime scenarios. |

The forum and Reddit posts are individual accounts. X searches did not produce a relevant, verifiable customer result for this pass. The YouTube video was useful as a walkthrough of the existing feature. The home highlights, food search focus, grocery shelves and Three.js disco ball are original Campus Table interface elements.

Dish images are from Unsplash photo IDs 1563245372-f21724e3856d, 1562967914-608f82629710 and 1626700051175-6818013e1d4f. The thali photograph was generated for the demo.

The catalogue contains 6 fictional outlets and 12 sample dishes. Names, ratings,
reviews, service times and prices are demonstration fixtures. The locally
bundled photographs illustrate dish types. The app does not need an internet
connection while browsing the catalogue.

Additional photograph credits (CC BY-SA 4.0, cropped by the layout):

- [Pav Baji](https://commons.wikimedia.org/wiki/File:Pav_Baji.jpg) by Bhavana Homecook.
- [Paneer Butter Masala](https://commons.wikimedia.org/wiki/File:Paneer_Butter_Masala.jpg) by Krishnakerala.
- [Chicken Biryani in plate](https://commons.wikimedia.org/wiki/File:Chicken_Biryani_in_plate.jpg) by Chinchu.c.

[Creative Commons Attribution-ShareAlike 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
