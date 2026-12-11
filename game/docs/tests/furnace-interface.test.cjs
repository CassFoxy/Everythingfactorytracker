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
const [O, I] = vm.runInContext("[ORES,InventoryModel]", context),
  M = require("../../furnace-view-model.js").create(O, I);
const state = () => ({
  developmentProfile: "miner-1",
  inventory: Object.fromEntries(
    ["stone", ...Object.keys(O)].map((id) => [id, 0]),
  ),
  processedInventory: { polished: [], refined: [] },
});
const lot = (stage = "polished", value = 30, count = 0, amount = 5) =>
  I.createLot({
    resourceId: "ruby",
    stage,
    amount,
    refineCount: count,
    polishedValue: stage === "polished" ? value : null,
    preRefinerValue: stage === "refined" ? value : null,
    refineBonus: stage === "refined" ? 0.125 : null,
  });
test("GAME29 catalogue uses Stone and all twenty authoritative ores in tier order", () => {
  const s = state();
  for (const id in s.inventory) s.inventory[id] = 1;
  const rows = M.stock(s);
  assert.equal(rows.length, 21);
  assert.equal(new Set(rows.map((e) => e.key)).size, 21);
  assert.equal(rows[0].name, "Stone");
  for (const e of rows.slice(1)) {
    assert.equal(e.name, O[e.lot.resourceId].name);
    assert.equal(e.tier, O[e.lot.resourceId].tier);
  }
  assert.deepEqual(
    rows.map((e) => e.tier),
    rows.map((e) => e.tier).sort((a, b) => a - b),
  );
});
test("GAME29 zero, unavailable, queued and pending stock is never selectable", () => {
  const s = state();
  s.factory = {
    polishers: [
      {
        queue: [lot()],
        cycle: { phase: "resolved", result: { outputs: [lot()] } },
      },
    ],
  };
  assert.equal(M.stock(s).length, 0);
  s.inventory.stone = 1;
  assert.equal(M.stock(s).length, 1);
  s.inventory.stone = 0;
  assert.equal(M.stock(s).length, 0);
});
test("GAME29 same compatible grouping as Furnace with full immutable cohort identity", () => {
  const s = state();
  s.processedInventory.polished = [
    lot(),
    lot("polished", 33),
    lot("polished", 30, 0, 2),
  ];
  const before = JSON.stringify(s),
    rows = M.stock(s);
  assert.equal(rows.length, 2);
  assert.equal(rows.find((e) => e.lot.polishedValue === 30).lot.amount, 7);
  assert.notEqual(rows[0].key, rows[1].key);
  assert.equal(JSON.stringify(s), before);
});
test("GAME29 all fifteen refined counts and distinct bases remain separate", () => {
  const s = state();
  s.processedInventory.refined = Array.from({ length: 15 }, (_, i) =>
    lot("refined", 30, i + 1),
  );
  s.processedInventory.refined.push(lot("refined", 33, 7));
  const rows = M.stock(s);
  assert.equal(rows.length, 16);
  assert.equal(new Set(rows.map((e) => e.key)).size, 16);
  assert.equal(rows.at(-1).lot.refineCount, 15);
  for (const e of rows) assert.equal(e.lot.refineBonus, 0.125);
});
test("GAME29 untagged legacy exposes raw only, inherited private includes processed", () => {
  const s = state();
  s.inventory.stone = 2;
  s.processedInventory.polished = [lot()];
  assert.equal(M.stock(s).length, 2);
  delete s.developmentProfile;
  assert.equal(M.stock(s).length, 1);
});
test("GAME29 options delegate every percentage to authoritative quote adapter unchanged", () => {
  const e = { lot: lot() },
    calls = [],
    q = { amount: 2, value: 33.375, total: 66.75, durationMs: 1234.567 };
  const result = M.options(e, (l, p) => {
    assert.equal(l, e.lot);
    calls.push(p);
    return q;
  });
  assert.deepEqual(calls, [0.25, 0.5, 1]);
  for (const r of result) {
    assert.equal(r.total, q.total);
    assert.equal(r.value, q.value);
    assert.equal(r.durationMs, q.durationMs);
  }
  assert.equal(e.lot.amount, 5);
});
test("GAME29 blocked options do not call quote or alter ownership", () => {
  const e = { lot: lot() };
  assert.deepEqual(
    M.options(
      e,
      () => {
        throw Error("must not run");
      },
      "Awaiting settlement",
    ).map((o) => o.error),
    Array(3).fill("Awaiting settlement"),
  );
  assert.equal(e.lot.amount, 5);
});
test("GAME29 quote failures remain readable disabled actions, never guessed payouts", () => {
  const opts = M.options({ lot: lot() }, () => {
    throw Error("Cash precision exhausted");
  });
  assert.equal(
    opts.every(
      (o) => o.error === "Cash precision exhausted" && o.total === undefined,
    ),
    true,
  );
});
test("GAME29 identity ignores quantity and array position but retains every value field", () => {
  const a = lot("refined", 30, 7),
    b = { ...a, amount: 1 };
  assert.equal(M.key(a), M.key(b));
  for (const patch of [
    { refineCount: 8 },
    { preRefinerValue: 33 },
    { refineBonus: 0.25 },
    { resourceId: "amber" },
  ])
    assert.notEqual(M.key(a), M.key({ ...a, ...patch }));
});
