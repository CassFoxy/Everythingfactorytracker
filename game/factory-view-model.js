// Read-only labels for UI02. GAME25 supplies all timing and progress.
(function (root, build) {
  if (typeof module === "object" && module.exports)
    module.exports = build(require("./factory-feedback-model.js"));
  else root.FactoryViewModel = build(root.FactoryFeedbackModel);
})(globalThis, (feedback) => {
  "use strict";
  function activity(machine, now, idle = "Idle") {
    const cycle = machine?.cycle;
    if (!cycle)
      return {
        label: machine?.queue?.length ? "Queued" : idle,
        detail: "",
        icon: "idle",
      };
    const progress = feedback.progress(cycle, now);
    if (cycle.phase === "resolved")
      return {
        label: "Resolved",
        detail: "Awaiting settlement",
        icon: "processing",
      };
    return {
      label: "Reserved",
      detail:
        progress?.remainingMs > 0
          ? Math.floor(progress.percent) +
            "% · " +
            (progress.remainingMs / 1000).toFixed(1) +
            "s left"
          : "Awaiting resolution",
      icon: "active",
    };
  }
  function risk(refiner, levels, model) {
    const cycle = refiner.cycle;
    const lot = cycle?.inputs[0] ?? refiner.selection;
    if (!lot || lot.refineCount >= 15 || cycle?.phase === "resolved")
      return null;
    const e = cycle?.effectContext ?? { tier: refiner.tier, ...levels };
    return {
      lot,
      dust: model.getDustChance(e.tier, lot.refineCount, e.dustChanceLevel),
      destruction: model.getDestructionChance(
        lot.refineCount,
        e.stabilityLevel,
      ),
    };
  }
  function queueState(machine, available) {
    if (machine.queue.length)
      return machine.queue.some(
        (q) => q.lot.resourceId === machine.selectedOreId,
      )
        ? "Use Process batch"
        : "Select queued ore";
    return !machine.selectedOreId
      ? "Select raw ore"
      : available
        ? "Ready"
        : "No raw stock";
  }
  return Object.freeze({ activity, risk, queueState });
});
