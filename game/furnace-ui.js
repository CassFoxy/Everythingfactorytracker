/* GAME29: transient Furnace presentation; existing commands remain authoritative. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id),
    model = FurnaceViewModel.create(ORES, InventoryModel);
  const modal = $("furnaceModal"),
    confirm = $("smeltConfirmModal"),
    cards = new Map();
  const format = StatisticsViewModel.create(
    ORES,
    GameplayStatisticsModel,
  ).format;
  const number = (n) => (n < 0 ? "−" : "") + format(Math.abs(n)).exact;
  const make = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const set = (node, text) => {
    if (node.textContent !== text) node.textContent = text;
  };
  let signature = "",
    builds = 0,
    returnFocus = null,
    confirmFocus = null,
    intent = null,
    submitted = false,
    filter = "all";
  const shown = (n) => n.style.display === "block";
  const blocked = () =>
    recoveryState.active
      ? "Finish save recovery before processing."
      : pendingDevelopmentWrite
        ? "Saving is paused. Use Retry to save the exact prepared transaction."
        : save.factory?.furnace?.cycle ||
            autoFurnaceState.processing ||
            save.autoFurnaceBatch?.length
          ? "The Furnace owns an active batch. Wait for its settlement."
          : "";
  const capacity = () =>
    developerFurnaceEnabled()
      ? null
      : hasCanonicalFurnace()
        ? FurnaceModel.getCapacity(save.factory.furnace.tier)
        : FURNACES[save.furnaceTier].capacity;
  function quote(lot, percent) {
    let amount;
    const requested =
      hasCanonicalFurnace() || lot.stage !== "raw"
        ? polishedSaleQuantity(lot.amount, percent, null)
        : Math.floor(lot.amount * percent);
    if (hasCanonicalFurnace() || lot.stage !== "raw")
      amount = polishedSaleQuantity(lot.amount, percent, capacity());
    else {
      amount = Math.min(
        Math.floor(lot.amount * percent),
        capacity() === null ? lot.amount : capacity(),
      );
      if (amount <= 0)
        throw Error(
          "This percentage selects zero items. Choose a larger batch.",
        );
    }
    const q = hasCanonicalFurnace()
      ? canonicalSmeltQuote(save, lot, amount)
      : isMinerDevelopment()
        ? lot.stage === "raw"
          ? developmentSmeltQuote(save, lot.resourceId, amount)
          : developmentPolishedSmeltQuote(save, lot, amount)
        : {
            value:
              lot.resourceId === "stone"
                ? save.stoneValue
                : ORES[lot.resourceId].value,
          };
    return {
      requested,
      amount,
      ...q,
      total: q.total === undefined ? amount * q.value : q.total,
    };
  }
  const title = (e) =>
    (e.lot.stage === "raw"
      ? "Raw "
      : e.lot.stage === "polished"
        ? "Polished "
        : "Refined " + e.lot.refineCount + " · ") + e.name;
  function mode() {
    return (
      (hasCanonicalFurnace()
        ? "Canonical Furnace · Tier " + save.factory.furnace.tier + "/20"
        : isMinerDevelopment()
          ? "Inherited private Furnace · " + FURNACES[save.furnaceTier].name
          : "Legacy Furnace · " + FURNACES[save.furnaceTier].name) +
      (developerFurnaceEnabled() ? " · Developer testing ×1,000" : "")
    );
  }
  function select(stage) {
    filter = stage;
    $("furnaceRawHeading").hidden = !["all", "raw"].includes(stage);
    $("polishedFurnaceSection").hidden =
      !isMinerDevelopment() || stage === "raw";
    for (const b of $("furnaceStageFilters").children)
      b.setAttribute("aria-pressed", String(b.dataset.stage === stage));
    for (const c of cards.values())
      c.row.hidden = stage !== "all" && c.entry.lot.stage !== stage;
  }
  function render(force = false) {
    if (!save || (!force && !shown(modal)) || recoveryState.active) return;
    status();
    const sig = JSON.stringify([
      save.inventory,
      save.processedInventory,
      save.cash,
      save.stoneValue,
      save.furnaceTier,
      save.factory?.furnace,
      save.developerTools,
      save.permanentPerks,
      blocked(),
    ]);
    if (sig === signature) return;
    signature = sig;
    builds++;
    const entries = model.stock(save),
      active = new Set();
    $("polishedFurnaceSection").hidden = !isMinerDevelopment();
    for (const b of $("furnaceStageFilters").children)
      b.hidden =
        !isMinerDevelopment() &&
        ["polished", "refined"].includes(b.dataset.stage);
    if (!isMinerDevelopment() && ["polished", "refined"].includes(filter))
      filter = "all";
    for (const e of entries) {
      active.add(e.key);
      let c = cards.get(e.key);
      if (!c) {
        const row = make("section", null, "furnace-cohort furnace-stock-card"),
          heading = make("strong"),
          details = make("p"),
          estimate = make("p"),
          actions = make("div", null, "furnace-cohort-actions");
        row.tabIndex = -1;
        row.dataset.stage = e.lot.stage;
        const icon = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "svg",
          ),
          use = document.createElementNS("http://www.w3.org/2000/svg", "use");
        icon.setAttribute("class", "ui-icon");
        icon.setAttribute("viewBox", "0 0 32 32");
        icon.setAttribute("aria-hidden", "true");
        use.setAttribute("href", "assets/ui/icons.svg#" + e.lot.resourceId);
        icon.append(use);
        row.append(icon, heading, details, estimate, actions);
        c = {
          row,
          heading,
          details,
          estimate,
          actions,
          expanded: hasCanonicalFurnace(),
          buttons: [],
        };
        c.select = make("button", "Select");
        c.select.onclick = () => {
          c.expanded = true;
          refreshActions(c);
          c.buttons.find((b) => !b.disabled)?.focus();
        };
        actions.append(c.select);
        for (const percent of [0.25, 0.5, 1]) {
          const b = make("button", percent * 100 + "%");
          b.onclick = () => prepare(c.entry.key, percent);
          actions.append(b);
          c.buttons.push(b);
        }
        cards.set(e.key, c);
      }
      c.entry = e;
      set(c.heading, title(e));
      const lot = e.lot;
      let detail =
        "Available: " +
        number(lot.amount) +
        " · " +
        (e.tier ? "Ore Tier " + e.tier : "Stone");
      if (lot.stage !== "raw")
        detail += " · Captured unit value: $" + number(processedUnitValue(lot));
      if (lot.stage === "refined")
        detail +=
          " · Pre-Refiner basis $" +
          number(lot.preRefinerValue) +
          " · Saved bonus " +
          number(lot.refineBonus) +
          " (ratio)";
      set(c.details, detail);
      c.options = model.options(e, quote, blocked());
      const full = c.options[2];
      set(
        c.estimate,
        full.error ||
          "100% requested: " +
            number(full.requested) +
            " · Current batch: " +
            number(full.amount) +
            " · Unit $" +
            number(full.value) +
            " · Quoted Cash $" +
            number(full.total),
      );
      c.row.dataset.tier = String(e.tier);
      refreshActions(c);
      const parent = $(
        lot.stage === "raw" ? "furnaceItems" : "polishedFurnaceItems",
      );
      if (c.row.parentNode !== parent) parent.append(c.row);
    }
    for (const [key, c] of cards)
      if (!active.has(key)) {
        if (c.row.contains(document.activeElement))
          $("furnaceStageFilters").firstElementChild.focus();
        c.row.remove();
        cards.delete(key);
      }
    for (const [id, stage] of [
      ["furnaceItems", "raw"],
      ["polishedFurnaceItems", "processed"],
    ]) {
      const p = $(id);
      let empty = p.querySelector(".furnace-empty");
      const has = entries.some((e) =>
        stage === "raw" ? e.lot.stage === "raw" : e.lot.stage !== "raw",
      );
      if (!has && !empty) {
        empty = make(
          "p",
          stage === "raw"
            ? "No available raw resources. Mine ore or return here after production."
            : "No completed processed stock available. Queued, reserved and pending output is not available to sell.",
          "furnace-empty",
        );
        p.append(empty);
      } else if (has) empty?.remove();
    }
    // Reorder only changed positions; retain DOM identity and keyboard focus.
    const focused = document.activeElement;
    for (const stage of ["raw", "processed"]) {
      const parent = $(
        stage === "raw" ? "furnaceItems" : "polishedFurnaceItems",
      );
      entries
        .filter((e) =>
          stage === "raw" ? e.lot.stage === "raw" : e.lot.stage !== "raw",
        )
        .forEach((e, i) => {
          const row = cards.get(e.key).row;
          if (parent.children[i] !== row)
            parent.insertBefore(row, parent.children[i] || null);
        });
    }
    if (
      focused?.isConnected &&
      modal.contains(focused) &&
      document.activeElement !== focused
    )
      focused.focus({ preventScroll: true });
    select(filter);
  }
  function refreshActions(c) {
    c.actions.setAttribute("role", "group");
    c.actions.setAttribute("aria-label", "Batch for " + title(c.entry));
    c.select.title = "Select " + title(c.entry);
    c.select.hidden = c.expanded;
    c.select.disabled = !!blocked();
    c.buttons.forEach((b, i) => {
      b.hidden = !c.expanded;
      const o = c.options?.[i];
      b.disabled = !o || !!o.error;
      b.title =
        o?.error ||
        "Process " +
          number(o.amount) +
          " of " +
          number(c.entry.lot.amount) +
          " available · $" +
          number(o.total);
    });
  }
  function prepare(key, percent) {
    if (blocked()) {
      set($("furnaceFeedback"), blocked());
      return;
    }
    const e = model.stock(save).find((e) => e.key === key);
    if (!e) {
      set($("furnaceFeedback"), "This stock changed. Select the batch again.");
      render(true);
      return;
    }
    for (const c of cards.values())
      c.row.dataset.selected = String(c.entry.key === key);
    if (e.lot.stage === "raw")
      prepareSmelt(
        e.lot.resourceId,
        e.lot.resourceId === "stone"
          ? save.stoneValue
          : ORES[e.lot.resourceId].value,
        percent,
      );
    else prepareDevelopmentPolishedSmelt(e.lot, percent);
  }
  function evidence() {
    const p = pendingSmelt,
      lot = p.cohort || furnaceRawLot(p.key, 1),
      e = model.stock(save).find((e) => e.key === model.key(lot));
    if (!e || p.amount <= 0 || p.amount > e.lot.amount)
      throw Error("Selected stock is no longer available.");
    let q;
    if (hasCanonicalFurnace()) q = canonicalSmeltQuote(save, lot, p.amount);
    else if (isMinerDevelopment())
      q =
        lot.stage === "raw"
          ? developmentSmeltQuote(save, lot.resourceId, p.amount)
          : developmentPolishedSmeltQuote(save, lot, p.amount);
    else {
      const value =
        lot.resourceId === "stone"
          ? save.stoneValue
          : ORES[lot.resourceId].value;
      if (p.amount > capacity() || p.value !== value)
        throw Error("Legacy quote changed.");
      q = { value, total: value * p.amount };
    }
    return {
      key: e.key,
      available: e.lot.amount,
      amount: p.amount,
      quote: q,
      mode: mode(),
      capacity: capacity(),
      xpLevel: isMinerDevelopment() ? perkLevel(save, "factoryXP") : null,
    };
  }
  function capture(percent) {
    try {
      submitted = false;
      intent = JSON.stringify(evidence());
      confirmFocus = document.activeElement;
      const e = JSON.parse(intent),
        timed = hasCanonicalFurnace();
      set($("confirmFurnaceMode"), mode());
      set($("confirmValue"), number(e.quote.value));
      set($("confirmTotal"), number(e.quote.total));
      set(
        $("confirmWorkflow"),
        timed
          ? "Confirm reserves input now. Cash and XP arrive only after the timed batch commits."
          : "Confirm completes the existing manual sale. No timed manual cycle is used in this mode.",
      );
      set(
        $("confirmAvailability"),
        "Available " +
          number(e.available) +
          (percent
            ? " · Requested " +
              number(
                quote(
                  model.stock(save).find((row) => row.key === e.key).lot,
                  percent,
                ).requested,
              )
            : "") +
          " · Selected " +
          number(e.amount) +
          " · Capacity " +
          (e.capacity === null ? "Unlimited (testing)" : number(e.capacity)),
      );
      set(
        $("confirmXP"),
        isMinerDevelopment()
          ? "Quoted Factory XP: " +
              number(developmentXPAward(e.amount, perkLevel(save, "factoryXP")))
          : "Legacy smelting grants its existing per-item Factory XP.",
      );
      $("furnaceConfirmAction").disabled = false;
      modal.inert = true;
      $("furnaceCancelAction").focus();
    } catch (error) {
      intent = null;
      set($("smeltFeedback"), error.message);
      $("furnaceConfirmAction").disabled = true;
    }
  }
  function validateConfirmation() {
    try {
      if (blocked()) throw Error(blocked());
      if (!intent || intent !== JSON.stringify(evidence()))
        throw Error(
          "Stock or Furnace quote changed. Cancel and select the batch again.",
        );
      intent = null;
      submitted = true;
      $("furnaceConfirmAction").disabled = true;
      return true;
    } catch (error) {
      set($("smeltFeedback"), error.message);
      return false;
    }
  }
  function cancelled() {
    intent = null;
    modal.inert = false;
    if (submitted && !hasCanonicalFurnace()) {
      for (const card of cards.values()) {
        card.expanded = false;
        refreshActions(card);
      }
      confirmFocus =
        confirmFocus
          ?.closest(".furnace-stock-card")
          ?.querySelector("button:not([hidden]):not(:disabled)") ||
        modal.querySelector(".close-button");
    }
    submitted = false;
    if (confirmFocus?.isConnected && shown(modal))
      (confirmFocus.disabled
        ? modal.querySelector(".close-button")
        : confirmFocus
      ).focus();
    confirmFocus = null;
  }
  function status() {
    if (globalThis.TEFIUI)
      $("furnaceIllustration").style.backgroundPosition =
        TEFIUI.icons.machines.furnace;
    set($("furnaceOverviewTitle"), mode());
    set(
      $("furnaceCapacitySummary"),
      "Manual batch capacity: " +
        (capacity() === null ? "Unlimited (testing)" : number(capacity())),
    );
    set(
      $("furnaceWorkflow"),
      hasCanonicalFurnace()
        ? "Timed manual processing. Automatic processing at Tier 3+ can select available Raw, Polished and Refined stock."
        : isMinerDevelopment()
          ? "Inherited private mode: immediate manual sales; Auto Furnace handles raw stock only. Modernise explicitly from Factory to activate canonical processing."
          : "Legacy mode: raw resources only. Existing manual sales and raw Auto Furnace remain unchanged.",
    );
    set($("furnaceBlocked"), blocked());
    const owned = save.factory?.furnace;
    set(
      $("furnaceModifiers"),
      owned
        ? "Current normal sale multiplier: " +
            number(
              FurnaceModel.calculateSaleValue(
                1,
                owned.tier,
                perkLevel(save, "furnaceValue"),
              ),
            ) +
            "× · New cycle duration: " +
            FurnaceModel.getFinalInterval(
              owned.tier,
              perkLevel(save, "furnaceSpeed"),
            ).toFixed(3) +
            "s" +
            (developerFurnaceEnabled()
              ? " · Testing applies ×1,000 once afterward"
              : "")
        : "Manual sale value uses this mode’s existing raw or captured cohort value.",
    );
    const cycle = save.factory?.furnace?.cycle,
      p = hasCanonicalFurnace()
        ? FactoryFeedbackModel.progress(cycle, Date.now())
        : null;
    set(
      $("furnaceBatchDetails"),
      cycle
        ? (cycle.effectContext.kind === "legacyFurnaceV1"
            ? "Historical 10-second reservation"
            : "Captured Tier " + cycle.effectContext.tier) +
            " · " +
            cycle.inputs
              .map(
                (l) =>
                  number(l.amount) +
                  " " +
                  l.stage +
                  " " +
                  developmentOre(l.resourceId).name,
              )
              .join(", ") +
            " · Captured Cash $" +
            number(furnaceResult(cycle).cashDelta) +
            " (not yet paid)"
        : "",
    );
    $("furnaceViewProgress").hidden = !p || !cycle;
    if (p) {
      $("furnaceViewProgress").value = p.percent;
      set(
        $("furnaceTiming"),
        p.state +
          (cycle
            ? " · " +
              Math.floor(p.percent) +
              "%" +
              (p.remainingMs
                ? " · " + (p.remainingMs / 1000).toFixed(1) + "s remaining"
                : " · payout awaits committed settlement")
            : ""),
      );
    } else
      set(
        $("furnaceTiming"),
        autoFurnaceState.processing
          ? "Auto Furnace is processing its existing raw batch."
          : "Idle · no active batch",
      );
    const f = save.factory?.furnace;
    set(
      $("furnacePreferencesSummary"),
      f
        ? "Automation preference: " +
            (f.autoEnabled ? "On" : "Off") +
            " · " +
            {
              oresStone: "All resources and stages",
              oresOnly: "Ores, all stages",
              stoneOnly: "Stone only",
            }[f.resourceMode] +
            " · " +
            { available: "Available stock", full: "Full capacity only" }[
              f.batchMode
            ] +
            (developerFurnaceEnabled()
              ? " · Paused for Developer testing"
              : f.tier < 3
                ? " · Available at Tier 3"
                : "")
        : "Automation: " +
            (developerFurnaceEnabled()
              ? "Paused for Developer testing"
              : save.furnaceTier < 2
                ? "Not available at this tier"
                : (save.autoFurnaceEnabled ? "On" : "Off") +
                  " · " +
                  {
                    oresStone: "Raw ores and Stone",
                    oresOnly: "Raw ores only",
                    stoneOnly: "Stone only",
                  }[save.autoFurnaceMode] +
                  " · " +
                  { available: "Available stock", full: "Full capacity only" }[
                    save.autoFurnaceBatchMode
                  ]),
    );
  }
  function open(hint) {
    if (recoveryState.active || pendingDevelopmentWrite) return;
    returnFocus = document.activeElement;
    modal.style.display = "block";
    modal.inert = false;
    render(true);
    for (const card of cards.values()) {
      card.expanded = hasCanonicalFurnace();
      refreshActions(card);
    }
    const c = hint && cards.get(hint);
    if (c) {
      select(c.entry.lot.stage);
      c.row.dataset.selected = "true";
      c.row.focus();
      c.row.scrollIntoView({ block: "nearest" });
    } else modal.querySelector(".close-button").focus();
  }
  function close() {
    modal.style.display = "none";
    if (shown(confirm)) closeSmeltConfirm();
    if (returnFocus?.isConnected && !returnFocus.closest("[inert]"))
      returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  }
  for (const panel of [modal, confirm])
    panel.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        panel === confirm ? closeSmeltConfirm() : close();
      }
      if (e.key === "Tab") {
        const controls = [
            ...panel.querySelectorAll(
              'button:not(:disabled),select:not(:disabled),input:not(:disabled),[tabindex="0"]',
            ),
          ].filter((n) => n.getClientRects().length),
          first = controls[0],
          last = controls.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    });
  for (const b of $("furnaceStageFilters").children)
    b.onclick = () => select(b.dataset.stage);
  $("furnaceManagePreferences").onclick = () => {
    close();
    TEFIUI.selectFactory("furnace");
    const control = hasCanonicalFurnace()
      ? $("canonicalFurnaceAuto")
      : $("autoFurnaceModeSelect");
    const target =
      control && !control.disabled
        ? control
        : !$("upgradeFurnace").disabled
          ? $("upgradeFurnace")
          : $("furnaceCard");
    if (target.id === "furnaceCard") target.tabIndex = -1;
    target.focus();
  };
  globalThis.FurnaceView = Object.freeze({
    open,
    close,
    render,
    capture,
    validateConfirmation,
    cancelled,
    status,
    snapshot: () => ({ builds, cards: cards.size, filter }),
  });
})();
