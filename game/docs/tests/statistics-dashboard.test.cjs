"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const context = vm.createContext({});
vm.runInContext(
  fs.readFileSync(path.join(__dirname, "../../ores.js"), "utf8"),
  context,
);
const A = vm.runInContext("GameplayStatisticsModel", context),
  ores = vm.runInContext("ORES", context);
const M = require("../../statistics-model.js").create(ores, A);
function state() {
  return {
    cash: 0,
    factoryXP: 0,
    factoryLevel: 0,
    rebirthCount: 0,
    stardust: 0,
    gemDust: 0,
    oreCollection: Object.fromEntries(Object.keys(ores).map((k) => [k, 0])),
    statistics: A.extend(
      {
        lifetime: {
          polishedOutput: Object.fromEntries(
            Object.keys(ores).map((k) => [k, 0]),
          ),
        },
        thisRebirth: {
          polishedOutput: Object.fromEntries(
            Object.keys(ores).map((k) => [k, 0]),
          ),
        },
      },
      0,
      1700000000000,
      true,
    ),
  };
}
const group = (view, id) => view.groups.find((g) => g.id === id);
test("GAME27 fresh overview separates balances, permanent progress and observed scope", () => {
  const s = state(),
    view = M.snapshot(s);
  assert.equal(view.balances.length, 7);
  assert.equal(view.overview.length, 6);
  assert.ok(view.balances.every((c) => c.exact === "0"));
  assert.ok(view.overview.every((c) => c.exact === "0"));
  assert.match(view.coverage, /Earlier activity is unknown/);
  assert.match(view.coverage, /UTC/);
  assert.match(
    view.coverage,
    /Play time and challenge tracking are unavailable/,
  );
  assert.equal(group(view, "history").rows.length, 0);
  assert.throws(() => M.snapshot(s, "invented"));
});
for (const scope of ["lifetime", "thisRebirth"])
  test("GAME27 scoped resources, duplicates and materials " + scope, () => {
    const s = state(),
      g = s.statistics[scope].gameplay;
    g.manualClicks = 2;
    g.manualBase.ruby = 9;
    g.manualDuplicates.ruby = 4;
    g.manualOutput.ruby = 13;
    g.materials.wood = 1;
    g.minerOutput.stone = 5;
    s.oreCollection.ruby = 100;
    const v = M.snapshot(s, scope);
    assert.equal(v.overview.find((c) => c.id === "clicks").exact, "2");
    assert.equal(v.overview.find((c) => c.id === "gathered").exact, "19");
    assert.equal(v.balances.find((c) => c.id === "collection").exact, "1");
    const rows = group(v, "resources").children.flatMap((g) => g.rows);
    assert.deepEqual(
      rows.find((r) => r[0] === "Ruby"),
      ["Ruby", 9, 4, 13, 0],
    );
    assert.equal(rows.length, 21);
    assert.equal(group(v, "materials").rows[0][1], 1);
  });
test("GAME27 all ore tiers use catalogue order and immutable input", () => {
  const s = state(),
    before = JSON.stringify(s),
    v = M.snapshot(s);
  assert.deepEqual(
    group(v, "resources").children.map((c) => c.rows.length),
    [1, 5, 5, 5, 5],
  );
  assert.equal(JSON.stringify(s), before);
  assert.equal(group(v, "polisher").children.flatMap((c) => c.rows).length, 20);
});
test("GAME27 processing uses saved pass counts and credited historical sales", () => {
  const s = state(),
    g = s.statistics.lifetime.gameplay;
  s.statistics.lifetime.polishedOutput.ruby = 42;
  g.refineAttempts.ruby[6] = 10;
  g.refineSurvived.ruby[6] = 3;
  g.refineDestroyed.ruby[6] = 7;
  g.gemDustEarned = 8;
  for (const stage of ["raw", "polished", "refined"]) {
    const cell =
      stage === "refined" ? g.sales[stage].ruby[6] : g.sales[stage].ruby;
    cell.amount = 3;
    cell.cash = "123456789012345678901.125";
  }
  const v = M.snapshot(s);
  assert.deepEqual(
    JSON.parse(JSON.stringify(group(v, "refiner").children[0].rows)),
    [[7, 10, 3, 7]],
  );
  assert.equal(group(v, "refiner").rows[3][1], 8);
  for (const c of group(v, "furnace").children)
    assert.equal(c.rows[0][2], "123456789012345678901.125");
  assert.equal(
    group(v, "polisher")
      .children.flatMap((c) => c.rows)
      .find((r) => r[0] === "Ruby")[1],
    42,
  );
});
test("GAME27 economy sources and XP remain separate", () => {
  const s = state(),
    g = s.statistics.lifetime.gameplay;
  Object.assign(g, {
    cashEarned: "10.125",
    cashSpent: "9",
    cashRefunded: "5",
    developerCashGranted: "1000",
    testingCashEarned: "7",
    xpManual: 2,
    xpMiner: 3,
    xpFurnace: 4,
  });
  s.cash = 999;
  s.factoryXP = 200;
  s.factoryLevel = 1;
  const v = M.snapshot(s);
  assert.equal(v.balances[0].exact, "999");
  assert.equal(v.overview.find((c) => c.id === "earned").exact, "10.125");
  assert.deepEqual(
    group(v, "xp").rows.map((r) => r[1]),
    [2, 3, 4],
  );
  assert.equal(group(v, "economy").rows[4][1], "1000");
});
test("GAME27 retained history and bests are lifetime in both scopes", () => {
  const s = state();
  s.rebirthCount = 4;
  s.statistics.coverage.baselineRebirthCount = 3;
  s.statistics.coverage.polished = "retained-game09";
  s.statistics.rebirthHistory = [
    {
      sequence: 4,
      completedAtMs: 1700000000000,
      cashBasis: 1000000,
      gainLevel: 0,
      award: 10,
    },
  ];
  s.statistics.bests.cash = 5000000;
  for (const scope of ["lifetime", "thisRebirth"]) {
    const v = M.snapshot(s, scope);
    assert.match(v.coverage, /retained GAME09/);
    assert.equal(group(v, "history").rows.length, 1);
    assert.match(group(v, "history").rows[0][1], /UTC$/);
    assert.equal(group(v, "bests").rows[0][1], 5000000);
    assert.match(
      group(v, "bests").note,
      /Current-Rebirth bests are not separately tracked/,
    );
  }
});
for (const value of [
  0,
  0.125,
  1e-7,
  1e21,
  "123456789012345678901234567890.12345",
  "1" + "0".repeat(500),
])
  test("GAME27 exact formatting " + String(value).slice(0, 35), () => {
    const result = M.format(value);
    assert.equal(result.exact.replaceAll(",", ""), A.decimal(value));
    assert.ok(
      result.short.length < result.exact.length ||
        result.short === result.exact,
    );
  });
test("GAME27 integer aggregation never loses units above Number precision", () => {
  const s = state(),
    g = s.statistics.lifetime.gameplay;
  g.manualOutput.stone = 2 ** 53;
  g.manualOutput.ruby = 1;
  g.minerOutput.ruby = 2;
  g.materials.wood = 1;
  assert.equal(
    M.snapshot(s).overview.find((c) => c.id === "gathered").exact,
    "9,007,199,254,740,996",
  );
});
