## GAME22 — Base Ore Collection presentation

No new save fields or migration. `oreCollection` remains the authoritative cumulative acquisition map in supported private and untagged saves. Completion is derived from positive counts for exactly the 20 `ORES` keys; Stone, materials and processed variants do not count. No history is inferred from inventory. Existing validation, recoverable bytes, no-load-write behaviour and persist-before-publish Retry are unchanged. Selling, processing and Rebirth retain these counters. Collection selection, progress percentage and rendered details are transient UI only. GAME20 discovery facts carry a transient resource ID for navigation after successful commit. No public V2 activation.

## GAME23 — Achievement compatibility and durable claims

No schema/version changes or additional saved fields. The existing six-ID `achievements` map remains the only unlock/claim authority; reveal derives from any unlocked record. Valid legacy Booleans still complete to `{unlocked: value, claimed: false}` after validation, without writing on load. Previously claimed records are never downgraded or re-earned. Existing malformed-state recovery retains original bytes.

Private claim actions validate the full authoritative state, change only the target's claimed flag on an independent candidate and use `developmentCommand`. Failed writes retain the exact candidate and bytes, with no speculative claim or award. Retry publishes once. Claims reject locked, unknown and already claimed IDs. No reward, economic bonus or statistics consumer is activated. Untagged legacy claim persistence remains on its existing save path.

`achievementStats.totalOresMined` remains a manual-action counter, not ore quantity; the UI says “manual actions” while preserving historical achievement descriptions. Rebirth retains existing counters and unlock/claim records. GAME20 alone delivers private committed unlock notifications; initial load/reload never reconstructs a notification backlog. See [GAME23](game23/README.md).

## GAME21-FIX — Issue #63 canonical-only milestone policy

The later owner decision in Issue #63 supersedes historical-display retention. Only Reference G's 250 thresholds drive gameplay, counts, UI and notifications in both supported modes. Private schema-1 saves use the validated `milestoneProgress` record; absent records derive silently from retained XP-derived Factory Level plus exact-match true old flags. Original private `factoryMilestones` flags may remain inert data, never a parallel schedule or visible history.

Untagged legacy saves remain untagged schema 1 with no private/V2 fields. Validated milestone flags are interpreted in memory into the canonical `factoryMilestones` map using retained actual Factory Level and exact matches. Unmatched keys are ignored and omitted on normal subsequent writes. All unrelated state remains intact. No load-time localStorage write, opt-in conversion, nearest-threshold substitution, rewards or compensation occurs. Original bytes remain recoverable; malformed input enters recovery. Private commits and exact Retry remain atomic. See [MILESTONE_CONTRACT.md](MILESTONE_CONTRACT.md). Public V2 remains gated.

## GAME20 — transient committed-state notifications

No persisted fields or save version change. The `miner-1` writer calls the presentation adapter after publishing a successfully persisted candidate, including an exact failed-write retry. Initial load establishes state without replaying discoveries, levels, achievements or milestones. Queue dismissal, expiry and detail navigation never write progression or statistics. Recovery/reset clears transient notices; ordinary confirmation/recovery overlays pause or suppress their presentation. Untagged legacy popups remain separate. See GAME_BIBLE section 3.21 for queue and milestone-reveal semantics.

## V1-GAME19 — observed gameplay statistics

The private profile expands the exact statistics namespace while preserving both GAME09 polishedOutput maps. Exact earlier Polished-only records receive separately labelled zero observations in memory; no stored bytes are rewritten on open. Unknown extensions and malformed partial records recover instead of being replaced. Balances, actual XP, historical counters and prior Rebirths are not backfilled into new event totals.

[The GAME19 field/event contract](GAMEPLAY_STATISTICS_CONTRACT.md) defines all maps, currency sources, exact decimal-string accounting totals, coverage, bounded observed Rebirth history and reset rules. Cash/Stardust balances and machine payments remain unchanged Numbers. Currency totals can represent legitimate high-tier histories exactly; internal BigInt never enters the save. All observations share their gameplay candidate and exact failed-write retry.

Play time remains gated pending active/idle/hidden-tab policy. Challenges and public V2 remain inactive. Established Polished counters retain their earlier observed coverage; the interface explicitly distinguishes it from new GAME19 observations.

## V1-GAME18 — private manual Cash Shop

Schema 1 / miner-1 now requires shop: miningPower (integer 0–75), miningLuck (0–150), miningDuplication (0–100), minerUnlocked (Boolean). Unlock Miner requires Power >= 1. Only an exact earlier two-field Shop with Power 0/1 receives paired absent Luck/Duplication zero defaults in memory. Partial extensions, malformed values and unknown fields reject through preserved-byte recovery. Opening a save does not write the completion. Untagged legacy mode remains separate.

Each target uses CashPricingModel on its original exponential raw price, without Factory Discount. Shared Buy 1/10/Max quotes sum rounded payable integers using internal BigInt; Number conversion and final Cash debit must be exact. One developmentCommand commits Cash and the final level. No investment ledger or BigInt is saved. Failed writes retain the original candidate/bytes; Retry never requotes.

Manual Luck is (1 + 0.05 × Shop level) × intrinsic Pickaxe Luck, applied to accessible tier and within-tier weights. Quantity uses full raw Pickaxe Power plus 2 × Power level before the 0.25 factor and fractional roll. After one possible material substitution, each remaining base unit independently rolls 0.005 × Duplication level once. Materials and new duplicates never roll again. Final ore quantity drives existing XP/Collection counters, with one click and one durability hit. The same candidate captures all random outcomes and breakage fallback; Retry never rerolls. Automated machines are unchanged.

Rebirth resets all three levels and Miner unlock, retaining GAME17 Pickaxes, equipment, damage, materials, identities and permanent perks. Material-specific XP, Ore Value/Stone policy, broader statistics, challenges and public V2 remain gated.

# Save schema version 1 — accepted persistence foundation

## V1-GAME17 — private Pickaxes and Materials

Schema 1 / `miner-1` activates all eight Reference A recipes and the existing `manual` Pickaxe-copy ownership shape. `materials` is exactly `{wood,scrap,metal}` with non-negative integer Counts. Supported earlier private saves with this entire field absent, no crafted copies and zero Pickaxe Durability ownership receive zero materials in memory only. Missing materials with activated Pickaxe/perk evidence, partial records and malformed collisions reject into preserved-byte recovery. No ore history is converted into materials; untagged legacy saves remain separate.

Crafted IDs use the shared global entity sequence. Validation checks unique numeric allocations across machines and Pickaxes, both monotonic counters, exact copy fields, tiers 1–8, remaining durability against the current rounded maximum, equipment ownership and manual-order history. Default is the reserved `pickaxe:default` identity and never stores Infinity. Broken copies remain owned at zero; no independent broken/equipped flags are accepted.

Mining uses full-precision Pickaxe Power, separate manual Luck and tier locks. One 15% substitution roll replaces one base resource with Wood/Scrap/Metal at conditional 60/30/10 probabilities, except the first guaranteed Stone action. The replaced unit awards no ore XP or Collection progress. Material-specific XP is an unimplemented reward consumer pending approval, not a defined zero-XP material value. Broader material acquisition statistics remain separately gated. The existing manual achievement counter still counts one click, not resource quantity.

Craft, equip, broken-only repair, mining and Durability purchases prepare independent full-state candidates and use the existing persist-before-publish writer. Mining awards, material ownership, one durability loss and deterministic break fallback commit together. Retry retains the exact candidate/bytes and does not reroll, allocate another ID or charge twice. Equipment fallback uses tier, remaining hits, last manual order, then lowest numeric ID; automatic changes never consume an equip sequence.

Pickaxe Durability levels 0–100 are now purchasable through the shared Stardust commands. A bulk purchase applies the net difference between old/new rounded maxima to each usable copy, preserving damage; broken copies stay zero. Repairs consume 31 named raw ores and ceil(95% of the original material recipe), restoring the current rounded maximum without changing identity or equipment. Rebirth retains materials, copies, damage, broken state, equipment, manual history, perk ownership and counters. This supersedes GAME16's private Durability gate only; Discount/Capacity pricing, further Cash Shop upgrades, material XP and public V2 remain unimplemented.

## V1-GAME16 — private permanent Stardust perks

Schema 1 / miner-1 adds one required `permanentPerks` ownership record with exactly the fourteen Reference J IDs in `PermanentPerkModel`. Thirteen trees are purchasable; `pickaxeDurability` must remain zero until durable Pickaxe gameplay exists. Discount and Furnace Capacity have no active purchase definition. Legacy `permanentBonuses` and `cycleBonuses` remain separate compatibility data, never purchased perk levels. Supported older private saves with the entire namespace absent receive zero ownership in memory only; existing partial, unknown, malformed or gated ownership rejects into recovery. Missing ownership with purchase-grant evidence also rejects. Untagged saves are unchanged.

Reference J pricing schedule v1 freezes the individual rounded prices, including Preservation's 1.484168297348115 curve. Cached immutable prices/prefix totals support Buy 1, Buy 10 (up to the affordable requested sequence) and Max Affordable. One full-state transaction debits exact Stardust hundredths and publishes ownership only after persistence. Unrepresentable balances reject; a failed write retains the exact candidate and serialized bytes, blocks conflicting commands and retries without quoting again. No purchase history, balances or perk levels are inferred from legacy aliases.

New machine purchases with nonzero Preservation carry optional immutable `preservationLevelAtPurchase` (integer 0–25, no greater than currently retained ownership). Absence means the historical zero-Preservation baseline. The starting tier is capped by machine type. Exact paid tier histories begin at starting tier + 1; Local Ore Luck still begins at zero. The grant never creates a payment or refund entitlement. Existing ownership does not change when Preservation is bought. Purchases, replacements and later paid upgrades retain this provenance; resale still uses only actual qualifying payments. Rebirth retains all perks and restores the permanent Furnace to min(20, max(1, Preservation level)).

Miner, Polisher, Refiner and canonical Furnace reservations capture the purchased levels in their existing effect contexts. Strict validators permit older captured levels but reject values above retained ownership. Miner/Furnace version-1 contexts additionally permit `factoryXPLevel` (0–10000); absent means zero for older cycles. The legacy Furnace compatibility context remains unchanged and settles its old terms once. Factory XP and result XP remain integer Counts: the existing final Math.round award convention applies once after the exact 0.04%-per-level multiplier. Smelting counts remain input quantities, independent of XP Gain. Polishers and Refiners still award zero XP. No historical XP is multiplied.

