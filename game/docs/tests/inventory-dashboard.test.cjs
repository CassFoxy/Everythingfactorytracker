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
const [ores, I, P, A, R] = vm.runInContext(
  "[ORES,InventoryModel,PickaxeModel,GameplayStatisticsModel,RefinerModel]",
  context,
);
const format = require("../../statistics-model.js").create(ores, A).format;
const M = require("../../inventory-view-model.js").create(ores, I, P, format);
function state() {
  return {
    developmentProfile: "miner-1",
    stoneValue: 1,
    inventory: Object.fromEntries(
      ["stone", ...Object.keys(ores)].map((id) => [id, 0]),
    ),
    processedInventory: { polished: [], refined: [] },
    materials: { wood: 0, scrap: 0, metal: 0 },
    manual: { equippedPickaxeId: "pickaxe:default", pickaxes: [] },
    permanentPerks: { pickaxeDurability: 0 },
    factory: { miners: [], polishers: [], refiner: null, furnace: null },
    autoFurnaceBatch: [],
  };
}
const polished = (value = 15, amount = 3) =>
  I.createLot({
    resourceId: "ruby",
    stage: "polished",
    refineCount: 0,
    amount,
    polishedValue: value,
    preRefinerValue: null,
    refineBonus: null,
  });
test("GAME28 raw catalogue has Stone and exactly twenty distinct ordered ores, including zero stock", () => {
  const s = state(),
    v = M.snapshot(s);
  assert.equal(v.sections.raw.length, 21);
  assert.equal(new Set(v.sections.raw.map((e) => e.resourceId)).size, 21);
  assert.equal(v.sections.raw[0].resourceId, "stone");
  for (let t = 1; t <= 4; t++)
    assert.equal(v.sections.raw.filter((e) => e.tier === t).length, 5);
  assert.ok(v.sections.raw.every((e) => e.amount === 0));
  assert.equal(v.sections.pickaxes[0].durability, null);
});
test("GAME28 current stock never reads Collection or lifetime counters", () => {
  const s = state();
  s.inventory.ruby = 4;
  s.oreCollection = { ruby: 1000 };
  s.statistics = { lifetime: { ruby: 999 } };
  const before = JSON.stringify(s);
  assert.equal(M.find(s, "raw", "raw:ruby").amount, 4);
  M.snapshot(s);
  assert.equal(JSON.stringify(s), before);
  s.inventory.ruby = 0;
  assert.equal(M.find(s, "raw", "raw:ruby").amount, 0);
  assert.equal(s.oreCollection.ruby, 1000);
});
test("GAME28 incompatible and already stacked compatible cohorts are not merged or rewritten", () => {
  const s = state();
  s.processedInventory.polished = [
    polished(30, 5),
    polished(33, 8),
    polished(30, 2),
  ];
  const before = JSON.stringify(s),
    v = M.snapshot(s);
  assert.equal(v.sections.polished.length, 3);
  assert.notEqual(v.sections.polished[0].key, v.sections.polished[1].key);
  assert.equal(v.sections.polished[0].key, v.sections.polished[2].key);
  assert.equal(JSON.stringify(s), before);
  assert.equal(M.find(s, "polished", M.identity(polished(33))).amount, 8);
});
for (let pass = 1; pass <= 15; pass++)
  test(
    "GAME28 historical Refined pass " +
      pass +
      " preserves basis, bonus and quantity",
    () => {
      const s = state(),
        lot = I.createLot({
          resourceId: "ruby",
          stage: "refined",
          refineCount: pass,
          amount: 7,
          polishedValue: null,
          preRefinerValue: 30,
          refineBonus: pass <= 5 ? (0.5 * (5 - pass)) / 4 : -0.09 * (pass - 5),
        });
      s.processedInventory.refined = [lot];
      const e = M.snapshot(s).sections.refined[0];
      assert.equal(e.preRefinerValue, 30);
      assert.equal(e.unit, 30 * (1 + lot.refineBonus));
      assert.equal(e.amount, 7);
      assert.equal(e.refineCount, pass);
      assert.match(
        JSON.stringify(M.details(e)),
        pass === 15 ? /Terminal/ : /Eligible/,
      );
    },
  );
test("GAME28 reserved, queued and pending output never contribute to available quantities", () => {
  const s = state(),
    input = polished(15, 2);
  s.factory.refiner = {
    id: "refiner:4",
    cycle: {
      phase: "resolved",
      inputs: [input],
      result: {
        outputs: [
          I.createLot({
            resourceId: "ruby",
            stage: "refined",
            refineCount: 1,
            amount: 1,
            polishedValue: null,
            preRefinerValue: 15,
            refineBonus: 0.5,
          }),
        ],
        gemDustDelta: 2,
        cashDelta: 0,
      },
    },
  };
  const v = M.snapshot(s);
  assert.equal(v.sections.polished.length, 0);
  assert.equal(v.sections.refined.length, 0);
  assert.equal(v.work.length, 3);
  assert.match(v.work[1].status, /Pending/);
  assert.equal(v.work[2].amount, 2);
});
test("GAME28 material and independent Pickaxe summaries preserve broken state, equipment and maximum", () => {
  const s = state();
  s.materials.wood = 11;
  s.permanentPerks.pickaxeDurability = 100;
  s.manual.pickaxes = [
    {
      id: "pickaxe:7",
      tier: 1,
      remainingDurability: 0,
      lastManualEquipOrder: 0,
    },
    {
      id: "pickaxe:8",
      tier: 1,
      remainingDurability: 2999,
      lastManualEquipOrder: 2,
    },
  ];
  s.manual.equippedPickaxeId = "pickaxe:8";
  const v = M.snapshot(s);
  assert.equal(v.sections.materials[0].amount, 11);
  assert.equal(v.sections.pickaxes.length, 3);
  assert.equal(v.sections.pickaxes[1].durability, 0);
  assert.equal(v.sections.pickaxes[2].maximum, 3000);
  assert.equal(v.sections.pickaxes[2].equipped, true);
});
test("GAME28 exact large quantity and captured fractional value details", () => {
  const s = state();
  s.inventory.stone = 1e21;
  s.processedInventory.polished = [polished(0.125, 2)];
  assert.match(
    JSON.stringify(M.details(M.snapshot(s).sections.raw[0])),
    /1,000,000,000,000,000,000,000/,
  );
  assert.match(
    JSON.stringify(M.details(M.snapshot(s).sections.polished[0])),
    /0.125/,
  );
});
test("GAME28 legacy exposes only authoritative available raw resources", () => {
  const s = {
    inventory: state().inventory,
    stoneValue: 2,
    oreCollection: { ruby: 99 },
  };
  const v = M.snapshot(s);
  assert.equal(v.supported, false);
  assert.equal(v.sections.raw.length, 21);
  assert.equal(v.sections.pickaxes.length, 0);
  assert.equal(v.work.length, 0);
});
test("GAME28 metadata identity survives array reorder and quantity changes; stale cohort is absent", () => {
  const s = state();
  s.processedInventory.polished = [polished(30), polished(33)];
  const key = M.identity(s.processedInventory.polished[0]);
  s.processedInventory.polished.reverse();
  s.processedInventory.polished[1].amount = 1;
  assert.equal(M.find(s, "polished", key).polishedValue, 30);
  s.processedInventory.polished.pop();
  assert.equal(M.find(s, "polished", key), null);
});
