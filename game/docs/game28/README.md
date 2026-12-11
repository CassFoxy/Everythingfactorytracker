# GAME28 — Inventory presentation

The UI02 Inventory presents existing ownership through five sections: Raw, Polished, Refined, Materials and Pickaxes. This is a read-only interface over GAME01–GAME27 data; no resource, pricing, processing, selection priority, transaction or save-schema rules change.

## Ownership and details

- `save.inventory` supplies available Stone and the twenty catalogue ores, including zero balances. Stable tier ordering comes from `ORES`; Stone is separate from Collection.
- `processedInventory.polished/refined` supplies available Lots. Every saved record is displayed, without merging or rewriting it. Full six-field cohort metadata identifies processed stock. Matching metadata records may appear separately; any occurrence index is only a presentation detail, never a processing authority.
- Polished values use saved `polishedValue`. Refined details show saved `preRefinerValue`, `refineBonus` and Count 1–15; resulting unit value uses the same noncompounding expression as the existing processed-value adapter. Negative bonuses are shown as their exact saved ratio. Count 15 offers no Refiner navigation.
- Raw values are explicitly catalogue base values, not a guaranteed Furnace payout. No speculative sale total is displayed.
- Materials and independent Pickaxe copies come from their existing ownership records. Default remains indestructible; crafted copies show current durability, broken state and equipment. The existing Crafting & Pickaxes screen retains every craft/equip/repair transaction.
- Machine queues, reserved inputs and saved resolved outcomes appear separately under **Inside machines — unavailable stock**. Pending Cash/Dust/output is labelled uncommitted. Inherited private Furnace batches retain their own input ownership; untagged legacy mode shows only reliable available raw stock.
- Collection quantities and lifetime Statistics are never used as inventory balances. Selling, processing and Rebirth keep their existing rules.

## Reusable API and navigation

`InventoryViewModel.create(ORES, InventoryModel, PickaxeModel, format)` provides `snapshot(state)`, `details(entry)`, `identity(lot)` and `find(state, stage, metadataKey)`. It reads validated state and returns independent presentation facts. Exact formatting reuses GAME27/GAME19 decimal formatting; no cross-cohort Number aggregation or new caps are introduced.

`InventoryView.open/close/render/select` owns the single Inventory presentation. The existing `updateUI` publication path refreshes an open panel; closed panels defer work. A dependency signature skips unchanged facts. Keyed rows preserve DOM identity, selected section and keyboard focus; removing unavailable stock clears its details. No new polling loop or persisted selection exists.

Navigation revalidates authoritative state and matching stock immediately before opening the existing Furnace, Polisher or Refiner interface. It does **not** set a saved machine preference, reserve input or start a sale. This matters because choosing a Polisher/Refiner preference can trigger automatic work. Players review selections in the existing controls. Missing stock and pending failed writes produce a non-destructive inline explanation. Furnace capacity, current modifiers and confirmation remain authoritative there.

Tabs support arrows/Home/End, Escape closes, Tab remains within visible controls, and closing restores focus. Details and exact quantities have accessible labels. GAME26 motion preferences are unchanged; no new animations or audio are added.

## Compatibility and verification

No load-time writes, migration, schema fields or defaults are added. Existing malformed-save recovery retains original bytes. UI rendering never publishes a prepared candidate. Failed writes retain old stock until exact Retry succeeds. Rebirth refreshes available stock while existing material/Pickaxe/Collection retention remains intact.

The implementation PR records final syntax, Node, Chromium and GitHub Actions results. New deterministic tests cover the catalogue, large values, all fifteen Refine Counts, distinct historical cohorts, reservations, pending outcomes, materials/Pickaxes and legacy views. Chromium scenarios cover all seven viewports, five sections, navigation, caching, keyboard, reduced motion, reload, reserved/resolved work, failed commit/Retry, stale cohorts, Rebirth and malformed-stock recovery.

Screenshots below are genuine Chromium captures using controlled fixtures, including intentionally large stock to exercise exact display. They are not a naturally played account.

| Viewport | Raw / exact quantity | Polished cohorts | Refined details |
| --- | --- | --- | --- |
| 2560×1440 | [Raw](raw-2560x1440.webp) | [Polished](polished-2560x1440.webp) | [Refined](refined-2560x1440.webp) |
| 1920×1080 | [Raw](raw-1920x1080.webp) | [Polished](polished-1920x1080.webp) | [Refined](refined-1920x1080.webp) |
| 1366×768 | [Raw](raw-1366x768.webp) | [Polished](polished-1366x768.webp) | [Refined](refined-1366x768.webp) |
| 1280×720 | [Raw](raw-1280x720.webp) | [Polished](polished-1280x720.webp) | [Refined](refined-1280x720.webp) |
| 1280×600 | [Raw](raw-1280x600.webp) | [Polished](polished-1280x600.webp) | [Refined](refined-1280x600.webp) |
| 768×1024 | [Raw](raw-768x1024.webp) | [Polished](polished-768x1024.webp) | [Refined](refined-768x1024.webp) |
| 390×844 | [Raw](raw-390x844.webp) | [Polished](polished-390x844.webp) | [Refined](refined-390x844.webp) |

Additional states: [fresh](fresh-1920x1080.webp), [Materials](materials-1920x1080.webp), [Pickaxes](pickaxes-1920x1080.webp), [reserved and pending work](reservations-1280x720.webp).

Deferred: capacity, additional sorting/filtering, mutations/relics, new processing shortcuts and public V2 migration. No rewards or new gameplay have been activated.

GAME29 extends Furnace navigation with a transient full-metadata highlight hint. The Furnace independently revalidates stock and quotes; navigation still does not set a saved selection or consume input. See [Furnace integration](../game29/README.md).
