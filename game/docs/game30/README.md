# GAME30 — Shop and upgrade interface

The UI02 Shop presents the three existing private Cash upgrades through stable illustrated cards. Current and next effects, owned levels/caps, progress, exact prices and unavailable reasons remain visible. Each Buy 1 / Buy 10 / Max option shows the actual levels, resulting level, total cost and remaining Cash from `ManualShopModel.quote`. Buy 10 can purchase fewer levels. Precision failures disable the option without inventing a rounded estimate.

## Architecture and interaction

`ShopViewModel.create(ManualShopModel, PickaxeModel).rows(state, {pending, recovery})` is a read-only adapter. Names/caps/prices/quotes come from the existing model. Luck labels use `PickaxeModel.manualLuck(0, level)`; Power and duplication labels retain the existing renderer's approved effect expressions. It never purchases, accounts or persists.

`ShopView.render()` updates existing cards/buttons and caches relevant Cash, level, ownership and recovery dependencies. It is called by the existing UI update path; no timer or state authority is added. Stable DOM keeps keyboard focus; when the focused option becomes disabled, focus moves to its card. `snapshot()` exposes bounded render/card diagnostics for tests.

Existing purchase functions remain authoritative. A transient displayed-quote basis guards against stale Cash/level/mode/recovery information. The first changed-quote click refreshes and asks the player to review; it does not buy a different bulk quantity. Pointer double-activation and held-key repeats on private upgrade buttons are suppressed. A later intentional click may buy the next quoted levels. Private success text comes only through the existing successful publication/Retry feedback, reporting actual levels, new level and Cash spent. GAME20 remains the only notification queue.

Legacy cards retain their dedicated cost functions, owned counts, descriptions and single-purchase handlers. Their feedback describes the actual synchronous purchase and explicitly retains legacy autosave semantics; it does not promise private persist-before-publish guarantees. Existing level-based visibility remains. Factory management links and the separate Stardust/Rebirth interfaces remain unchanged.

## Owner-approved legacy-machine retirement

Droppers, Adders and Multipliers are retired from the private Miner-based factory. All three cards and the old Dropper overview are hidden; all three purchase handlers reject private-mode calls. The previously missing Adder guard and visibility boundary are now consistent with the other two. Original untagged legacy gameplay keeps its working machine purchases, costs and production.

Historical ownership is not deleted or converted into Miners, Polishers or Refiner entities. Save schemas, counters and validated compatibility rules are unchanged. Private Dropper production and Multiplier duplication already return before production/RNG and remain inactive.

**Unresolved historical Stone pricing:** private `updateUI` still derives `stoneValue = 1 + adders`, and existing Stone Furnace quotes use that value. Old private saves can contain legitimately purchased Adders. Removing that benefit would change established resource values, not merely retire a control. Under the owner's explicit exception for unresolved economy rules, GAME30 preserves the existing historical value behaviour and captured Furnace transactions. No new private Adder can be purchased. A separate owner policy is required before repricing that historical Stone stock/value; this ticket does not claim to remove the historical Adder value benefit.

## Compatibility and limits

No new saved fields, load-time writes, migration, refunds or conversions. No changes to RNG, upgrade formulas/caps/discounts, Stardust ownership, Rebirth rules, Factory timing or existing accounting. Private failed writes keep the exact candidate/bytes and block gameplay until controlled Retry succeeds. The UI cannot rebuild or replay that candidate. GAME26 motion preferences and all essential status text remain supported; no new animations or audio are introduced.

The Shop scrolls within the existing desktop panel. Mobile/tablet retain the dashboard's ordinary responsive scrolling. Exact large values wrap; full information is not restricted to hover. Inline purchase feedback remains visible on short-height desktops.

## Verification

- 40 JavaScript syntax checks and 683 Node tests passed locally.
- Focused Chromium checks cover all seven viewports, exact bulk quotes, actual purchases, stable DOM/cache, keyboard activation, reduced motion, no duplicate IDs/overflow, reload, failed write/repeated exact Retry, stale and repeated activation, caps, Rebirth and private/legacy retirement.
- The complete local Chromium suite passed 208 scenarios. The final GitHub Actions run is recorded in the implementation PR.
- No gameplay-save schema changes. Existing full regression coverage retains malformed-save recovery, original bytes, no load-time writes, statistics, notifications, permanent perks and machine transaction checks.

Screenshots are genuine Chromium captures with controlled Cash fixtures, not naturally played accounts or illustrative mockups. “Purchased” uses system reduced motion. Internal scrolling is intentional; not every card is visible simultaneously at short heights.

| Viewport | Quotes | After purchase / reduced motion |
| --- | --- | --- |
| 2560×1440 | [Quotes](quotes-2560x1440.webp) | [Purchased](purchased-2560x1440.webp) |
| 1920×1080 | [Quotes](quotes-1920x1080.webp) | [Purchased](purchased-1920x1080.webp) |
| 1366×768 | [Quotes](quotes-1366x768.webp) | [Purchased](purchased-1366x768.webp) |
| 1280×720 | [Quotes](quotes-1280x720.webp) | [Purchased](purchased-1280x720.webp) |
| 1280×600 | [Quotes](quotes-1280x600.webp) | [Purchased](purchased-1280x600.webp) |
| 768×1024 | [Quotes](quotes-768x1024.webp) | [Purchased](purchased-768x1024.webp) |
| 390×844 | [Quotes](quotes-390x844.webp) | [Purchased](purchased-390x844.webp) |