Overall Luck affects automated tier selection only; permanent Ore Luck combines with local Luck for within-tier selection. Stone floor/T4 access and output quantity remain canonical. Polisher and Refiner value levels bind new historical Lots without repricing stock. Refiner saved itemOutcomes must contain zero or the captured Yield's permitted whole/ceil Dust quantities; resolution still uses three independent rolls per input and commit never rerolls. Furnace Value applies once after its tier multiplier and before Developer ×1,000; Furnace/Miner Speed bind new durations. Stardust Gain affects only future Rebirth payouts. Owned perks survive Rebirth without a refund.

GAME15 still requires explicit Furnace modernisation before the first Rebirth, so earning and spending Stardust does not silently convert inherited Furnace saves or their historical batches. Public V2, Discount pricing, Furnace Capacity, durable Pickaxe gameplay, challenges, broader statistics and grid/conveyors remain gated. This section supersedes earlier private-profile Level-0 restrictions only for the consumers implemented here.

## V1-GAME15 — private core Rebirth and Stardust

Schema 1 / miner-1 adds required top-level stardust (finite non-negative Number with at most two decimal places) and rebirthCount (finite non-negative integer). Fresh defaults are both zero. Only supported earlier private saves with BOTH fields absent receive paired zero completion in memory; partial or malformed fields reject into preserved-byte recovery. Loading never writes the completion by itself. Untagged legacy mode is unchanged. No historical Rebirth is reconstructed.

Eligibility uses current unspent Cash ≥ $1,000,000. Reference H payout uses full-precision 10 + 5 × log2(max(1,Cash/1,000,000)), rounded only at the end to hundredths; effective Stardust Gain is 0. Existing bonus aliases are never perk ownership. Internal BigInt hundredths add awards exactly; conversion back to Number must round-trip to the same hundredths. Rebirth count increments exactly. No BigInt is saved and no arbitrary balance cap replaces representability checks.

One signature-bound confirmation validates the entire current state and Cash basis. One developmentCommand candidate awards Stardust, increments count, zeroes available raw inventory and the two implemented Shop fields, empties processed inventory, removes all Miners/Polishers/Refiner and their queued/reserved/resolved work without settlement, and resets the complete thisRebirth.polishedOutput map. Lifetime processing counts and legacy lifetime counters remain unchanged. No resale code, RNG, achievement rewards or new earnings counters run.

Canonical factory.furnace must already exist: older inherited private Furnaces must explicitly use Modernise Furnace first. Rebirth never performs that conversion. Retain permanent Furnace ID, preferences and nextCycleSequence; clear cycle, queue and selection and restore Tier 1 at effective Preservation 0. Global identities and Miner slot access never reset. Retain actual XP and derive Level, Collection, existing achievement/claim/milestone flags, Gem Dust, the whole supported manual state (including first action), Developer Tools, permanent bonuses/cosmetics and other supported retained data. Existing inactive compatibility aliases are not reinterpreted as Shop/perk purchases. This profile currently supports only the Default Pickaxe and has no live material/crafting or Cash Earned This Rebirth owner; preserve inert extension data without claiming those consumers or broader statistics are activated.

Milestones remain tracked before reveal; private navigation reveals after rebirthCount > 0. No new catalogue/rewards or permanent perk shop is activated. Failed writes retain the exact candidate/bytes, publish no reset or reward and block conflicting commands until Retry. Successful publication clears transient machine/sale selections; removed IDs and cleared cycles cannot settle later. Repeat Rebirths retain and add Stardust and require the normal $1m eligibility again. Public V2, permanent perk transactions, challenges, grid and conveyors remain separate.

## V1-GAME14 — private Refiner resale and replacement

The owner resolves R1 for schema-1 / miner-1 only. Confirmed idle resale removes the singleton and credits floor(50% of its validated recorded purchase/tier investment). Reserved work, including due-but-still-reserved work, returns its original Polished or Refined input Lots unchanged through InventoryModel in the same Cash/removal transaction. It generates no Dust, destruction, output or events. Accepted command order governs; a deadline does not force resolution ahead of sale.

Already-resolved work commits its saved itemOutcomes, survivors and Dust through the normal GAME12 atomic commit first. Ownership remains and a fresh confirmation is required. No reroll or resolved-input restitution is permitted. Failure retains the exact pending candidate/bytes and blocks conflicting commands until controlled Retry.

Confirmation binds canonical ID, complete machine signature, refund and input summary. Full-state validation and exact integer checks precede any publication. Nonrepresentable Cash credits or cohort quantity additions reject without changing assets. The model's fractional historical-payment behavior is unchanged; this profile still requires canonical actual purchase/tier payments.

Replacement uses the existing $25,000 purchase model, a new global ID, Tier 1, fresh investment, null selection/cycle and cycle sequence 1. Global identity never rewinds. Completed stock, historical values, Dust, other machines and Furnace preferences/work remain owned. No saved sale intent, refund receipt or sold record is introduced. Supported older private saves, both GAME13 Furnace formats, and separate untagged legacy mode remain supported without reset. This is not public V2 activation, Rebirth policy or challenge integration.

## V1-GAME13 — private canonical Furnace activation

Fresh schema-1 / miner-1 games own the permanent canonical factory.furnace record at Tier 1. The exact record is FurnaceUpgradeCandidateModel's id, tier, autoEnabled, resourceMode, batchMode, selection, queue (empty), nextCycleSequence and cycle. Identity is furnace:permanent; no purchase, resale ledger or global entity allocation exists. Tier 1–20 upgrades use the canonical model and validated idle projection while retaining active work.

**Explicit one-way conversion:** supported earlier private saves without factory.furnace continue in their inherited mode until the player selects **Modernise Furnace**. Merely loading does not translate or rewrite them. The command validates the whole old snapshot, maps furnaceTier indices 0→1, 1→2, 2→3, and copies automation/resource/batch preferences. It charges/refunds nothing. The six consumed legacy Furnace fields (furnaceTier and autoFurnaceBatch/StartTime/Enabled/Mode/BatchMode) are removed from the candidate; canonical saves containing either authority alongside the other reject. Default completion never recreates them. No receipt, selection index or cached quote is persisted. Untagged legacy saves are not converted. Miners, Polishers, Refiner, Dust, inventory, progression and tools are preserved.

A valid old active batch is already reserved: copy its raw Lots, saved unit values, original start and 10,000ms duration into cycle 1 with the approved legacyFurnaceV1 context; next sequence is 2. Do not deduct inputs again or apply new value/capacity rules. Its original maximum is 10,000 units. It completes once; **new canonical Tier 3 batches have capacity 150, not 10,000**. An empty old batch produces no cycle. Invalid timestamps, quantities, format or ownership go to preserved-byte recovery. Conversion failures retain the exact candidate/bytes and old visible authority for controlled Retry. Reloading converted state never translates it again.

**Processing:** Tiers 1–2 require manual reservation; Tiers 3–20 permit automatic reservation only when autoEnabled is true. Stopping changes future reservations only. Raw stock uses this profile's existing raw value basis (including its unchanged Stone basis); Polished uses captured polishedValue; Refined uses preRefinerValue × (1+refineBonus). FurnaceModel applies the captured tier multiplier exactly once. No current Polisher/Refiner modifiers reprice history. Timing and capacity come directly from FurnaceModel at reservation.

Automatic selection spans available raw and processed stock, filters stoneOnly/oresOnly/oresStone, sorts descending final unit value, then ascending ore ID and Refine Count, then stable canonical Lot metadata. Compatible Lots are grouped without merging distinct values. available permits partial batches; full waits for capacity. Selection consumes no queued/reserved or unresolved output. One central scheduler visits numeric machine IDs then the permanent Furnace; it uses the latest committed snapshot. One overdue cycle may finish on reload; newly reserved work starts now, never at an overdue historical deadline.

**Atomicity:** reservation removes available input and stores immutable Lots, exact saleUnitValues, context, timestamp and full-precision duration. Resolution saves outputs:[], captured cashDelta, per-item factoryXPDelta, gemDustDelta:0 and matching smelted events. Validation derives every result field from saved inputs/values; commit credits Cash, existing per-item Furnace XP and oresSmelted, applies existing progression checks and clears the cycle in one write. No mining/discovery or processing-statistics event is issued. Saved raw unit prices are captured facts, not recomputed from a later catalogue. This validation is not an anti-tamper signature.

DEV01 remains a private manual override: unlimited owned input and exactly ×1,000 after the normal captured Furnace value. Its existing validated Boolean is retained during active work; mode switches reject until the cycle clears. Normal metadata validation is reused per unit for this explicit capacity exception; no Infinity, extra tier, alternate context or extra XP multiplier is introduced. Auto reservations pause. Old legacy batches cannot coexist with this override.

Every candidate uses the existing full-state writer. Failed reservation, resolution, commit, conversion or upgrade publishes nothing and retains exact serialized bytes for Retry; conflicting commands are blocked. Cash/quantity overflow or precision loss rejects before publication. Supported older private saves stay loadable without reset. Public V2 migration, cross-tab transactional guarantees, grid placement, Rebirth and challenge integration remain unimplemented. This section supersedes earlier private three-tier/manual-only processed-sale boundaries only after conversion (or for fresh canonical games).



## V1-GAME12 — private Refiner and Refined economy

The owner approved the singleton Refiner, all Tier 1–10 upgrades, direct processed-cohort reservation, Refine Counts 1–15 and manual Refined Furnace sales within saveVersion 1 / developmentProfile "miner-1". No public V2 migration or legacy Multiplier conversion occurs. Existing Miners, Polishers, processed cohorts, statistics, tools and normal Furnace ownership remain unchanged.

Fresh profile states include factory.refiner:null and gemDust:0. For a supported earlier miner-1 state, **both fields absent** is the known pre-Refiner capability boundary: complete them together without writing on load or inferring processing history from inventory. One present field, malformed values or conflicting ownership fail recovery; untagged legacy saves do not receive this completion. Gem Dust is a finite non-negative integer Count; exact credit checks reject overflow/quantity loss. No spending or other currency conversion is activated.

The Refiner uses the canonical singleton entity, selection without amount, global identity counter, actual purchase/tier ledger and per-machine cycle sequence. Purchase costs $25,000; targets 2–10 use RefinerModel/CashPricingModel. All independent machine IDs are included in validation/projections. Upgrades use a validated idle calculator projection and copy only Cash/tier/investment back, preserving active work. Selection is a preference, may name absent stock and cannot consume Count 15. No queue or resale control exists.

