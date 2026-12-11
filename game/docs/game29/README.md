# GAME29 — Furnace interface and workflow

The UI02 Furnace view presents existing processing rules through one catalogue-driven stock list. This is presentation work: no price, capacity, timing, selection priority, reward, accounting, scheduler or gameplay-save schema changes.

## Supported modes

| Mode | Manual workflow | Automatic workflow |
| --- | --- | --- |
| Private canonical | Raw, Polished and Refined cohorts; confirmation reserves a timed batch | Existing Tier 3–20 automation and saved resource/batch preferences |
| Private inherited | Existing immediate manual raw and processed sales | Existing raw-only Auto Furnace; explicit Modernise action remains in Factory |
| Untagged legacy | Existing raw-only manual sale | Existing raw Auto Furnace where owned |

Developer Furnace retains unlimited eligible manual capacity, its existing ×1,000 testing value and paused automation. Existing work is never bypassed. Historical inherited reservations retain their captured terms after explicit modernisation.

## Presentation and navigation

- Raw entries use Stone and the authoritative twenty-ore catalogue in tier order. Only positive available stock is selectable.
- Processed entries use the existing `InventoryModel.addProcessedLot` compatible-cohort grouping already used by the Furnace. This is a read-only projection; it never rewrites saved stock. Different historical values or Refine Counts remain separate.
- Refined details show immutable pre-Refiner basis, saved bonus ratio and current historical unit value. All fifteen output counts remain sellable where supported.
- All/Raw/Polished/Refined filters are transient. Zero-stock, blocked and precision-limited selections are explained. The existing 25%, 50% and 100% options remain; inherited/legacy Select controls remain compatible.
- GAME28 passes a full metadata key as a highlight hint. Furnace re-reads current stock before preparing a quote. The hint never sets a saved preference or starts processing.
- The automation summary names the saved preferences. **Manage Furnace & automation** routes to the existing Factory controls, preserving one set of live controls and all existing handlers.

## Quotes and confirmation

`canonicalSmeltQuote`, `developmentSmeltQuote` and `developmentPolishedSmeltQuote` remain authoritative. Quantity adapters call the existing `polishedSaleQuantity` or the inherited raw percentage/capacity expression. Untagged legacy displays its established known per-unit calculation, without inventing canonical timing or processed-stock support.

Confirmation displays mode/tier, cohort, available and selected amounts, capacity, unit Cash, total Cash, existing private Factory XP and timed-versus-immediate semantics. A transient intent binds the selected metadata, available amount, quote, mode, capacity and applicable XP level. The Confirm entry point rejects changed/absent stock or quotes and repeated submission. Existing transaction validation still runs afterward. Opening/cancelling does not consume stock; a failed write keeps the exact original candidate for the existing Retry action. Retry does not rebuild this presentation intent or recalculate the sale.

Tab stays within the active dialog, Escape cancels/closes, and focus returns to the invoking control where available. Confirmation makes the underlying selection dialog inert. No new live-region announcements duplicate the notification queue.

## Timing, caching and integration

`FurnaceViewModel.create(ORES, InventoryModel)` exposes `stock`, `key`, `metadata` and `options`. `options` delegates quotation to an injected existing-workflow adapter and preserves quote errors.

`FurnaceView.open/close/render/status/capture/validateConfirmation/cancelled` is the browser adapter. Keyed cards preserve their DOM identity and keyboard focus; unchanged dependencies skip stock rebuilding. Existing UI publication refreshes stock, and the existing canonical status refresh updates progress. There is no new interval. `snapshot()` provides bounded presentation diagnostics for regression tests.

Progress uses GAME25 `FactoryFeedbackModel.progress` and captured cycle timestamps/duration. A due reserved cycle reads **awaiting settlement**; a resolved cycle reads **completing**. Captured Cash is explicitly not yet paid. A full progress bar never settles a transaction. Legacy modes without canonical cycle metadata show honest active/idle status rather than fabricated canonical progress.

GAME25 effects, GAME26 motion/audio settings, GAME27 accounting and GAME28 ownership navigation remain in their existing paths. No new animation, sound, payout or persistence authority is introduced.

## Verification and evidence

The implementation PR records final syntax, Node, complete Chromium and GitHub Actions results. Focused tests exercise catalogue ordering, full cohort identity, all Refine Counts, quote delegation/errors, every viewport, keyboard/focus, caching, stale confirmations, failed reservation/output writes, exact Retry, active reload, duplicate confirmation, all three modes, Developer values, automation navigation and Rebirth. Existing regression suites retain the wider machine, save/recovery, statistics, effects and audio coverage.

These are genuine Chromium screenshots using controlled fixtures, not illustrative mockups or a naturally played account.

| Viewport | Available stock | Historical cohorts | Confirmation | Processing |
| --- | --- | --- | --- | --- |
| 2560×1440 | [Stock](stock-2560x1440.webp) | [Polished](polished-2560x1440.webp) | [Confirm](confirmation-2560x1440.webp) | [Progress](processing-2560x1440.webp) |
| 1920×1080 | [Stock](stock-1920x1080.webp) | [Polished](polished-1920x1080.webp) | [Confirm](confirmation-1920x1080.webp) | [Progress](processing-1920x1080.webp) |
| 1366×768 | [Stock](stock-1366x768.webp) | [Polished](polished-1366x768.webp) | [Confirm](confirmation-1366x768.webp) | [Progress](processing-1366x768.webp) |
| 1280×720 | [Stock](stock-1280x720.webp) | [Polished](polished-1280x720.webp) | [Confirm](confirmation-1280x720.webp) | [Progress](processing-1280x720.webp) |
| 1280×600 | [Stock](stock-1280x600.webp) | [Polished](polished-1280x600.webp) | [Confirm](confirmation-1280x600.webp) | [Progress](processing-1280x600.webp) |
| 768×1024 | [Stock](stock-768x1024.webp) | [Polished](polished-768x1024.webp) | [Confirm](confirmation-768x1024.webp) | [Progress](processing-768x1024.webp) |
| 390×844 | [Stock](stock-390x844.webp) | [Polished](polished-390x844.webp) | [Confirm](confirmation-390x844.webp) | [Progress](processing-390x844.webp) |

Additional states: [Refined metadata](refined-1920x1080.webp), [settled transaction](settled-1920x1080.webp), [automation controls](automation-1920x1080.webp), [empty stock after Rebirth](empty-1920x1080.webp).

Deferred: new Furnace mechanics, changes to automatic selection, physical placement/conveyors, mutations, rewards and public V2 migration. V1-226 covers this delivered UI scope; it does not mark broader V1-082 processing work complete.
