/* GAME30: read-only Shop presentation; quotes and purchases retain their existing authority. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ShopViewModel = api;
})(globalThis, () => {
  function create(shop, pickaxe) {
    // Existing renderDevelopmentShop effect labels, with Luck delegated to its consumer.
    const effect = (id, n) =>
      id === "miningPower"
        ? "+" + 2 * n + " raw Power"
        : id === "miningLuck"
          ? pickaxe.manualLuck(0, n).toFixed(2) + "× Shop Luck"
          : (0.5 * n).toFixed(1) + "% per resource";
    function rows(state, { pending = false, recovery = false } = {}) {
      if (state.developmentProfile !== "miner-1") return [];
      return Object.entries(shop.definitions).map(([id, d]) => {
        const level = state.shop[id];
        shop.validateLevel(id, level);
        const options = [1, 10, "max"].map((mode) => {
          try {
            const q = shop.quote(id, level, mode, state.cash);
            return {
              mode,
              ...q,
              reason: recovery
                ? "Save Recovery active"
                : pending
                  ? "Save pending Retry"
                  : q.levels
                    ? ""
                    : level === d.max
                      ? "Max Level"
                      : "Insufficient Cash",
            };
          } catch (e) {
            return {
              mode,
              reason: recovery
                ? "Save Recovery active"
                : pending
                  ? "Save pending Retry"
                  : e.message,
            };
          }
        });
        return {
          id,
          name: d.name,
          level,
          max: d.max,
          current: effect(id, level),
          next: level < d.max ? effect(id, level + 1) : null,
          nextPrice: level < d.max ? shop.price(id, level + 1) : null,
          options,
        };
      });
    }
    return Object.freeze({ rows });
  }
  return Object.freeze({ create });
});