**Approved GAME12 result extension:** a Refiner resolved CycleResult requires itemOutcomes in addition to outputs, cashDelta, factoryXPDelta, gemDustDelta and events. It is a dense ordered array with exactly one plain {dust,destroyed} record for each input unit, traversing inputs in array order. In this profile dust is exactly 0 or 1 and destroyed is Boolean; all four effect levels are 0. The array is generated using three independent explicit rolls per unit through RefinerModel.evaluateItem. It is evidence of saved physical outcomes, not an authenticated RNG log. Load validates structurally possible outcomes without rerolling. No other machine gains this field.

Result validation reconstructs the exact expected aggregate output, Dust sum and physical events from inputs, bound context and itemOutcomes. Events have canonical {type,resourceId,stage,refineCount,amount}: stage refined, attempted output count (incoming+1), matching ore; one refineAttempt for all units, optional refineSurvived/refineDestroyed for positive respective totals. Dust belongs to each unit even when destroyed. Outputs preserve the original Polished basis on pass 1 and immutable preRefinerValue thereafter; no compounding or current-price lookup. Cash/XP deltas are zero. Counterfeit deltas, events, counts, values, extra fields and impossible outcomes reject before awards.

A single commit adds all surviving Lots using InventoryModel, credits the exact Dust sum and clears the cycle. Physical events have no additional supported consumer here: no raw acquisition/discovery, smelting, Polished statistics, challenge progress or new achievements. K.1 remains unresolved, and active challenge records remain unsupported. Failed reservation/resolution/commit writes retain exact candidate bytes, block conflicting commands and retry without new RNG. Saved resolved results commit once; one overdue reservation may finish, then new work starts now through the shared numeric-ID scheduler.

Manual Furnace sales reuse GAME10 cohort identity, percentage/capacity, stale-quote and exact retry checks. Refined value is the saved preRefinerValue × (1+refineBonus), with no reapplication of Polisher/Ore Value/current perks. The inherited three-tier normal Furnace remains unchanged; Developer Furnace applies exactly ×1,000 to Cash and unlimited owned manual quantities only. Ordinary per-item smelting/XP effects remain unchanged. Auto Furnace never selects processed stock. Reserved inputs/pending outputs are unavailable for sale.

Remaining: Refiner resale (R1 active-input disposition still gated), Rebirth, challenge consumers, canonical twenty-tier Furnace progression, automatic processed sales, grid/conveyors and public V2 compatibility. This private exception does not satisfy those release gates.


## V1-GAME11 — private Polisher resale and replacement

All three fixed Polisher slots now support confirmed ID-targeted resale in schema 1 / miner-1. No new saved field, migration, receipt, sold flag or retained deleted entity is introduced. Existing zero/one/two/three-Polisher saves, vacant slots, global identity counters, GAME09 completion and GAME10 cohort sales remain supported; legacy mode stays separate.

The full profile validator checks each authoritative owner, chronological canonical purchase/tier ledger, queue IDs/raw Lots, operation sequence, captured context and result before a quote or removal. InvestmentModel.calculateRefund with {machineType:"polisher",owned:true} supplies floor(50% of recorded qualifying payments). All current Tier 1–10 / slot 1–3 totals fit the model's exact Number range; integer totals/refunds are additionally checked using internal BigInt arithmetic. No BigInt is saved. The public model's fractional historical-payment behavior is unchanged; this private profile still accepts only its actual canonical paid history, never fabricated fractional or reconstructed tiers. An exact Cash credit is mandatory, even with a finite refund.

Queue entries and reserved cycle inputs are separately validated and aggregated by ore ID. Exact additions are checked for each aggregate and available-inventory restitution before publication. Reserved work, including overdue-but-still-reserved work, returns raw input without resolving, producing Polished stock or awarding progress. Cash refund, all raw returns and target removal share one independent complete candidate/write. Other machines, available processed cohorts, historical Polished-output counters and identities remain unchanged. Quantity/Cash precision failure changes nothing.

An already-resolved cycle commits its stored output and matching statistics through GAME09, without returning its completed inputs as raw. The Polisher remains owned and a fresh confirmation is required. A failed output write blocks resale; exact retry delivers only that pending output candidate. A failed sale write retains its original refund/return/removal candidate and serialized bytes, with conflicting operations blocked. No speculative refunds, restitution or notifications are published.

The transient intent contains canonical ID, a serialized full-machine signature (including selection, queue, cycle, investments and operation sequence), refund and raw-return summary. Confirmation revalidates the current full state and exact target; changed machine state rejects. Resolved work encountered at confirmation is delivered before a new sale is offered. No slot or array-index redirection is allowed. Global identity counters never rewind. The existing central scheduler finds no removed entity for stale callbacks.

Replacement uses the existing PolisherCandidateModel purchase path and the original slot's $5,000 / $100,000 / $2,000,000 quote at Discount 0. It gets a new global ID, Tier 1 at Preservation 0, fresh actual purchase ledger, null selector/cycle, empty queue and nextCycleSequence 1. Previous completed Polished stock remains sellable through GAME10. Rebirth, Refiner, grid, automatic processed sales, twenty-tier Furnace activation and public V2 remain outstanding.


## V1-GAME10 — private manual Polished-cohort Furnace sales

GAME10 extends only the existing manual Furnace in schema 1 / developmentProfile "miner-1". It adds no saved fields or migration. Valid GAME01–GAME09 saves retain the GAME09 known-absence policy, recovery/export and confirmed reset. Untagged legacy saves remain separate.

The inherited three-tier Furnace retains capacities 10/50/100 and its existing raw prices. It has no applicable normal ore sale multiplier. A Polished sale therefore uses the Lot's stored polishedValue directly, multiplied exactly once by 1,000 only in DEV01 mode, then by quantity. Do not reapply current Ore Value, Polisher effects, or the future FurnaceModel twenty-tier multipliers. Historical fractional values are not rounded for sale; existing exact product/addition checks reject unrepresentable arithmetic before consumption. Developer mode bypasses only capacity, never ownership; restoring normal mode preserves the normal tier and capacity.

Transient selections carry the complete canonical Lot metadata (resource, polished stage, refineCount 0, captured value, null Refiner metadata), never an array index. Compatible records are grouped with InventoryModel; unlike historical cohorts remain separate. Percentage quantities use exact integer floor for 25/50/100%, then the ordinary capacity cap where applicable. Zero batches reject. Confirmation revalidates the full state, matching cohort, available quantity, captured basis, mode, tier/capacity and quoted value/total. Any changed selected quantity or quote requires review; reordering unrelated Lots does not retarget the sale. A matching newly committed Polisher output changes availability and invalidates the old preview.

One developmentCommand candidate removes only the chosen quantity, adds Cash, increments existing achievementStats.oresSmelted and Factory XP by one per sold item, and applies existing progression checks. It preserves raw/refined stock, other cohorts, machine work, identity, Collection and both historical Polished-output maps. No acquisition/discovery or second polished event is generated; broader stage-specific sales statistics remain unimplemented. The existing full-state write precedes publication. Failed writes retain the exact candidate/bytes, block conflicts and retry once without requoting or consuming again. Successful commit clears the transient confirmation; reload sees only the last durable state.

An active Auto Furnace batch blocks manual Polished sales both at preview and confirmation. Auto Furnace still selects raw inventory only; DEV01 continues pausing it. Queued/reserved Polisher input and unapplied results are never available sale stock. No new timer, receipt, selection index or payout cache is persisted. This bounded manual extension does not activate automatic processed selection, Refined sales, canonical Furnace tiers 1–20, challenges or public V2.

## V1-GAME01 — approved private development activation (2026-10-13)

The owner authorizes development save resets for this private, unreleased prototype. Fresh games now use **saveVersion 1 plus developmentProfile: "miner-1"**, a deliberately bounded profile, **not the complete V2 schema**. No V1→V2 migration is activated. The existing storage key and whole-object JSON write remain.

Required additional fields in this profile:

- `shop:{miningPower:0|1,minerUnlocked:Boolean}`; unlocking requires Mining Power I.
- `manual:{firstActionCompleted:Boolean,equippedPickaxeId:"pickaxe:default",pickaxes:[]}`. The first action is Stone; the flag and award save together. Later actions keep the existing Default tier access/selection. Mining Power uses 0.25 × (4 + 2 × level), with an independent fractional quantity roll. No material or duplication consumer is activated.
- `identity:{nextEntitySequence,nextManualEquipSequence}`, positive safe counters; purchase consumes one entity sequence.
- `factory:{minerSlots:[true,false,false,false,false],miners:[]}` initially; GAME07 permits any five-Boolean access combination with Slot 1 true and zero through five independent canonical Tier 1–25, local-Ore-Luck-0-through-50 Miners, one per unlocked slot. Each investment, operation counter, and nullable Cycle uses the V2 field shapes. No other future factory groups are implied.

All existing baseline fields and inventory resource counters are required in a stored development profile. The new groups are validated, never defaulted into a damaged development record. Unknown baseline compatibility data is retained; the new narrow records reject extra fields. Unsupported development profiles, invalid ownership/counters/cycles/results, and missing profile fields stop startup. Original bytes remain available through recovery export, retry, and confirmation-required Start Fresh. Existing supported untagged V0/V1 saves still load in **labelled legacy mode**, preserving their Dropper and Furnace behavior; no Miner is reconstructed from them. To enter the new progression, export if desired and explicitly reset. No valid legacy save is silently deleted. Normal reloads retain the chosen profile.

Fresh profile Droppers are retired (zero ownership, hidden/rejected purchase, no timer output). The ineffective legacy Multiplier purchase is also hidden/rejected there; legacy mode keeps it. Existing Adder/Furnace behavior remains separate. The first Miner uses its own model-driven 5-second cycle and is never a converted Dropper.

Mining Power I costs $250, Unlock Miner $100, and the separate Miner $100. CashPricingModel applies the approved categories, with Discount level 0 because this slice exposes no permanent Discount purchase. MinerCandidateModel constructs the entity and actual purchase ledger. Purchases save the complete validated candidate before publishing Cash, ownership or success.

