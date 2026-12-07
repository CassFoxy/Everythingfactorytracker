/* GAME27: read-only presentation of validated GAME19 observations. */
(function (root, factory) {
  const model = factory();
  if (typeof module === "object" && module.exports) module.exports = model;
  else root.StatisticsViewModel = model;
})(globalThis, () => {
  "use strict";
  function create(ores, accounting) {
    const ids = Object.keys(ores).sort((a, b) => ores[a].tier - ores[b].tier);
    const raw = ["stone", ...ids];
    const name = (id) => (id === "stone" ? "Stone" : ores[id].name);
    const label = (key) =>
      key
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/^./, (c) => c.toUpperCase());
    const sum = (values) =>
      values.reduce((n, v) => n + BigInt(v), 0n).toString();
    function format(value) {
      const decimal = accounting.decimal(value);
      const [whole, fraction] = decimal.split(".");
      const exact =
        whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") +
        (fraction ? "." + fraction : "");
      if (whole.length < 7) return { exact, short: exact };
      const power = Math.floor((whole.length - 1) / 3) * 3,
        digits = whole.length - power;
      const suffix = { 6: "M", 9: "B", 12: "T" }[power] || " × 10^" + power;
      return {
        exact,
        short:
          "≈" +
          whole.slice(0, digits) +
          "." +
          whole.slice(digits, digits + 2).padEnd(2, "0") +
          suffix,
      };
    }
    const utc = (ms) =>
      new Date(ms).toISOString().replace("T", " ").replace("Z", " UTC");
    function snapshot(state, scope = "lifetime") {
      if (!["lifetime", "thisRebirth"].includes(scope))
        throw Error("Invalid statistics scope");
      const stats = state.statistics,
        g = stats[scope].gameplay;
      const card = (id, title, value, note, icon) => ({
        id,
        title,
        ...format(value),
        note,
        icon,
      });
      const groups = [],
        group = (id, title, headers, rows, note = "", children = []) => ({
          id,
          title,
          headers,
          rows,
          note,
          children,
        });
      const tierGroups = (prefix, headers, row) =>
        Array.from({ length: 5 }, (_, tier) => {
          const members = raw.filter(
            (id) => (id === "stone" ? 0 : ores[id].tier) === tier,
          );
          return group(
            prefix + "-" + tier,
            tier ? "Tier " + tier : "Stone",
            headers,
            members.map(row),
          );
        });
      groups.push(
        group(
          "resources",
          "Resource acquisitions",
          [],
          [],
          "Base awards are after material substitution; duplicates are extra units. Manual actions are counted separately. Processing output is not a new acquisition.",
          tierGroups(
            "resource",
            [
              "Resource",
              "Manual base",
              "Duplicates",
              "Manual awarded",
              "Miner awarded",
            ],
            (id) => [
              name(id),
              g.manualBase[id],
              g.manualDuplicates[id],
              g.manualOutput[id],
              g.minerOutput[id],
            ],
          ),
        ),
      );
      groups.push(
        group(
          "materials",
          "Materials (not ores)",
          ["Material", "Observed acquisitions"],
          Object.entries(g.materials).map(([id, n]) => [label(id), n]),
          "Materials are separate from ore and never duplicated.",
        ),
      );
      groups.push(
        group(
          "polisher",
          "Polisher output — established coverage",
          [],
          [],
          stats.coverage.polished === "from-start"
            ? "Polished observations from this save’s start."
            : "Retained GAME09 observations; their coverage predates GAME19's new counters.",
          [1, 2, 3, 4].map((t) =>
            group(
              "polished-" + t,
              "Tier " + t,
              ["Ore", "Polished output"],
              ids
                .filter((id) => ores[id].tier === t)
                .map((id) => [name(id), stats[scope].polishedOutput[id]]),
            ),
          ),
        ),
      );
      const attempts = ids.flatMap((id) => g.refineAttempts[id]);
      groups.push(
        group(
          "refiner",
          "Refiner processing",
          ["Record", "Observed quantity"],
          [
            ["Attempts", sum(attempts)],
            [
              "Surviving passes",
              sum(ids.flatMap((id) => g.refineSurvived[id])),
            ],
            [
              "Destroyed units",
              sum(ids.flatMap((id) => g.refineDestroyed[id])),
            ],
            ["Gem Dust earned", g.gemDustEarned],
          ],
          "Dust includes awards from destroyed units. Repeated surviving passes are processed output, not newly gathered ore.",
          ids
            .filter((id) => g.refineAttempts[id].some((n) => n > 0))
            .map((id) =>
              group(
                "refine-" + id,
                name(id),
                ["Attempted pass", "Attempts", "Survived", "Destroyed"],
                g.refineAttempts[id].flatMap((n, i) =>
                  n
                    ? [
                        [
                          i + 1,
                          n,
                          g.refineSurvived[id][i],
                          g.refineDestroyed[id][i],
                        ],
                      ]
                    : [],
                ),
              ),
            ),
        ),
      );
      groups.push(
        group(
          "furnace",
          "Furnace sales",
          [],
          [],
          "Recorded credited Cash uses captured transaction values, never today's prices. Developer Furnace earnings are identified in Economy.",
          ["raw", "polished", "refined"].map((stage) =>
            group(
              "sales-" + stage,
              label(stage) + " sales",
              ["Resource / Refine Count", "Sold", "Credited Cash"],
              Object.entries(g.sales[stage]).flatMap(([id, cells]) =>
                (stage === "refined" ? cells : [cells]).flatMap((cell, i) =>
                  cell.amount
                    ? [
                        [
                          name(id) +
                            (stage === "refined" ? " · Count " + (i + 1) : ""),
                          cell.amount,
                          cell.cash,
                        ],
                      ]
                    : [],
                ),
              ),
            ),
          ),
        ),
      );
      groups.push(
        group(
          "economy",
          "Cash and economy",
          ["Source", "Recorded Cash"],
          [
            ["Furnace earnings", g.cashEarned],
            ["Testing Furnace earnings (included above)", g.testingCashEarned],
            ["Actual spending", g.cashSpent],
            ["Resale refunds", g.cashRefunded],
            [
              "Developer grants (excluded from earnings)",
              g.developerCashGranted,
            ],
            ...Object.entries(g.spending).map(([k, v]) => [
              "Spent: " + label(k),
              v,
            ]),
            ...Object.entries(g.refunds).map(([k, v]) => [
              "Refund: " + label(k),
              v,
            ]),
          ],
          "Balances are shown above. Developer grants and resale refunds are not qualifying Furnace earnings.",
        ),
      );
      groups.push(
        group(
          "xp",
          "Gameplay Factory XP",
          ["Source", "Observed XP credits"],
          [
            ["Manual mining", g.xpManual],
            ["Automated Miner", g.xpMiner],
            ["Furnace processing", g.xpFurnace],
          ],
          "These scoped event credits do not replace permanent actual Factory XP. No material-specific XP is implied.",
        ),
      );
      groups.push(
        group(
          "currencies",
          "Stardust and Gem Dust",
          ["Record", "Observed amount"],
          [
            ["Rebirth Stardust earned", g.stardustRebirthEarned],
            ["Perk Stardust spent", g.stardustPerksSpent],
            ["Refiner Gem Dust earned", g.gemDustEarned],
          ],
          "Current Stardust and Gem Dust balances are separate, permanent balances shown above. Dust spending has no active consumer.",
        ),
      );
      groups.push(
        group(
          "transactions",
          "Recorded transactions",
          ["Type", "Committed transactions"],
          [
            ["Cash purchases", g.cashPurchases],
            ["Permanent perk purchases", g.perkPurchases],
            ["Machine resales", g.resales],
          ],
          "One bulk purchase counts as one transaction.",
        ),
      );
      groups.push(
        group(
          "history",
          "Rebirth history — latest 100 observed completions",
          [
            "Rebirth",
            "Completed (UTC)",
            "Cash basis",
            "Gain level",
            "Stardust award",
          ],
          stats.rebirthHistory
            .slice()
            .reverse()
            .map((h) => [
              h.sequence,
              utc(h.completedAtMs),
              h.cashBasis,
              h.gainLevel,
              h.award,
            ]),
          "Permanent history in both views. Latest 100 observed completions; earlier aggregate totals remain retained. No unrecorded durations or prior Rebirths are reconstructed.",
        ),
      );
      groups.push(
        group(
          "bests",
          "Personal bests — observed lifetime",
          ["Record", "Best"],
          Object.entries(stats.bests).map(([k, v]) => [label(k), v]),
          "Permanent observed maxima, including testing-funded states. Current-Rebirth bests are not separately tracked.",
        ),
      );
      return {
        scope,
        scopeName: scope === "lifetime" ? "Observed lifetime" : "This Rebirth",
        coverage:
          "New counters: observations since GAME19 tracking began (" +
          utc(stats.coverage.startedAtMs) +
          "). Earlier activity is unknown. Polished output: " +
          (stats.coverage.polished === "from-start"
            ? "tracked from this save’s start."
            : "retained GAME09 observations; not reset at GAME19 activation.") +
          " Prior completed Rebirths at activation: " +
          format(stats.coverage.baselineRebirthCount).exact +
          ". Play time and challenge tracking are unavailable pending policy/consumer approval.",
        balances: [
          card(
            "cash",
            "Current Cash",
            state.cash,
            "Current balance, not scope earnings",
            "cash",
          ),
          card(
            "xp",
            "Actual Factory XP",
            state.factoryXP,
            "Permanent; retained through Rebirth",
            "statistics",
          ),
          card(
            "level",
            "Factory Level",
            state.factoryLevel,
            "Derived from permanent actual XP",
            "upgrade",
          ),
          card(
            "rebirths",
            "Completed Rebirths",
            state.rebirthCount,
            "Permanent completion count",
            "rebirth",
          ),
          card(
            "stardust",
            "Stardust balance",
            state.stardust,
            "Permanent current balance",
            "stardust",
          ),
          card(
            "gemdust",
            "Gem Dust balance",
            state.gemDust,
            "Permanent current balance",
            "gemDust",
          ),
          card(
            "collection",
            "Collection discoveries",
            ids.filter((id) => state.oreCollection[id] > 0).length,
            "Permanent unique base ores / " + ids.length,
            "collection",
          ),
        ],
        overview: [
          card(
            "clicks",
            "Manual actions",
            g.manualClicks,
            "One per committed click",
            "mine",
          ),
          card(
            "gathered",
            "Resources gathered",
            sum([
              ...Object.values(g.manualOutput),
              ...Object.values(g.minerOutput),
              ...Object.values(g.materials),
            ]),
            "Raw ores, Stone and materials",
            "inventory",
          ),
          card(
            "manual",
            "Manual resources",
            sum(Object.values(g.manualOutput)),
            "Base + duplicates; excludes materials",
            "mine",
          ),
          card(
            "miner",
            "Miner resources",
            sum(Object.values(g.minerOutput)),
            "Automated raw output",
            "miner",
          ),
          card(
            "earned",
            "Furnace Cash earned",
            g.cashEarned,
            "Actual credited Cash; includes testing subset",
            "cash",
          ),
          card(
            "spent",
            "Cash spent",
            g.cashSpent,
            "Actual purchase debits",
            "purchase",
          ),
        ],
        groups,
      };
    }
    return Object.freeze({ format, snapshot, utc });
  }
  return Object.freeze({ create });
});
