const test = require("node:test"),
  assert = require("node:assert/strict");
const { activity, risk, queueState } = require("../../factory-view-model.js");
const cycle = {
  phase: "reserved",
  startedAtMs: 1000,
  durationMs: 2000,
  inputs: [{ refineCount: 4 }],
  effectContext: { tier: 3, dustChanceLevel: 2, stabilityLevel: 1 },
};
for (const [machine, now, label, detail] of [
  [{}, 0, "Idle", ""],
  [{ queue: [{}] }, 0, "Queued", ""],
  [{ cycle }, 2000, "Reserved", "50% · 1.0s left"],
  [{ cycle }, 3001, "Reserved", "Awaiting resolution"],
  [
    { cycle: { ...cycle, phase: "resolved" } },
    3100,
    "Resolved",
    "Awaiting settlement",
  ],
])
  test("Factory " + label + " " + detail, () => {
    const before = JSON.stringify(machine);
    const view = activity(machine, now);
    assert.equal(view.label, label);
    assert.equal(view.detail, detail);
    assert.equal(JSON.stringify(machine), before);
  });
test("Queue activity is independent of available stock", () => {
  const m = { queue: [] };
  assert.equal(queueState(m, 1), "Select raw ore");
  m.selectedOreId = "ruby";
  assert.equal(queueState(m, 0), "No raw stock");
  assert.equal(queueState(m, 1), "Ready");
  m.queue.push({ lot: { resourceId: "amber" } });
  assert.equal(queueState(m, 1), "Select queued ore");
  m.selectedOreId = "amber";
  assert.equal(queueState(m, 0), "Use Process batch");
});
test("Risk delegates to the existing model with captured effects and the reserved cohort", () => {
  const m = { tier: 7, selection: { refineCount: 9 }, cycle },
    levels = { dustChanceLevel: 4, stabilityLevel: 8 };
  const model = {
    getDustChance: (...a) => a,
    getDestructionChance: (...a) => a,
  };
  assert.deepEqual(risk(m, levels, model), {
    lot: cycle.inputs[0],
    dust: [3, 4, 2],
    destruction: [4, 1],
  });
  m.cycle = { ...cycle, phase: "resolved" };
  assert.equal(risk(m, levels, model), null);
  m.cycle = null;
  assert.deepEqual(risk(m, levels, model).dust, [7, 9, 4]);
  m.selection.refineCount = 15;
  assert.equal(risk(m, levels, model), null);
});