A single existing 100ms gameplay callback services the Miner; UI progress never grants output. Reserve writes the canonical ID (`miner:<n>/cycle:<sequence>`), time and version-1 effects. Resolve writes one canonical raw output/result using MinerTierModel and MinerOreLuckModel. Commit writes inventory, approved base resource XP, generated-resource tier/total counters, unique ore discovery/Collection and existing eligible achievement/milestone facts with the cycle cleared. Automated output never increments the manual-action achievement counter or replaces the last manually mined display. No new challenge effects are inferred. Notifications occur after the write. Next reservation starts at the present time, never an old deadline. A reopened overdue reservation resolves once; a resolved result is delivered without rerolling; a future timestamp retains its remaining wait. No repeated offline cycles.

A failed Miner/manual-development transaction write retains the exact serialized candidate, publishes none of it, and pauses conflicting gameplay behind a visible Retry control. Retry writes that candidate, including any already-rolled result; reload instead recovers the last durable snapshot. The private profile uses the same durable candidate boundary for manual Furnace sales. Existing legacy Furnace reservation formulas/timestamps remain unchanged. This is a single-page/single-writer assumption, not multi-tab or external-tampering protection, and not the general V1-050C2 coordinator.

**Replaced only for private development:** complete legacy machine reconstruction/compensation, full migrated-machine consumer coverage and public V2 activation are not prerequisites to this fresh-profile slice. **Still mandatory:** validated state, explicit confirmed reset, no speculative Miner awards, exclusive cycle identity, original effect/timing binding, exactly-once delivery relative to successful whole-state writes, and visible failures. Public release still needs an explicit supported-save policy and complete validators/consumers for all included features. This reset exception does not certify public compatibility or complete V1-017/018. Tier 4–25 upgrades, local levels 3–50, extra slots, resale, grid placement, Rebirth and the other new machines remain unimplemented.

Earlier GAME01–GAME06 sections below record their original bounded scopes; GAME06 supersedes their tier/local caps and GAME07 supersedes the one-slot limit, and GAME08 adds bounded resale/replacement without changing supported save identity.

## V1-GAME02 — bounded Tier 2 upgrade

The same `miner-1` profile and saveVersion 1 now accept Tier 2; supported GAME01 saves need no reset or migration. GAME02 introduced Tier 1→2; GAME04 adds Tier 2→3 below. Its price comes from MinerTierModel.getTierUpgradePrice(2, 0) ($400). No supported Discount owner exists. Tier 1 requires the actual $100 purchase entry; Tier 2 additionally requires exactly one actual $400 tier entry targeting 2. GAME03 adds the independently ordered local payment described below; no free tiers or other payments are valid.

The live adapter validates the full owner/cycle, clones an idle-only projection for MinerUpgradeCandidateModel, then copies only Cash, tier and investment back to the full candidate. It never persists the idle projection. Reserved/resolved cycles, identity, slot and sequence are preserved. A Tier 2 owner may retain a Tier 1 cycle (5 seconds) or Tier 2 cycle (4.8 seconds); a Tier 1 owner cannot have a Tier 2 cycle. Context, duration, inputs and resolved result integrity remain validated. Later reservations read the owned tier; resolution reads the captured tier.

Upgrade uses the existing write-before-publication boundary and exact pending retry. A failed write changes neither visible Cash/tier nor stored history; conflicting actions remain blocked. Retry does not quote again or append another payment. Reload restores the last durable snapshot and the existing one-cycle recovery rules. GAME02 added no public V2 migration; GAME04 extends this adapter to Tier 3 below.

## V1-GAME03 — Local Ore Luck I

The same schema-1 `miner-1` profile accepts local Ore Luck levels 0 and 1 with owned tiers 1–3 (Tier 3 added by GAME04). Existing valid GAME01/GAME02 saves need no reset. Level 0 has no Ore Luck payment; Level 1 requires exactly one `{kind:"oreLuck",targetLevel:1,cashPaid:1000,basis:"actual"}` entry, validated against MinerOreLuckModel.getUpgradePrice(1, 0). No Factory Discount applies. Tier 2's required payment remains unchanged. Validate the exact required set without imposing an order between tier and local purchases or rewriting historical entries. Duplicate, missing, extra, incorrectly priced/based payments and unsupported levels reject.

The shared active-cycle adapter invokes the appropriate pure upgrade helper using a validated independent idle projection. Only Cash, the selected ownership field and investment change in the complete candidate; the real reserved/resolved cycle and counters remain intact. Existing bound local level 0 remains valid after Level 1 purchase. Bound local level above ownership rejects. Reservation captures current ownership; the resolver uses the captured level exclusively.

At Rebirth Ore Luck level 0, MinerOreLuckModel.getFinalOreLuck(0, 1) is 1.02×. Only the within-tier selector changes. Tier probabilities, Stone, interval, quantity and manual mining are unchanged; no Inscription consumer is enabled. Purchases persist before publication with exact pending retry and existing recovery. GAME03 did not activate public V2; GAME05 extends local ownership to Level 2 below.

## V1-GAME04 — bounded Tier 3 upgrade

The same profile now supports sequential Tier 1→2→3 purchases, with no new fields, version bump or reset for valid GAME01–GAME03 saves. Tier 3 costs MinerTierModel.getTierUpgradePrice(3, 0) ($1,600). The shared adapter derives the next tier from saved ownership and rejects attempts beyond the build cap of 3.

Tier 3 requires the original actual purchase plus the exact actual Tier 2 and Tier 3 payments. Match payments by kind and target level, reject duplicates/missing/extra payments and require paid tiers in ascending purchase order. Preserve the saved ledger order; Local Ore Luck I may occur before, between or after tier upgrades. No fabricated free tiers or price reconstruction occurs.

An owned Tier 3 Miner accepts valid captured Tier 1/2/3 cycles and local levels up to its owned level. Upgrades never change a cycle's context, duration, identity, result or sequence. New Tier 3 cycles use the canonical 4.608-second interval and Tier 3 distribution; one output, no T4, unchanged within-tier Luck and automated progression semantics. Exact failed-write retry and one-cycle reload recovery remain unchanged. Tier 4+, extra slots and public V2 remain out of scope; GAME05 extends local levels below.

## V1-GAME05 — bounded Local Ore Luck II

The existing schema-1 / miner-1 profile supports local levels 0–2 on owned tiers 1–3. GAME01–GAME04 saves remain valid without reset. Sequential 0→1→2 purchases use MinerOreLuckModel.getUpgradePrice(nextLevel, 0); Level 2 costs $1,250 and receives no Factory Discount. MinerOreLuckModel.getFinalOreLuck(0, 2) is 1.04×. Only future within-tier ore selection changes; tier distribution, Stone, interval, quantity, per-resource XP and manual mining do not.

Level 2 requires the exact actual local payments for target levels 1 and 2 in chronological local-level order. Tier payments retain their own ascending order and may interleave freely. The validator matches kind and target, checks quoted amounts/basis, rejects duplicate/missing/unsupported payments, and never sorts or rewrites history. Ownership above Level 2 or bound local levels above ownership reject.

The shared adapter retains the entire reserved/resolved cycle, identity, slot, tier and operation sequence. Bound Level 0/1 remains valid with Level 2 ownership. Only new reservations capture Level 2. Full-state validation and successful persistence precede publication; failed writes retain exact candidate bytes and block conflicting operations until controlled retry. No new save fields, migration, scheduler or public activation is introduced.

Local levels 3–50, Tier 4–25, additional slots and other future systems remain unimplemented.

## V1-DEV01 — private testing controls

The owner-approved testing exception adds optional `developerTools: { furnaceEnabled: boolean }` to schema 1 / `miner-1`, not public V2. Fresh states use false. An absent record in an otherwise valid older development save is completed to false after validation, without a reset. A present malformed record, unknown setting key or non-Boolean value rejects through existing export/recovery. Untagged legacy saves remain unchanged and cannot use these tools.

Cash presets and custom additions use the existing complete-state development transaction. Custom text accepts decimal integer digits only; values must be positive and exactly represented. Addition must preserve the requested quantity exactly, with no arbitrary smaller Cash cap. Failed writes publish neither Cash nor settings: the exact candidate and serialized bytes remain pending, conflicting commands block, and Retry persists that proposal once. Feedback is ephemeral, not a new saved field.

Developer Furnace is a reversible manual-sale mode, not a tier or purchase. Its capacity is the selected owned inventory quantity; no Infinity or fake capacity is stored. Confirmation revalidates resource identity, positive integer quantity, ownership, mode and exact arithmetic. It recalculates the current ordinary applicable value (existing Stone value or catalogue ore value), then applies 1,000× exactly once. Presentation-only preview values are not authoritative. Ordinary smelting XP and statistics count the original quantity, without a multiplier. Normal Furnace ownership and upgrades are preserved.

Switching requires no active Auto Furnace batch. Stop automatic processing and let any existing batch finish before enabling. While enabled, Auto Furnace is paused and clearly labelled; its saved preference is retained. Restoring normal mode restores ordinary manual capacity/value and normal automatic processing. A development save combining enabled testing mode with a reserved Auto Furnace batch is invalid; no reservation is silently discarded. Manual sale write failures retain their exact candidate and keep Retry accessible above the confirmation modal; successful retry clears the stale confirmation.

These controls are private testing utilities, not authenticated access. They must be disabled or excluded before public release. They do not change Miner formulas, ordinary Furnace progression, legacy recovery, public migration gates or saveVersion.

## V1-GAME06 — complete Slot 1 Miner upgrade progression

The same schema-1 / miner-1 profile now supports Tier 1–25 and local Ore Luck 0–50. Supported older development saves load without reset. The original purchase must be first; tier payments then progress 2 through owned tier and local payments 1 through owned level, with either sequence freely interleaved. Every payment retains its actual basis and original model-quoted price at Discount 0. No ledger is sorted or reconstructed. Extra, missing, duplicate, out-of-order, forged or incorrectly priced payments reject.

The existing active-cycle adapter and exact Cash debit remain authoritative. All upgrades affect only future reservations. Captured tiers/local levels at or below current ownership remain valid, including resolved results. New production uses all five model tier probabilities; T4 is inaccessible below captured Miner Tier 6 and eligible from 6. Result validation checks that captured distribution before accepting a stored ore. One base output, automated progression effects, Stone floor, manual mining rules and one-overdue-cycle recovery are unchanged.

