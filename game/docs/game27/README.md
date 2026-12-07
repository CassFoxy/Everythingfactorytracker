# GAME27 — Statistics dashboard

The UI02 Statistics panel presents existing GAME19 records without changing event producers, gameplay state or save schema. Lifetime observations and This Rebirth share a stable section order. Current Cash and permanent XP/Level, Rebirth count, currency balances and unique Collection discoveries are explicitly separate from scoped activity.

## Sources and coverage

- Manual actions are `manualClicks`; resource quantities are `manualOutput`, `minerOutput` and separate materials. Base awards are after substitution, with duplicates shown separately. Processing is not counted as acquisition.
- Polisher totals retain their established coverage. Refiner ore/pass rows use saved attempts, survivors and destruction; Dust includes recorded awards from destroyed units.
- Raw, Polished and Refined Furnace tables show saved sold quantities and credited Cash. No historical price is recalculated.
- Economy keeps earnings, testing earnings, purchases, refunds and developer grants separate. XP and both currencies retain their source-specific records.
- History shows the latest 100 saved observed completions in reverse order, with UTC timestamps, Cash basis, captured Gain level and award. Bests and history are permanent in both scopes; no separate current-Rebirth bests or durations are invented.
- Coverage retains the original activation timestamp and baseline Rebirth count. Earlier unknown activity is not backfilled. Retained GAME09 Polished observations have a distinct explanation. Existing pre-GAME19 resource counters remain accessible under their original coverage, independent of scope.
- Play time, challenge consumers, Dust spending and other unimplemented producers remain unavailable. No rewards or public V2 migration are activated.

## Read-only presentation API

`StatisticsViewModel.create(ORES, GameplayStatisticsModel)` creates `snapshot(state, scope)`, `format(value)` and `utc(timestamp)`. The snapshot reads validated authoritative data. It returns balance cards, scoped summary cards and reusable grouped tables; it does not validate/migrate saves or issue events.

Formatting reuses GAME19's canonical decimal conversion. Integer resource aggregates use BigInt internally and return strings; accounting currency is never converted to Number. Exact values are grouped with separators. Large summary cards use explicitly approximate, truncated abbreviations; exact values remain in accessible labels and hover titles, and tables show exact recorded values.

`StatisticsView.render(state, scope)` runs through the existing committed publication path when Statistics is open. A dependency signature skips unchanged data. Stable cards/details are reused; only changed table contents are replaced. Expanded sections, scope and summary focus survive updates. There is no polling loop or separate store. `StatisticsView.open/close` handle focus containment/restoration; `snapshot()` exposes presentation build counts for deterministic tests.

GAME26's effective reduced/off CSS applies without new effects or preference changes. Scope buttons remain keyboard-focusable with `aria-pressed`; exact-value table regions can scroll horizontally on narrow screens. The modal scrolls internally and fits inside the viewport.

## Verification

Final syntax, full Node/Chromium and CI results are recorded in the implementation PR. Focused tests cover fresh/partial observations, two Rebirths, both scopes, high-value exact formatting, stable expansion, 100 unchanged renders, keyboard navigation, reload, inherited Polished coverage, failed writes/Retry and original-byte malformed statistics recovery. Existing GAME19 physical accounting regression tests remain unchanged apart from asserting the new accessible pressed-state scope control.

Screenshots are genuine Chromium captures from controlled fixtures. The fixtures deliberately include large accounting totals to exercise precision; they are not claims about a naturally played account. Seven overview and processing captures, plus a fresh-save capture, are included here.

| Viewport | Overview | Processing |
| --- | --- | --- |
| 2560×1440 | [Overview](overview-2560x1440.webp) | [Processing](processing-2560x1440.webp) |
| 1920×1080 | [Overview](overview-1920x1080.webp) | [Processing](processing-1920x1080.webp) |
| 1366×768 | [Overview](overview-1366x768.webp) | [Processing](processing-1366x768.webp) |
| 1280×720 | [Overview](overview-1280x720.webp) | [Processing](processing-1280x720.webp) |
| 1280×600 | [Overview](overview-1280x600.webp) | [Processing](processing-1280x600.webp) |
| 768×1024 | [Overview](overview-768x1024.webp) | [Processing](processing-768x1024.webp) |
| 390×844 | [Overview](overview-390x844.webp) | [Processing](processing-390x844.webp) |

[Fresh save / empty history](fresh-1920x1080.webp).

Additional inspected states: [This Rebirth](this-rebirth-1920x1080.webp), [exact economy totals](economy-1920x1080.webp), and [recorded Rebirth history](history-1920x1080.webp).
