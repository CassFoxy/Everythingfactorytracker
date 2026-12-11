/* GAME29: read-only catalogue and quote presentation. No inventory authority. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.FurnaceViewModel = api;
})(globalThis, () => {
  function create(ores, inventory) {
    const ids = [
      "stone",
      ...Object.keys(ores).sort((a, b) => ores[a].tier - ores[b].tier),
    ];
    const metadata = (lot) =>
      Object.fromEntries(
        [
          "resourceId",
          "stage",
          "refineCount",
          "polishedValue",
          "preRefinerValue",
          "refineBonus",
        ].map((k) => [k, lot[k]]),
      );
    const key = (lot) =>
      lot.stage === "raw"
        ? "raw:" + lot.resourceId
        : JSON.stringify(metadata(lot));
    function stock(state) {
      const lots = ids
        .filter((id) => state.inventory[id] > 0)
        .map((id) => ({
          resourceId: id,
          stage: "raw",
          amount: state.inventory[id],
          refineCount: 0,
          polishedValue: null,
          preRefinerValue: null,
          refineBonus: null,
        }));
      if (state.developmentProfile === "miner-1") {
        let grouped = inventory.createProcessedInventory();
        for (const lot of [
          ...state.processedInventory.polished,
          ...state.processedInventory.refined,
        ])
          grouped = inventory.addProcessedLot(grouped, lot);
        for (const stage of ["polished", "refined"])
          lots.push(
            ...grouped[stage].sort(
              (a, b) =>
                ids.indexOf(a.resourceId) - ids.indexOf(b.resourceId) ||
                a.refineCount - b.refineCount ||
                key(a).localeCompare(key(b)),
            ),
          );
      }
      return lots.map((lot) => ({
        key: key(lot),
        lot,
        name: lot.resourceId === "stone" ? "Stone" : ores[lot.resourceId].name,
        tier: ores[lot.resourceId]?.tier || 0,
      }));
    }
    // The adapter calls the existing mode-specific quantity and quote functions.
    function options(entry, quote, blocked = "") {
      return [0.25, 0.5, 1].map((percent) => {
        try {
          if (blocked) throw Error(blocked);
          return { percent, ...quote(entry.lot, percent), error: null };
        } catch (e) {
          return { percent, error: e.message };
        }
      });
    }
    return Object.freeze({ stock, key, metadata, options });
  }
  return Object.freeze({ create });
});