**Narrow arithmetic correction:** the rounded Tier 25 quote ($52,776,558,133,000,000 at Discount 0) is exactly representable, but the full integer payment ledger need not have a representable Number sum. InvestmentModel therefore accumulates integer Miner payments in transient BigInt, preserving every original Number payment and rejecting mathematical totals above the finite Number range. No BigInt, aggregate balance or extra field is serialized. Fractional historical ledgers retain exact Number checks; other machine ledgers are unchanged. Number-returning sumInvestment/calculateRefund still reject a total that cannot be returned exactly. Resale is not activated by this work. Cash additions/debits must themselves remain exactly representable; large balances do not authorize losing small payments or residual Cash. Future resale must explicitly handle its own exact payout boundary.

The UI offers only the next model-priced tier and local level, with 25/50 maxima and exact-price tooltips. No permanent Discount, Rebirth effects, additional slots, resale, grid, other machine integration or public V2 release is activated.

## V1-GAME07 — five independent playable Miners

Schema 1 / miner-1 now accepts zero through five Miners and exactly five slot-access Booleans; Slot 1 must remain true. Slots 2–5 cost $10,000 / $1,000,000 / $10,000,000,000 / $1,000,000,000,000 through MinerCandidateModel, without Discount or a sequential-slot prerequisite. Access and the separate $100 Miner purchase commit independently. Purchase requires the Miner system unlock and an empty unlocked slot. Discount/Preservation remain 0. Slot access has no machine investment entry.

The validator checks unique canonical entity IDs and occupied slots, access, global counter strictly above every allocated identity, each original purchase and complete chronological tier/local payments, and each machine's active cycle/context/result. Older one-Miner saves remain valid without completion/reset. No legacy Dropper conversion or new saved fields are introduced. The five Booleans are access authority; this profile does not add speculative slot-payment receipts or claim tamper resistance.

All operations identify existing machines by immutable ID. Full active validation precedes the idle-only candidate projection for every machine. Slot unlock composes only Cash/access; purchase composes Cash/new identity/new entity; upgrades compose Cash/target ownership/target ledger. Every existing cycle and all unrelated fields survive unchanged. The full candidate validates and persists before publication. Exact pending candidate bytes block conflicting operations on failure; Retry does not reallocate, redebit or reroll.

One 100ms scheduler services numeric entity-ID order independently of array/slot/UI order. Each individual reservation, resolution and result commit reads the latest published full snapshot, so simultaneous awards accumulate. One existing overdue cycle per machine may finish; next reservations start at the current clock, never overdue deadlines. A failed transition stops the pass; retry resumes from the exact durable state. Each machine keeps its own sequence, interval and captured effects. UI selection is ephemeral and cannot restart work or change ownership.

Ownership starts automatic production only under this approved private-development exception. Physical grid placement, coordinates, conveyors, resale, Rebirth, other machine consumers and public V2 migration/activation remain outstanding. No placed flag, per-Miner interval or new storage service is introduced. DEV01 and legacy mode remain separate and unchanged.

## V1-GAME08 — independent Miner resale and replacement

All five slots support confirmed resale of their exact owned Miner ID in schema 1 / miner-1. No persisted fields, sold records, quote caches or version/profile changes are introduced. Existing development saves remain valid; vacant unlocked slots, zero owners and identity counters above removed IDs are valid. Legacy Dropper mode remains separate.

Refunds use only the saved qualifying purchase/tier/local payments, never current catalogue reconstruction, slot access or Unlock Miner costs. InvestmentModel.calculateMinerRefund validates the ledger and, for integer Miner payments, accumulates exactly and divides by 2 with BigInt floor before converting the refund to Number. It rejects non-exact conversion. Fractional historical ledgers retain the established reversible Number accumulation/floor policy; this does not add such histories to the narrower live profile. Existing sumInvestment and calculateRefund APIs retain their previous guarantees. No BigInt is saved.

**Currency precision limitation:** sale also requires the resulting Cash balance to represent the entire credit exactly. Full Tier 25 / Luck 0 recorded quotes currently sum to 70,368,744,177,546,100; their exact refund is 35,184,372,088,773,050 and cannot be represented by Number Cash. Tier 25 / Luck 50 likewise has an unrepresentable refund (35,184,372,228,901,530). These sales are disabled/rejected without removal or credit. Some high-tier ledgers are payable: Tier 24 and Tier 25 / Luck 7 at Cash 0 are examples. Availability depends on both the exact ledger refund and current Cash; no rounded/partial payout, holding balance or arbitrary cap is introduced. A future owner decision on currency representation is needed to make every mathematically valid refund payable. UI shows an exact quote only when payable; unavailable totals are explicitly labelled rather than shown as rounded evidence.

Confirmation captures only ephemeral entity identity, ownership/ledger signature and quote. Confirm revalidates the latest full state, exact selection/identity, unchanged ownership/ledger and current Cash credit. Ordinary cycle progression does not freeze behind the dialog. A due-but-reserved cycle can be removed with ownership, with no resource or partial award. If the target is already resolved at either request or confirmation, its existing result commits through the ordinary production transition first; sale stops and requires a fresh confirmation. Failure retains that result candidate and never schedules an automatic sale after retry. No result is rerolled or discarded.

One sale candidate adds the exact refund and removes only that entity, retaining all access flags, global counters and unrelated machines/cycles. Persist-before-publish and the exact failed-write retry remain mandatory. The confirmation closes before a write so recovery remains accessible; retry applies the original sale once, not a newly quoted sale. Stale IDs cannot reserve, upgrade or sell a replacement. No per-Miner timer is introduced.

Replacement uses the existing separate $100 purchase in the retained unlocked slot, consuming a new global ID. At current Discount/Preservation 0 it starts Tier 1, local Luck 0, one fresh purchase payment, nextCycleSequence 1 and cycle null. No removed history or upgrades transfer. UI moves to an existing Miner or an empty state after sale; selection is not persisted. Public V2, other machine resale, Rebirth, grid and conveyors remain outside this exception.

## V1-GAME09 — private playable Polisher activation

The owner authorizes this bounded extension of schema 1 / developmentProfile "miner-1". It is not public V2 activation. Up to three fixed Polisher slots use canonical entities, global identity allocation, slot purchase prices $5,000/$100,000/$2,000,000 and sequential model-priced tiers 1–10. Discount, Preservation and Rebirth Polisher Value are 0. No separate slot access purchase exists. Active upgrades preserve queue, captured cycle and result.

Fresh states require factory.polishers:[], processedInventory:{polished:[],refined:[]} and statistics:{lifetime:{polishedOutput:OreCountMap},thisRebirth:{polishedOutput:OreCountMap}}, with both complete twenty-ore zero maps. The only completion rule applies to a supported earlier miner-1 state when ALL THREE groups are absent. Such builds could not produce Polisher output: initialize empty ownership/processed stock and zero statistics without inferring history from inventory. Partial groups, conflicting statistics, malformed records and unsupported profiles reject into existing preserved-byte recovery. Untagged legacy saves are never completed by this rule. Present canonical refined Lots are validated/preserved without enabling Refiner consumption or awards. No Miner, slot, Cash, Developer Tool or normal Furnace progress resets.

This profile does not support active challenges. Root challenges, activeChallenges or challengeState claims reject, including on old-profile completion; no empty challenge object or progress callbacks are fabricated. The approved challenge consumer remains outstanding for a later supported schema. This private capability boundary does not certify a public challenge-compatible commit.

The existing single scheduler traverses both machine kinds by numeric global entity sequence. Every transition reads the latest committed state. Each entity recovers at most its existing overdue operation, then reserves at the current time; there is no historical chained processing. Inputs move exclusively from available raw stock or a named queue entry. Automatic reservations use selected available stock only when the queue is empty. Queue insertion is a separate validated ownership transfer and consumes the canonical shared operation sequence. The player explicitly selects a queued entry with Process batch; there is no invented FIFO/priority policy. Partial transfers retain the queue ID and remainder, awaiting the next explicit batch action. Selection changes affect future work only.

Reservation uses the existing profile Ore Value multiplier (Factory Level and existing oreValue bonuses) once on the catalogue value, then captures valueLevel 0, tier, exact model duration and raw inputs. Developer Furnace multipliers never enter this basis. Resolution uses E3 only and retains one Polished Lot/event with zero Cash/XP/Dust deltas. Historical values are never looked up again. One developmentCommand composes E4 processed-inventory addition and cycle clearing with the statistics helper's lifetime/current-Rebirth increments; it validates and persists the full candidate before publication. No mined/discovery/smelting counters, achievement/milestone sweep or reward callbacks run. Any failure retains the original state; failed storage retains the exact candidate/bytes, blocks commands and retries without repeating calculation or events.

The UI exposes three compact slots and one detail panel, raw selection, available/queued/active quantities, captured effects, capacity/duration, all upgrades and Max Level. Inventory shows distinct historical Polished cohorts and both output counters. Raw Furnace paths cannot consume processed Lots. Polisher resale, processed-ore Furnace sales, Refiner, Rebirth, grid/conveyors, broader challenges and public V2 remain outstanding.

## Current baseline and future contract — V1-016

Production remains **saveVersion 1**, including accepted V1-021A: fresh Cash/XP/Level are 0/0/0. Existing Cash/XP are retained; absent legacy XP still defaults to 100. Factory Level is a non-negative compatibility cache derived from XP on initialization, updates, display and save. Older ticket reports below record their original results and are not a claim that the old $100/Level-1 defaults remain current.

The future [V2 State and Compatibility Contract](V2_STATE_CONTRACT.md) defines exact field ownership, deterministic IDs, slots/entities, investment ledgers, reserved cycles, source conversion, additive manual development and activation gates. It is documentation only. V0→V1 remains unchanged; V1→V2, new validators and V2 writers are **not implemented or activated**. K.2 compensation and the contract's other decision gates remain unresolved. Next safe implementation: the Default-only portion of V1-026, without first-action backfill or V2.

Accepted baseline verification remains 225 Node tests and 11 browser smoke scenarios; no test/production code is changed by V1-016.

## Planned V2 boundary — documentation synchronization, 2026-10-06

