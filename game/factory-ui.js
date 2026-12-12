// GAME31. Called inside UI02's coalesced refresh with its observer disconnected.
globalThis.FactoryView = (() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const { activity, risk, queueState } = FactoryViewModel;
  const minerButton = (slot) =>
    $(slot === 1 ? "buyMiner" : "minerSlotAction" + slot);
  const percent = new Intl.NumberFormat("en", {
    style: "percent",
    maximumFractionDigits: 3,
  });
  const slots = [],
    strips = {};
  function text(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }
  function attr(node, key, value) {
    if (node.getAttribute(key) !== String(value)) node.setAttribute(key, value);
  }
  function node(type, cls) {
    const n = document.createElement(type);
    n.className = cls;
    return n;
  }
  function setup() {
    for (const kind of ["miner", "polisher"]) {
      const miner = kind === "miner";
      for (let slot = 1; slot <= (miner ? 5 : 3); slot++) {
        const button = miner ? minerButton(slot) : $("polisherAction" + slot);
        const card = button.closest(".miner-slot"),
          hint = node("small", "slot-requirement");
        card.append(hint);
        const title = (miner ? "Miner" : "Polisher") + " slot " + slot;
        attr(card.querySelector("progress"), "aria-label", title + " progress");
        slots.push({
          miner,
          slot,
          button,
          card,
          hint,
          title,
          art: card.querySelector(".ui-machine-art"),
          icon: card.querySelector(".ui-slot-state use"),
          label: card.querySelector(".ui-slot-state span"),
        });
      }
    }
    for (const [kind, anchor] of Object.entries({
      miner: "unlockMiner",
      polisher: "polisherPanel",
      refiner: "buyRefiner",
      furnace: "canonicalFurnaceBenefits",
    })) {
      const strip = node("div", "workstation");
      strip.id = kind + "Overview";
      const fields = Array.from({ length: 3 }, () => {
        const cell = node("div", "station-cell"),
          key = node("small", ""),
          value = node("strong", "");
        cell.append(key, value);
        strip.append(cell);
        return [key, value];
      });
      const link = node("button", "station-link");
      link.type = "button";
      link.onclick = () => {
        if (kind === "miner") {
          TEFIUI.selectShop("mining");
          $("miningPowerCard").focus();
          $("miningPowerCard").scrollIntoView({ block: "nearest" });
        } else {
          openInventory();
          TEFIUI.selectInventory(
            kind === "polisher"
              ? "raw"
              : save.factory.refiner?.selection?.stage || "polished",
          );
        }
      };
      if (kind !== "furnace") strip.append(link);
      if (kind === "miner" || kind === "polisher") {
        const jump = node("button", "station-link station-jump");
        jump.type = "button";
        jump.textContent = "Details ↓";
        const title = $(kind + "DetailTitle");
        title.tabIndex = -1;
        jump.onclick = () => {
          title.focus();
          title.scrollIntoView({ block: "nearest" });
        };
        strip.append(jump);
      }
      strips[kind] = { fields, link };
      if (kind === "polisher")
        $(anchor).querySelector(".polisher-slots").after(strip);
      else $(anchor).before(strip);
      const panel =
        kind === "furnace"
          ? $("canonicalFurnaceDetails").parentElement
          : $(kind + "Panel");
      panel.addEventListener(
        "click",
        (event) => {
          if (event.detail > 1 && event.target.closest("button")) {
            event.preventDefault();
            event.stopImmediatePropagation();
          }
        },
        true,
      );
      panel.addEventListener("keydown", (event) => {
        if (
          event.repeat &&
          event.target.closest("button") &&
          event.key === "Enter"
        )
          event.preventDefault();
      });
    }
  }
  function overview(kind, cells, action = "") {
    const { fields, link } = strips[kind];
    fields.forEach(([key, value], i) => {
      text(key, cells[i][0]);
      text(value, cells[i][1]);
    });
    text(link, action);
    if (link.nextElementSibling)
      link.nextElementSibling.hidden =
        kind === "miner"
          ? !selectedDevelopmentMinerId
          : !selectedDevelopmentPolisherId;
  }
  function slotView(s, m, selected, now) {
    const { card, button, miner, slot, title } = s;
    const locked = miner && !save.factory.minerSlots[slot - 1];
    const state = m
      ? activity(m, now)
      : locked
        ? { label: "Locked", icon: "locked" }
        : { label: "Vacant", icon: "purchase" };
    const chosen = !!m && m.id === selected;
    attr(card, "data-selected", chosen);
    attr(card, "data-ui-state", m ? state.icon : state.label.toLowerCase());
    attr(s.icon, "href", "assets/ui/icons.svg#" + state.icon);
    s.art.classList.toggle("ui-dim", !m);
    text(s.label, state.label);
    text(
      s.hint,
      m
        ? ""
        : !locked && miner && !save.shop.minerUnlocked
          ? "Unlock Miners first"
          : button.disabled
            ? "Need Cash"
            : "Available",
    );
    attr(
      button,
      "aria-label",
      title + " · " + button.textContent + (m ? " · " + m.id : ""),
    );
    if (m) attr(button, "aria-pressed", chosen);
    else button.removeAttribute("aria-pressed");
  }
  function status(m, now, idle) {
    const a = activity(m, now, idle);
    return [a.label, a.detail || "No active cycle"];
  }
  function render() {
    if (!slots.length) setup();
    const f = save.factory,
      now = Date.now();
    let miner, polisher;
    for (const s of slots) {
      const m = (s.miner ? f.miners : f.polishers).find(
        (item) => item.slot === s.slot,
      );
      const id = s.miner
        ? selectedDevelopmentMinerId
        : selectedDevelopmentPolisherId;
      slotView(s, m, id, now);
      if (m && m.id === id) {
        if (s.miner) miner = m;
        else polisher = m;
      }
    }
    const unlocked = save.shop.minerUnlocked;
    overview(
      "miner",
      miner
        ? [
            [
              miner.id,
              "Tier " + miner.tier + " / " + DEVELOPMENT_MINER_MAX_TIER,
            ],
            status(miner, now),
            [
              "Local luck",
              miner.oreLuckLevel + " / " + DEVELOPMENT_MINER_MAX_ORE_LUCK,
            ],
          ]
        : [
            [
              "Access",
              unlocked
                ? "Unlocked"
                : !save.shop.miningPower
                  ? "Power I required"
                  : $("unlockMiner").disabled
                    ? "Need $100"
                    : "Ready to unlock",
            ],
            ["Slots open", f.minerSlots.filter(Boolean).length + " / 5"],
            ["Owned", "0 Miners"],
          ],
      "Mining Shop",
    );
    const p = polisher,
      available = save.inventory[p?.selectedOreId] || 0;
    const batch = p?.cycle;
    overview(
      "polisher",
      p
        ? [
            status(p, now),
            [
              p.queue.length +
                (p.queue.length === 1 ? " queued lot" : " queued lots"),
              batch
                ? batch.phase === "resolved"
                  ? "Waiting to commit"
                  : "Batch in progress"
                : queueState(p, available),
            ],
            batch?.phase === "resolved"
              ? [
                  "Pending output",
                  batch.result.outputs[0].amount +
                    " Polished " +
                    batch.result.outputs[0].resourceId,
                ]
              : batch
                ? [
                    "Held input",
                    batch.inputs[0].amount + " " + batch.inputs[0].resourceId,
                  ]
                : ["Available raw", available.toLocaleString()],
          ]
        : [
            ["Workshop", "0 / 3 owned"],
            ["Input", "Raw ore"],
            ["Output", "Polished"],
          ],
      "Raw stock",
    );
    const r = f.refiner;
    const odds =
      r &&
      risk(
        r,
        {
          dustChanceLevel: perkLevel(save, "dustChance"),
          stabilityLevel: perkLevel(save, "stability"),
        },
        RefinerModel,
      );
    const choice = r?.selection;
    const ready =
      !r?.cycle &&
      choice &&
      save.processedInventory[choice.stage].some((l) =>
        InventoryModel.lotsCompatible(l, { ...choice, amount: 1 }),
      );
    overview(
      "refiner",
      r
        ? [
            status(
              r,
              now,
              !choice ? "Select input" : ready ? "Ready" : "No matching stock",
            ),
            odds
              ? [
                  "Dust · pass " + (odds.lot.refineCount + 1),
                  percent.format(odds.dust),
                ]
              : ["Input", r.cycle ? "Resolved" : "Counts 0–14"],
            odds
              ? ["Destruction", percent.format(odds.destruction)]
              : ["Output", r.cycle ? "Pending settlement" : "Refined"],
          ]
        : [
            ["Refiner", $("buyRefiner").disabled ? "Need Cash" : "Available"],
            ["Input", "Processed"],
            ["Max count", "15"],
          ],
      "View stock",
    );
    const furnace = f.furnace;
    if (furnace)
      overview("furnace", [
        [
          "Tier " + furnace.tier + " / 20",
          $("furnaceCapacity").textContent + " capacity",
        ],
        status(furnace, now),
        [
          "Automation",
          developerFurnaceEnabled()
            ? "Paused"
            : !FurnaceModel.isAutoProcessingEligible(furnace.tier)
              ? "Manual only"
              : furnace.autoEnabled
                ? "Enabled"
                : "Off",
        ],
      ]);
    for (const id of [
      "upgradeMiner",
      "upgradeMinerOreLuck",
      "upgradePolisher",
      "upgradeRefiner",
      "upgradeFurnace",
    ]) {
      const button = $(id);
      attr(
        button,
        "data-shortfall",
        button.disabled &&
          button.textContent.includes("$") &&
          (id.startsWith("upgradeMiner") ? !!miner : true),
      );
    }
  }
  function afterSale(feedback) {
    const miner = feedback.minerSale;
    const key = miner
      ? "miners"
      : feedback.polisherSale
        ? "polishers"
        : "refiner";
    const tab = $("ui-factory-" + key);
    if (tab?.getAttribute("aria-selected") !== "true") return;
    const slot = miner
      ? save.factory.miners.find((m) => m.id === selectedDevelopmentMinerId)
          ?.slot
      : save.factory.polishers.find(
          (m) => m.id === selectedDevelopmentPolisherId,
        )?.slot;
    const target =
      key === "refiner"
        ? $("buyRefiner")
        : slot
          ? miner
            ? minerButton(slot)
            : $("polisherAction" + slot)
          : tab;
    (target.disabled || target.hidden ? tab : target).focus();
  }
  return { render, afterSale };
})();
