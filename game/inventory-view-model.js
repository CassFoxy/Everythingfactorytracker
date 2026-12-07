/* GAME28: read-only facts from existing available stock and machine ownership. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.InventoryViewModel = api;
})(globalThis, () => {
  function create(ores, inventory, pickaxes, format) {
    const ids = Object.keys(ores).sort((a, b) => ores[a].tier - ores[b].tier);
    const name = (id) => (id === "stone" ? "Stone" : ores[id].name);
    const metadata = (lot) => {
      inventory.validateLot(lot);
      return Object.fromEntries(
        [
          "resourceId",
          "stage",
          "refineCount",
          "polishedValue",
          "preRefinerValue",
          "refineBonus",
        ].map((k) => [k, lot[k]]),
      );
    };
    const identity = (lot) => JSON.stringify(metadata(lot));
    function lotFact(lot) {
      const key = identity(lot),
        unit =
          lot.stage === "polished"
            ? lot.polishedValue
            : lot.stage === "refined"
              ? lot.preRefinerValue * (1 + lot.refineBonus)
              : null;
      return {
        key,
        resourceId: lot.resourceId,
        name: name(lot.resourceId),
        tier: ores[lot.resourceId]?.tier || 0,
        stage: lot.stage,
        amount: lot.amount,
        ...metadata(lot),
        unit,
        icon: lot.resourceId,
      };
    }
    function snapshot(state) {
      const supported = state.developmentProfile === "miner-1";
      const sections = {
        raw: ["stone", ...ids].map((id) => ({
          key: "raw:" + id,
          resourceId: id,
          name: name(id),
          tier: ores[id]?.tier || 0,
          stage: "raw",
          amount: state.inventory[id],
          baseValue: id === "stone" ? state.stoneValue : ores[id].value,
          icon: id,
        })),
        polished: [],
        refined: [],
        materials: [],
        pickaxes: [],
      };
      const work = [];
      if (supported) {
        for (const stage of ["polished", "refined"])
          sections[stage] = state.processedInventory[stage]
            .map(lotFact)
            .sort(
              (a, b) =>
                ids.indexOf(a.resourceId) - ids.indexOf(b.resourceId) ||
                a.refineCount - b.refineCount,
            );
        sections.materials = Object.entries(state.materials).map(
          ([id, amount]) => ({
            key: "material:" + id,
            name: id[0].toUpperCase() + id.slice(1),
            stage: "materials",
            amount,
            icon: id,
          }),
        );
        sections.pickaxes = [
          { id: "pickaxe:default", tier: 0 },
          ...state.manual.pickaxes,
        ].map((p) => ({
          key: p.id,
          name: p.tier
            ? name(pickaxes.recipe(p.tier).ore) + " Pickaxe"
            : "Default Pickaxe",
          stage: "pickaxes",
          tier: p.tier,
          icon: "pickaxe" + p.tier,
          equipped: p.id === state.manual.equippedPickaxeId,
          durability: p.tier ? p.remainingDurability : null,
          maximum: p.tier
            ? pickaxes.maximum(p.tier, state.permanentPerks.pickaxeDurability)
            : null,
        }));
        const machines = [
          ...state.factory.miners,
          ...state.factory.polishers,
          ...(state.factory.refiner ? [state.factory.refiner] : []),
          ...(state.factory.furnace ? [state.factory.furnace] : []),
        ];
        for (const m of machines) {
          for (const q of m.queue || [])
            work.push({
              owner: m.id,
              status: "Queued raw input",
              lot: lotFact(q.lot),
            });
          if (!m.cycle) continue;
          const c = m.cycle;
          for (const lot of c.inputs)
            work.push({
              owner: m.id,
              status:
                c.phase === "resolved"
                  ? "Resolved cycle input (not available)"
                  : "Reserved input",
              lot: lotFact(lot),
            });
          if (c.phase === "resolved") {
            for (const lot of c.result.outputs)
              work.push({
                owner: m.id,
                status: "Pending output — not committed",
                lot: lotFact(lot),
              });
            if (c.result.gemDustDelta)
              work.push({
                owner: m.id,
                status: "Pending Gem Dust — not committed",
                amount: c.result.gemDustDelta,
              });
            if (c.result.cashDelta)
              work.push({
                owner: m.id,
                status: "Pending Cash — not committed",
                amount: c.result.cashDelta,
              });
          }
        }
        // Older private Furnace reservations already own their inputs; never add them to available stock.
        if (!state.factory.furnace)
          for (const b of state.autoFurnaceBatch || [])
            work.push({
              owner: "Inherited Furnace",
              status: "Reserved input",
              lot: {
                ...sections.raw.find((r) => r.resourceId === b.key),
                amount: b.amount,
              },
            });
      }
      return { supported, sections, work };
    }
    function find(state, stage, key) {
      return (
        snapshot(state).sections[stage]?.find((e) => e.key === key) || null
      );
    }
    function details(entry) {
      const rows = [
        ["Stage", entry.stage],
        ["Identity", entry.name],
      ];
      if (entry.tier !== undefined) rows.push(["Tier", entry.tier]);
      if (entry.amount !== undefined)
        rows.push(["Available quantity", format(entry.amount).exact]);
      if (entry.stage === "raw")
        rows.push(
          ["Catalogue base value", "$" + format(entry.baseValue).exact],
          [
            "Sale value",
            "Review the current Furnace quote; base value is not a guaranteed payout.",
          ],
        );
      if (entry.stage === "polished")
        rows.push([
          "Captured unit value",
          "$" + format(entry.polishedValue).exact,
        ]);
      if (entry.stage === "refined")
        rows.push(
          ["Refine Count", entry.refineCount],
          [
            "Captured pre-Refiner value",
            "$" + format(entry.preRefinerValue).exact,
          ],
          ["Saved refine bonus", String(entry.refineBonus)],
          ["Resulting unit value", "$" + format(entry.unit).exact],
          [
            "Eligibility",
            entry.refineCount === 15
              ? "Terminal: cannot refine again"
              : "Eligible for another pass in existing Refiner controls",
          ],
        );
      if (entry.stage === "pickaxes")
        rows.push(
          ["Copy ID", entry.key],
          ["Equipment", entry.equipped ? "Equipped" : "Not equipped"],
          [
            "Durability",
            entry.durability === null
              ? "Indestructible"
              : format(entry.durability).exact +
                " / " +
                format(entry.maximum).exact,
          ],
          ["Status", entry.durability === 0 ? "Broken" : "Usable"],
        );
      return rows;
    }
    return Object.freeze({ snapshot, find, details, identity });
  }
  return Object.freeze({ create });
});