The active save version remains **1**. This file documents the accepted running V1 contract, including legacy field names and defaults; those are not the new gameplay design. [Bible 3.22 / Reference I](GAME_BIBLE.md#reference-i-save-version-2-migration) specifies the future adjacent 1→2 migration and canonical machine instances. Roadmap V1-016–018 covers field contracts, conversion/compensation, validation and recovery regressions. Unsupported above-cap reconstruction is DESIGN REQUIRED before shipping that migration. No migration or opening default changes are activated by documentation synchronization.


## Contract

Storage key remains `ef_incremental`. The save remains the same player-state object, with one additive top-level field: `saveVersion: 1`.

Schema versions are non-negative safe integers independent of game, Bible and design version strings. There was no selected save-specific format in the Bible: its versioning section names those three separate document/product versions, and section 3.22 deliberately leaves storage formats to technical documentation. This integer convention is a technical implementation choice, not a gameplay change.

- No stored key (`getItem` returns null): create the existing fresh state with version 1.
- A JSON object without `saveVersion`, or with explicit version 0: preserve every existing field and add version 1. Existing missing-field defaults and Boolean achievement conversion still run.
- Version 1: preserve data; normal existing defaults still run.
- Invalid version type, fractional/negative/unsafe integer, or unsupported newer version: abort startup before event registration/timers. Never downgrade or overwrite it.
- Invalid JSON or non-object root: abort before timers and retain the original stored bytes. Only absence of the key means a fresh save; stored JSON null/false/0 no longer silently becomes a new game.
- Reads do not immediately write. Existing saves/autosaves persist the tag using the unchanged storage key and cadence. Unknown fields are retained.
- Active furnace batch, timestamp, modes and stopped/enabled state remain in their original fields. No offline simulation is added.

`readVersionedSave` has no DOM/storage side effects. It parses JSON, calls `migrateSaveData`, then calls `validateSaveData` before returning a stored state. The V1-011 and V1-012 contracts below supplement the original version checks.

## Compatibility and limits

Version 0 to 1 has no structural gameplay transformation. Future schema changes must implement explicit migrations before raising SAVE_VERSION; simply changing the constant is insufficient. Do not treat a future version as legacy.

Older game code ignores the extra property and preserves it during ordinary saves. An older client cannot enforce the new future-version protection. This ticket does not solve concurrent tabs or downgrade protection in already published older builds.

Rejected saves now open the V1-013 recovery screen while gameplay remains stopped. Players can download their original save, retry, or explicitly confirm starting fresh. JSON/load errors and storage reads/removals are handled; broader normal-gameplay quota/write failures remain follow-up work. There is no automatic deletion or repair.

Missing cash/machine counts and malformed nested fields are now rejected by V1-011. Established optional defaults remain unchanged, including fresh XP 0 versus legacy fallback XP 100. No schema regrouping, balancing, rebirth, permanent rewards or final factory behavior changes are included.

## Tests

From repository root, with Node.js available:

```sh
node --check game/game.js
node --check game/ores.js
node --check game/docs/tests/save-versioning.test.cjs
node --check game/docs/tests/browser-smoke.cjs
node --test game/docs/tests/save-versioning.test.cjs
```

The dependency-free node:test checks use the real ores.js and entire game.js in a VM with a small DOM/storage/timer adapter. The original 23 checks are retained alongside the V1-011 cases described below. Coverage includes fresh saves, populated unversioned saves, version 0/current/repeated round trips, optional missing fields, legacy Boolean achievements, malformed roots/JSON, eight invalid/future versions, autosave, reset confirmation, current mining/discovery/purchases/furnaces, XP/milestones/achievements and resumed furnace batch payment exactly once.

Optional real-browser test:

```sh
node game/docs/tests/browser-smoke.cjs
```

Requires Playwright plus a browser; it is not needed for the dependency-free suite. Use TEFI_PLAYWRIGHT_PATH to point to an existing Playwright installation. TEFI_BROWSER_CHANNEL may select an installed `msedge` or `chrome`; otherwise Playwright's Chromium is used. The script serves only the four runtime files on an ephemeral loopback port and uses isolated temporary browser contexts, never the player's normal browser save. Timers are controlled for deterministic checks, and normal actions use actual UI clicks.

Optionally set TEFI_BASELINE_GAME to the audited pre-change game.js file. The smoke test repeats the same actions against it and compares every saved gameplay field, excluding only the new version tag.

## Original V1-010 validation results (2026-09-28)

- Syntax checks: passed.
- Existing game test suite: none present in the audited repository tree.
- Node suite: 23 passed, 0 failed.
- Browser: installed Microsoft Edge (Chromium), headless, real HTML and scripts; mining, Dropper purchase, Stone production, furnace selection/confirmation, autosave callback, reload and existing menu rendering passed without unexpected console/page errors.
- Legacy populated save/reload: passed without console errors.
- Malformed JSON and newer version: original bytes retained; no simulation/autosave timers registered; one expected startup error per rejected case.
- Baseline comparison: all saved gameplay fields identical after the same mining/purchase/smelt/reload sequence.
- Initial browser runner attempts found no bundled Chromium executable and then an incorrect test locator ("Smelt" instead of the existing "Select" label). Runner configuration/locator were corrected; the final Edge run passed. No production gameplay change was made to satisfy the runner.
- Cross-browser/mobile, long-session, full furnace-mode matrix, full missing-field validation and V1 release playthroughs are not certified by these checks.

V1-010 was reviewed and accepted. V1-015 regression verification is recorded below; broader V1-003 CI work remains separate. See V1_AUDIT.md for the original historical audit and design gates.

## Version 1 field validation — V1-011

Validation runs on the parsed version-compatible candidate before any existing defaults mutate it, before it becomes live save state, and before event handlers/timers are registered. It has no storage or DOM side effects. Failures identify the field and preserve the original localStorage string. No schema version increment is required: this validates the existing format rather than changing it.

### Required data and defaults

Cash and the three machine counts are required on stored saves because the existing legacy loader has no missing-field defaults for them. Missing values are rejected, not replaced with fresh-game money or machines. Fresh saves still start with exactly the existing values.

Other established optional fields may be absent; canonical default completion supplies them, including partial inventory/collection maps, milestone flags, bonus entries, cosmetics, furnace settings and achievement statistics. Explicit null, wrong types and non-finite numbers are invalid rather than treated as absence. This also catches NaN/Infinity serialised as JSON null. No strings/Booleans are coerced into numbers.

### Enforced rules

| Data | Validation |
|---|---|
| saveVersion | Existing absent/0 -> 1 compatibility; current 1 accepted; invalid/future versions rejected. |
| Cash, lastOreValue, stoneValue | Finite, non-negative numbers. Fractional cash/value snapshots are retained. |
| Factory XP, machine counts, production/tier counters | Finite, non-negative integers. |
| Factory Level | Since V1-021A: finite non-negative integer; structural validation precedes derivation from authoritative XP during runtime initialization and saving. |
| lastOre | Nonempty string; historical display text is retained. |
| Furnace tier | Integer indexing one of the existing furnace definitions. |
| Inventory / Ore Collection | Objects of non-negative integer counts. Inventory allows Stone and current ore IDs; collection allows the existing 20 ore IDs. Unknown IDs reject the whole save, never silently disappear. |
| Milestones | Object keyed by the existing generated milestone levels with Boolean flags. |
| Achievements | Existing IDs only; legacy Booleans retain their existing conversion. Object records require Boolean unlocked and claimed; claimed while locked is invalid. Extra record properties are retained. |
| Achievement statistics | Object of non-negative integer counters; unique ore discoveries cannot exceed the current ore catalogue. Missing established entries retain defaults. |
| Bonus scaffolding | Object of finite numbers. No invented sign restrictions, caps, effects or upgrade eligibility. Unknown numeric entries remain intact. |
| Cosmetics | Objects; unlock flags are Booleans and equipped IDs are nonempty strings. String IDs are preserved without a new catalogue or ownership/equipping policy. |
| Auto Furnace settings | Boolean enabled flag and one of the existing three resource modes/two batch modes. |
| Auto Furnace timestamp | Non-negative integer representable as a JavaScript date. Future timestamps are accepted because clocks can move; no offline/time-repair policy is introduced. |
| Auto Furnace batch | Array of unique known resource IDs; positive integer quantities, finite non-negative reserved values and plain-text name/emoji strings. Total quantity must fit the existing 100-item capacity. Payout and cash plus payout must remain finite. |
| Furnace consistency | A nonempty batch needs Auto Furnace tier and positive timestamp. An empty batch needs timestamp zero. Stopped-but-processing batches remain valid. |

Batch label markup containing a less-than sign is rejected because the current UI inserts labels into HTML. No catalogue name/value rewrite occurs: existing reserved values and plain-text labels are kept. Resources were removed from inventory at batch start; therefore the validator does not demand that batch resources also exist in inventory. It does not require the batch to match newly selected modes or current Adder values.

### Preservation and boundaries

Unknown top-level fields are retained. Known indexed maps validate their IDs rather than deleting unknown entries. Invalid saves are rejected as a whole before any autosave; there is no partial-reset salvage.

Finite large progression values are not given new balance caps or a blanket safe-integer ceiling. Existing JavaScript precision limits, eventual arithmetic overflow and high-machine-count simulation performance remain technical follow-ups. Schema versions and timestamps have their own stricter technical bounds.

Fresh XP remains 0, while absent legacy XP defaults to 100. Level/XP, totals/collection and achievement progress are not forcibly reconciled: current immediate saves can capture intermediate counters, and repairing them would exceed validation scope. Bonus sign/cap rules and cosmetic eligibility remain undefined; their type-safe scaffolding is preserved.

Validation covers loading, not every live mutation or storage write. Transactional saves, normal-gameplay storage/quota errors, atomic cross-tab coordination and automatic backups remain separate work. Migration, recovery and canonical default consolidation are described below. A rejected save stops gameplay and displays recovery options; its original data stays intact.

### V1-011 test results

158 Node tests passed, 0 failed: the 23 existing V1-010 tests plus 135 focused validation/default/compatibility tests in the same harness. Coverage includes wrong types, negatives, fractions, non-finite values, invalid IDs/maps/achievement/milestone data, batches/timestamps/payout overflow, missing optional versus required fields, unknown data, legacy compatibility, repeated round trips and non-destructive rejection.

Syntax checks passed for both game scripts and both existing test scripts. The existing Edge browser smoke runner passed normal gameplay/menus, save/reload, legacy saves, malformed JSON, future versions, negative cash, wrongly typed inventory counts and a null furnace batch. Rejected cases had their expected startup error and no timers. The normal gameplay snapshot matched accepted V1-010 across all saved fields.

V1-011 was reviewed and accepted. Its validation rules remain unchanged by V1-012.

## Ordered save migrations — V1-012

The production schema remains **saveVersion 1**. Loading now follows:

```text
Read LocalStorage → parse JSON → identify version → migrate each step
→ validate current-schema state → apply established defaults → start gameplay
```

### Registry and step contract

`SAVE_MIGRATIONS` is keyed by source version. The only production entry is `0`, which returns the existing data plus `saveVersion: 1`. Unversioned input is identified as legacy 0. No Version 2 schema or future gameplay fields are introduced.

`migrateSaveData(data, targetVersion = SAVE_VERSION, migrations = SAVE_MIGRATIONS)` advances in a loop. At each version N it requires an own registry entry N that is a function, calls it, and requires a returned object whose own saveVersion is exactly N + 1. Missing steps, thrown exceptions, invalid results, skipped versions and downgrades fail with a diagnostic naming the affected step. Invalid/future input versions are rejected before any step runs.

The optional target/registry arguments allow test-only artificial chains without changing production configuration. Normal loading always uses the production defaults. Current-version saves run no registry functions.

Each migration must be synchronous and deterministic, with no storage, DOM, timer, random or clock side effects. It should preserve unknown fields unless an approved schema transformation explicitly changes them. New real schemas must add the next adjacent step and tests before increasing SAVE_VERSION; older entries remain to support the entire chain.

### Data ownership, validation and failure

The runner recursively copies parsed JSON data before running steps, including nested objects and arrays. Even an in-place migration, or a later step that throws, cannot mutate the caller's original parsed object through the provided argument. Own property names such as __proto__ remain data properties. The copy does not use stringify/parse, which would turn non-finite numbers into null before validation.

This helper is for parsed JSON trees, not arbitrary cyclic objects or browser objects. Future migration authors remain responsible for avoiding external side effects and for preserving fields their transformation does not own.

Migration performs schema transformations, not corruption repair. After reaching the target, `readVersionedSave` separately calls the unchanged V1-011 validator. Existing optional defaults and Boolean achievement conversion then run exactly as before, including for already-versioned saves. Missing/invalid fields are not silently repaired by a migration.

No migration or validation writes to LocalStorage during loading. Failed loads abort before gameplay handlers/timers and preserve the original stored bytes. Successful migrated data is persisted only by the existing normal save/autosave paths.

### V1-012 test results

- **186 Node tests passed, 0 failed**: all 158 existing cases plus 28 migration cases in the same test harness.
- New tests cover unversioned/0/1 compatibility, exact data preservation, unknown nested fields, source isolation, current/fresh no-transform paths, deterministic results, multiple adjacent test-only steps, missing intermediate steps, invalid step outputs, thrown errors, version rejection, pipeline ordering and post-migration validation.
- Test-only startup fault injection verifies original bytes, no writes, no handlers and no timers after migration or validation failure. Repeated save/load, active furnace batches and established defaults remain covered by the existing regressions.
- Syntax checks passed for game.js, ores.js and both existing test scripts.
- The unchanged Edge browser smoke suite passed normal gameplay, menus, save/reload, legacy loading and expected corrupted/future-save rejection. Saved gameplay state matched accepted V1-011 after identical actions, with no unexpected console/page errors.

V1-012 was reviewed and accepted. Its migration contract and existing validation boundaries remain unchanged by V1-013.

## Player-facing recovery — V1-013

Save schema/version and gameplay values are unchanged. The startup boundary now catches recognised load failures and shows a separate recovery screen. Normal game content is hidden and inert. Game state/default initialization, furnace restoration, event handlers and the three gameplay/autosave intervals activate only after successful loading or an explicitly confirmed reset. Repeated successful retry cannot register duplicate timers. saveGame also refuses writes while startup is incomplete or recovery is active.

### Actions and preserved data

- **Download original save:** exports the captured raw string as a plain-text file, without parsing, formatting or replacing it. Whitespace, CRLF and Unicode text are preserved. Empty stored text is exportable; absence of the key is distinct. The underlying getRecoveryRawSave helper exposes the exact captured string for testing.
- **Retry load:** re-runs parse -> migration -> validation using the captured raw string after checking storage still matches it. It does not write or remove anything. Temporary storage-access failures can be retried; obtaining updated JavaScript still requires reloading the page.
- **Start fresh:** a browser confirmation warns that all stored progress will be removed and recommends downloading first. Cancellation changes nothing. After confirmation and a second storage comparison, removeItem removes the key; successful removal starts the same fresh Version 1 state as normal new-game startup. As before, normal save/autosave persists that state later. Recovery/reset itself never calls setItem.
- If storage changed since capture, retry/reset is blocked. The earlier copy remains downloadable; the UI asks the player to export it and reload to inspect the latest stored save. This is a best-effort comparison, not atomic cross-tab locking.
- If the first storage read fails, there is no readable snapshot to export. The UI says no data was changed, disables download/reset and offers retry. If a later read fails after capture, the original captured copy remains available.
- Removal failures retain the recovery screen and captured data. Export failures display a concise message and leave storage untouched. The download's short URL-cleanup timeout is separate from gameplay; no production or autosave timers run during recovery.

### Error categories and UI

Internal errors use code fields: PARSE_ERROR, VERSION_ERROR, MIGRATION_ERROR, VALIDATION_ERROR, STORAGE_READ_ERROR, STORAGE_REMOVE_ERROR, STORAGE_CHANGED and LOAD_ERROR fallback. Classification does not parse error-message strings. Pure load/migration/validation helpers still throw diagnostics; the startup boundary captures them in recoveryState.error.

The player sees fixed, concise category messages, preservation status, download/retry buttons and a separated destructive action. Raw data, exception messages and stacks are never inserted into the UI. Expected rejected saves no longer generate uncaught browser errors. The existing card/button styling is reused; other game UI is unchanged.

### Validation results

**207 Node tests passed, 0 failed:** the 186 previous cases plus 21 recovery cases. The same VM harness now exposes handled recovery diagnostics separately from uncaught errors and supports injected storage read/write/removal failures.

Tests cover all load failure categories, hidden/inert gameplay, no timers/autosave writes, exact raw export data, repeated failed retry, successful retry after restoring a migration, timer registration once, confirmation/cancellation, valid fresh state/reload, unreadable storage, failed removal, changed storage protection and no recovery/reset setItem calls. Previous migration, validation and gameplay regression coverage remains intact.

JavaScript syntax checks passed. Edge browser checks passed the actual recovery UI, exact downloaded text (including CRLF, Unicode and markup-looking text), failed retry, cancelled/confirmed reset, fresh save/reload, storage-read failure and successful retry. Normal game menus/actions and saved state matched V1-012. No unexpected console/page errors occurred. The recovery layout was visually inspected.

### Boundaries and follow-up

No import/replacement flow or automatic repair is included. Manual import can be a later bounded feature using the same load pipeline. No automatic backup or silent reset is introduced.

Normal gameplay quota/write-failure handling, atomic cross-tab coordination and transactional saves remain follow-ups. Explicit recovery actions avoid writes entirely; denied getItem/removeItem are handled here. Schema consolidation belongs to V1-014. The known fresh XP 0 versus missing legacy XP 100 inconsistency is unchanged.

V1-013 was reviewed and accepted. Its recovery contract remains unchanged by V1-014.

## Canonical state and ownership — V1-014

The current persisted shape remains Version 1. No fields were renamed, moved or removed, and no migration was added. The existing unversioned/0 -> 1 chain remains complete. Conceptual ownership below does not introduce extra nesting.

createDefaultSave() is the authoritative constructor for complete fresh player state. Inventory/collection maps use the existing resource catalogue helpers; milestone keys use createDefaultMilestones. Every call returns independent objects and arrays, including separate permanent/cycle bonus maps. The same constructor now supplies missing optional defaults after loading. Furnace upgrades and mode getters no longer repeat initialization defaults.

Loading remains parse -> adjacent migrations -> validation -> completeValidatedSave -> runtime initialization. completeValidatedSave is an internal helper for already-validated data: it copies its input, fills only missing own properties recursively, preserves present values and unknown data, and retains Boolean achievement conversion. Arrays are preserved as complete values, not merged by index. Invalid/null values are rejected before this helper; defaults cannot make required cash/machine fields optional.

There is one deliberate compatibility exception: absent XP in an existing save still receives 100; fresh XP remains 0. This is explicit beside default completion, rather than an accidental second set of defaults. Fixing opening XP is outside this ticket.

### Current persisted field ownership

| Owner | Fields and meaning |
| --- | --- |
| Persistence | saveVersion; Version 1 tag. Unknown top-level data is retained through load and normal save. |
| Economy | cash; available balance. |
| Factory progression | factoryXP, factoryLevel; current progression snapshot. |
| Machine ownership | droppers, adders, multipliers; owned counts. |
| Inventory | inventory; stone plus all current ORE_KEYS, with missing counts defaulting to zero. |
| Discovery | oreCollection; per-ore collection counts, distinct from spendable inventory. |
| Statistics/mining | totalOres, stoneOres, tier1Ores through tier4Ores, lastOre, lastOreValue; existing counters and last-result display data. |
| Achievements | achievements (known ID -> unlocked/claimed), achievementStats (totalOresMined, oresDiscovered, oresSmelted). Missing achievements remain an empty map; Boolean entries retain their compatibility conversion. |
| Milestones | factoryMilestones; generated threshold -> claimed Boolean. |
| Existing bonus scaffolding | permanentBonuses, cycleBonuses; oreValue, dropperSpeed, adderPower, multiplierPower, duplicateChance, furnaceCapacity, factoryXP, miningLuck, allLuck, allIncome, smeltSpeed. All already existed in initialized Version 1 state. No reward system is added. |
| Cosmetics | cosmetics.unlocked and cosmetics.equipped; existing default skin and four machine slots. |
| Furnace/automation | furnaceTier, autoFurnaceEnabled, autoFurnaceMode, autoFurnaceBatchMode, autoFurnaceStartTime, autoFurnaceBatch. Batch entries retain key, amount, value, name and emoji snapshots for reserved resources. |
| Stone pricing cache | stoneValue; existing persisted value refreshed by updateUI from Adders. Retained for compatibility. |

For exact defaults, see createDefaultSave in game.js. validateSaveData remains the authority for accepted types, IDs, required fields and constraints. A stored save may omit established optional fields; runtime state is completed from the constructor before gameplay starts. Normal saveGame serializes that state under the unchanged ef_incremental key. No separate serializer is needed while runtime and stored structures are identical.

### Persisted versus derived/runtime values

No existing field is removed. stoneValue is derivable but remains persisted; changing that contract or its UI-side refresh is unnecessary here. Factory Level is now derived from XP by accepted V1-021A; the older V1-014 decision not to reconcile that cache is superseded. Other overlapping statistics retain their original meanings and are not reconstructed during load. Collection, inventory and achievement statistics are not interchangeable.

Auto Furnace processing status and its runtime mirror are restored from the saved batch/timestamp/enabled fields. Batch unit values are historical snapshots and must not be recalculated from today's upgrades. UI selections, pending dialogs, recovery snapshots, timer handles and gameStarted remain runtime-only. Existing cost/capacity/progress calculations continue to derive their values without new persisted fields.

Future fields should be owned by their gameplay system, declared centrally when that system exists, validated, and accompanied by adjacent migrations whenever the persisted schema materially changes. No grid, settings, mutation, Rebirth or offline placeholders are introduced.

### Verification and follow-up

**217 Node tests passed, 0 failed:** all 207 V1-010 through V1-013 tests plus 10 consolidation tests. New cases cover canonical fresh state, nested object independence, every optional top-level default, every nested default leaf, immutable/deterministic completion, all legacy/current versions over repeated populated round trips, required-field protection and furnace mode preservation through upgrades.

JavaScript syntax checks passed for both runtime scripts and both test scripts. The existing Edge smoke suite passed normal mining/purchases/furnaces/menus, save/reload, legacy saves, rejected saves, exact raw recovery download, confirmation/cancellation and storage retry. Every saved gameplay field matched accepted V1-013 after identical actions; no unexpected console/page errors occurred.

Recovery UI, validation, migration and balance are unchanged. Known follow-ups remain opening-XP inconsistency, UI-owned stoneValue refresh, broader normal-gameplay storage write/quota handling and atomic cross-tab coordination. No design decision was needed for this bounded consolidation.

V1-014 was reviewed and accepted. Its schema and default-completion contract remain unchanged.

## Save regression certification — V1-015

This ticket changes only this document and the two existing test scripts. No production code, balance, schema version, migration, default values or recovery UI changed. No new persistence defect was found; no defect fix was required.

### Focused coverage review

The existing 217 cases already covered fresh/unversioned/0/1 saves, adjacent migration ordering/failures, current-version bypass, validation types/IDs, optional versus required fields, canonical object isolation, partial nested defaults, Boolean achievement conversion, unknown data, repeated populated reloads, historical furnace snapshots and completed-batch payouts. Recovery coverage already included exact export, retries, reset confirmation/cancellation, storage read/remove failures and changed-storage protection. The browser suite already covered normal gameplay/reload and the recovery journey.

The remaining useful gaps were advancing time through a running furnace across reloads, enabled batch chaining, full-batch waiting, a more broadly populated state and a longer sequence combining real actions with reloads. These were addressed without duplicating the existing validation matrix:

| Coverage added | Behaviour protected |
| --- | --- |
| Broad populated-state round trips | Nonzero mining counters across all tiers, achievement statistics, every bonus entry, multiple cosmetic slots, locked/unlocked/claimed achievements, partial milestones, unknown data and all inventory/collection keys survive five persistence cycles. |
| Mid-cycle furnace reload | Resources are reserved once; batch values/timestamp survive mode changes and stopping; no payout at 9,999 ms; one payout at 10,000 ms; later reloads cannot repeat it. |
| Enabled furnace chaining | A completed 100-item batch pays once, reserves the remaining 50 items, and restores that new batch independently before its single completion. |
| Full-batch waiting | 99 Stone survives idle reload unchanged; one real mining action permits a 100-item batch that survives another reload. |
| Longer gameplay sequence | 100 deterministic mines across four ore tiers and Stone, machine purchases, furnace upgrade, Dropper production, manual smelting, achievement claim and milestone progress survive 20 autosave/reload cycles with full state comparisons. |
| Existing rejected fixtures strengthened | Every fixture using assertRejected now also checks handled recovery, hidden/inert gameplay, exact original export text and blocked save/autosave writes. |
| Browser furnace integration | Actual browser storage/reload restores active runtime processing, waits until completion and does not pay the completed batch again after reload. |

### Determinism and execution

The existing Node VM adapter now provides a controlled clock through now()/advance(ms); callbacks still run only through the existing tick helper. Each independent boot starts at 1700000000000 ms unless supplied a retained clock. The round-trip helper preserves the clock across reloads, calls the real autosave callback, compares LocalStorage with runtime state and compares the complete reloaded state. Random mining rolls are controlled only in tests. The browser smoke suite similarly controls Date.now and interval callbacks. No wall-clock sleeping, second framework or performance benchmark was added.

Run the existing commands from the repository root:

```text
node --check game/game.js
node --check game/ores.js
node --check game/docs/tests/save-versioning.test.cjs
node --check game/docs/tests/browser-smoke.cjs
node --test game/docs/tests/save-versioning.test.cjs
node game/docs/tests/browser-smoke.cjs
```

The browser command needs Playwright and a browser: use the existing TEFI_PLAYWRIGHT_PATH and TEFI_BROWSER_CHANNEL overrides when using an installed Edge (msedge). No dependencies were installed or replaced for this ticket.

**Results: 222 Node tests passed, 0 failed**, including all 217 prior cases and five new behavioural cases. Syntax checks passed. The Edge smoke suite passed all ten reported scenarios with no unexpected console/page errors, including exact recovery download, reset cancellation/confirmation and successful storage retry. The Node suite runs in approximately three seconds locally; the 20-reload sequence takes well under one second.

### Foundation status and limits

V1-010 through V1-015 provide a stable, regression-tested foundation for the currently implemented persistence lifecycle and subsequent V1 development, subject to the documented limits below. This does not certify the entire game or V1 release readiness. New gameplay/schema changes still require their own migration and regression coverage.

Known limits remain normal-gameplay storage write/quota handling, non-atomic cross-tab coordination and non-transactional intermediate writes. Supported recovery storage failures are covered; tests do not claim resilience to process interruption between arbitrary writes. Automated execution is configured by V1-003 below. The fresh XP 0 versus absent legacy XP 100 inconsistency and UI-side stoneValue refresh remain unchanged.

V1-015 was reviewed and accepted. The gameplay roadmap resumes with V1-020 progression review after the automation ticket below.

## Automated execution — V1-003

The root package.json provides the same commands locally and in GitHub Actions. The only direct development dependency is pinned Playwright 1.62.1; package-lock.json records the dependency tree. No gameplay code or test assertions changed.

From the repository root, with Node 24 LTS and npm installed:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npx --no-install playwright install --with-deps --only-shell chromium
npm run test:browser
```

npm test runs the four JavaScript syntax checks followed by the full 222-case Node suite. Individual commands are npm run test:syntax and npm run test:node. Browser installation is a one-time prerequisite per Playwright/browser revision. Linux needs the system dependencies installed by --with-deps. On Windows/macOS, --with-deps may be omitted. The browser tests use a temporary loopback server and controlled clocks/randomness; they do not contact production services.

Local Edge remains supported: set TEFI_BROWSER_CHANNEL=msedge and run npm run test:browser with Edge installed. TEFI_PLAYWRIGHT_PATH remains an optional existing override; ordinary installations resolve the locked local dependency. CI uses neither override and runs Chromium headless shell.

.github/workflows/tests.yml defines **TEFI Tests**, with one **Syntax, Node and Chromium** check on Ubuntu 24.04 / Node 24 LTS. It triggers for pull requests targeting main and pushes to main, including draft PRs. Branch pushes do not separately trigger duplicate PR jobs; a newer run cancels a superseded run for the same PR/ref. No path filters can leave the check indefinitely pending. Jobs have a 15-minute timeout.

Steps separately report dependency installation, syntax checks, Node tests, Chromium installation and browser smoke tests. Nonzero exits fail the job; no assertions are weakened or failures ignored. Actions are pinned to commit SHAs, permissions are contents: read, and checkout does not persist credentials. There are no secrets, deployments, releases, repository writes or automatic merges. No dependency/browser cache is added for this small dependency tree.

Node 24 follows the [Node LTS release schedule](https://nodejs.org/en/about/previous-releases). Chromium installation follows [Playwright's CI guidance](https://playwright.dev/docs/ci) and [headless-shell installation guidance](https://playwright.dev/docs/browsers). Installation needs npm/browser-download network access; test execution itself does not.

The check name **Syntax, Node and Chromium** can be made required in branch protection separately. Branch protection is unchanged. Workflow configuration alone does not prevent merging a failing PR.

Local verification and actual GitHub-hosted results are reported separately on the V1-003 PR. V1-020 — Fresh Save Progression Review is the next gameplay ticket; it is not started here.

## GAME28 — read-only Inventory presentation

No gameplay-save fields, migrations, known-absence defaults or load-time writes are added. Available raw counts, processed Lots, materials and Pickaxe copies retain their established authorities. Queued/reserved inputs and resolved uncommitted output remain unavailable. Presentation does not merge or reprice historical cohorts. Private failed writes retain the previous visible stock until exact Retry commits; untagged legacy mode exposes only its supported available data. Recovery remains independent and preserves original raw bytes. See [GAME28](game28/README.md).

## GAME29 — Furnace presentation only

No save fields, defaults, migration or load-time writes are added. The Furnace UI reads existing available stock and compatible cohort metadata, delegates to existing quotes and commands, and keeps only a transient confirmation intent. Canonical timed reservations, inherited private manual sales and untagged legacy raw sales remain distinct. Failed private writes publish nothing until the existing exact Retry succeeds; the UI does not reconstruct a candidate. GAME25 timing, GAME26 preferences and GAME27 accounting remain unchanged. See [GAME29](game29/README.md).

## GAME30 — Shop presentation and private legacy retirement

No schema fields, migration, defaults or load-time writes are added. Shop levels, Cash and purchase accounting remain authoritative in existing commands; UI quote fingerprints are transient. Exact failed-write candidates and bytes remain unchanged until Retry publishes them once. Private-mode Dropper/Adder/Multiplier controls and purchase entry points are disabled, without deleting ownership or inventing replacement machines. Original legacy mode remains functional. Existing private historical Adder-derived Stone value and captured sale values are preserved pending an explicit repricing decision; this is not a zeroing migration. See [GAME30](game30/README.md).
