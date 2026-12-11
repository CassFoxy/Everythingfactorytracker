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
const [shop, pickaxe] = vm.runInContext(
  "[ManualShopModel,PickaxeModel]",
  context,
);
const model = require("../../shop-view-model.js").create(shop, pickaxe);
const state = (cash = 10000) => ({
  developmentProfile: "miner-1",
  cash,
  shop: {
    miningPower: 0,
    miningLuck: 0,
    miningDuplication: 0,
    minerUnlocked: false,
  },
});
test("GAME30 catalogue retains three existing IDs, names, caps and current/next effects", () => {
  const rows = model.rows(state());
  assert.deepEqual(
    rows.map((r) => r.id),
    Object.keys(shop.definitions),
  );
  assert.deepEqual(
    rows.map((r) => r.max),
    [75, 150, 100],
  );
  assert.deepEqual(
    rows.map((r) => r.current),
    ["+0 raw Power", "1.00× Shop Luck", "0.0% per resource"],
  );
  assert.deepEqual(
    rows.map((r) => r.next),
    ["+2 raw Power", "1.05× Shop Luck", "0.5% per resource"],
  );
  for (const row of rows) assert.equal(row.name, shop.definitions[row.id].name);
});
for (const id of Object.keys(shop.definitions))
  test(`GAME30 ${id}: every level and bulk mode delegates exact quote without mutating state`, () => {
    for (let level = 0; level <= shop.definitions[id].max; level++) {
      const s = state(1e15);
      s.shop[id] = level;
      const before = JSON.stringify(s),
        row = model.rows(s).find((r) => r.id === id);
      assert.equal(row.level, level);
      assert.equal(
        row.nextPrice,
        level === row.max ? null : shop.price(id, level + 1),
      );
      for (const o of row.options) {
        let q;
        try {
          q = shop.quote(id, level, o.mode, s.cash);
        } catch (e) {
          assert.equal(o.reason, e.message);
          continue;
        }
        for (const key of ["levels", "target", "cost", "remaining"])
          assert.equal(o[key], q[key]);
        assert.equal(
          o.reason,
          q.levels ? "" : level === row.max ? "Max Level" : "Insufficient Cash",
        );
      }
      assert.equal(JSON.stringify(s), before);
    }
  });
test("GAME30 partial Buy10 and Max display actual levels, total and remaining Cash", () => {
  const s = state(250),
    r = model.rows(s)[0];
  for (const o of r.options) {
    assert.equal(o.levels, 1);
    assert.equal(o.target, 1);
    assert.equal(o.cost, 250);
    assert.equal(o.remaining, 0);
  }
  s.shop.miningPower = 74;
  s.cash = 1e15;
  assert.equal(model.rows(s)[0].options[1].levels, 1);
});
test("GAME30 unavailable reasons distinguish funds, caps, retry, recovery and unsupported mode", () => {
  assert.equal(model.rows(state(0))[0].options[0].reason, "Insufficient Cash");
  const s = state();
  s.shop.miningPower = 75;
  assert.equal(model.rows(s)[0].next, null);
  assert.equal(model.rows(s)[0].options[0].reason, "Max Level");
  for (const [flags, reason] of [
    [{ pending: true }, "Save pending Retry"],
    [{ recovery: true }, "Save Recovery active"],
  ])
    assert.ok(
      model
        .rows(state(), flags)
        .every((r) => r.options.every((o) => o.reason === reason)),
    );
  assert.deepEqual(model.rows({ cash: 1000 }), []);
});
test("GAME30 quote arithmetic errors remain unavailable rather than estimated", () => {
  const m = require("../../shop-view-model.js").create(
    {
      ...shop,
      quote() {
        throw Error("Cash precision exhausted");
      },
    },
    pickaxe,
  );
  assert.ok(
    m
      .rows(state())
      .every((r) =>
        r.options.every(
          (o) =>
            o.reason === "Cash precision exhausted" && o.cost === undefined,
        ),
      ),
  );
});
test("GAME30 huge exact prices are not shortened by the view model", () => {
  const s = state(1e20);
  s.shop.miningLuck = 149;
  const r = model.rows(s).find((r) => r.id === "miningLuck");
  assert.equal(r.nextPrice, shop.price("miningLuck", 150));
  assert.equal(r.next, "8.50× Shop Luck");
});
