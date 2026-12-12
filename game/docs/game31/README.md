# GAME31 — Factory management

The Factory uses the four existing UI02 tabs. Changing categories returns the internal pane to its top. The Furnace dock opens the existing GAME29 interface. The Mining Shop and stock links use the existing Shop and GAME28 Inventory navigation.

## Ownership and actions

- The selected Miner and Polisher IDs live in the existing transient variables in game.js. Manage selects an owned machine. Details moves focus to its controls. Selecting a machine never buys or reserves anything.
- Five Miner cards use the saved slot access flags and Miner ownership. Slot access, the Mining Power I prerequisite, Unlock Miners and buying a machine remain separate actions. The existing controls quote tier and local Ore Luck upgrades, recorded investment and resale.
- Three Polisher cards use the same selection treatment. The selected workshop separates available raw ore, individually owned queue lots, held input and pending Polished output. A queue requires explicit batch selection. The Inventory link opens raw stock.
- The singleton Refiner uses RefinerModel probabilities for the incoming count and captured effects during processing. When idle, the preview uses the preference and current effects. Destroyed inputs may still earn Dust. Count 15 remains terminal.
- The permanent Furnace shows capacity, automation and captured progress alongside the original GAME29 settings. Inherited saves retain their existing Modernise control. No additional quotation or processing path exists.

FactoryViewModel reads GAME25 progress. Reserved work can reach its deadline before resolution. Resolved work awaits settlement. The view cannot advance either phase. FactoryView updates stable elements during the existing coalesced UI02 refresh. Slot content keys exclude the clock. The existing progress bars keep updating. No new timer, persisted selection or transaction data is needed.

Purchases, upgrades, queues and sales retain their existing validators and confirmations. The post-publication focus hook uses the surviving selection or an available control on the active tab, including after exact Retry. GAME30 private retirement remains in force. Original legacy mode remains separate. Historical Adder ownership, Stone valuation and captured prices are preserved pending a separate economy decision. Engine removal, grid placement and conveyors are deferred.

## Chromium evidence

Real dashboard captures from the deterministic browser fixture. The clock advances 1.2 seconds into the selected Miner cycle. Tablet and phone use reduced motion. Short displays use internal Factory scrolling and the Details shortcut. Screenshots are WebP encodings of the Chromium frames.

| Viewport | Review |
|---|---|
| 2560 × 1440 | [Active Miners and selected upgrade controls](miners-2560x1440.webp) |
| 1920 × 1080 | [Selection](miners-1920x1080.webp) · [Busy and idle Polishers, queue and resale](queue-1920x1080.webp) |
| 1366 × 768 | [Fresh access](fresh-1366x768.webp) · [Two owned slots](miners-1366x768.webp) · [Resale confirmation](sale-1366x768.webp) |
| 1280 × 720 | [Slots](miners-1280x720.webp) · [Refiner risk and held input](risk-1280x720.webp) |
| 1280 × 600 | [Short Factory pane](miners-1280x600.webp) |
| 768 × 1024 | [Tablet](miners-768x1024.webp) · [Idle Furnace](furnace-768x1024.webp) |
| 390 × 844 | [Mobile selection](miners-390x844.webp) · [Polisher controls](queue-390x844.webp) |

## Verification

Run the repository syntax, Node and browser scripts. The focused Node file is [factory-interface.test.cjs](../tests/factory-interface.test.cjs). It covers timing boundaries, queue guidance, captured risk inputs and terminal eligibility. Set TEFI_SMOKE_SCOPE=game31 for the focused [Chromium scenarios](../tests/browser-smoke.cjs) and TEFI_UI_SCREENSHOTS to a writable output directory for PNGs.

The seven sizes exercise all four categories, keyboard activation, focus and DOM continuity through refresh, unchanged saved bytes during navigation, failed sale writes, exact Retry, duplicate Retry suppression, viewport fit, unique IDs and browser errors. A separate case checks pending Polished output before settlement and the Inventory link afterward. Existing suites exercise economics, stale commands, machine lifecycles, recovery, reload, Rebirth and legacy play.
