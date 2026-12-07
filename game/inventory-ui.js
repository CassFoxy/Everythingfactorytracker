/* GAME28: one cached presentation, no inventory ownership or transaction authority. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id),
    modal = $("inventoryModal"),
    content = modal.querySelector(".modal-content");
  const format = StatisticsViewModel.create(
    ORES,
    GameplayStatisticsModel,
  ).format;
  const model = InventoryViewModel.create(
    ORES,
    InventoryModel,
    PickaxeModel,
    format,
  );
  const stages = ["raw", "polished", "refined", "materials", "pickaxes"],
    panels = new Map(),
    cards = new Map();
  let stage = "raw",
    selected = null,
    signature = "",
    returnFocus = null,
    builds = 0;
  const make = (tag, value, cls) => {
    const n = document.createElement(tag);
    if (value !== undefined) n.textContent = value;
    if (cls) n.className = cls;
    return n;
  };
  const set = (node, value) => {
    if (node.textContent !== value) node.textContent = value;
  };
  function icon(id) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
      use = document.createElementNS(svg.namespaceURI, "use");
    svg.setAttribute("viewBox", "0 0 32 32");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("ui-icon");
    use.setAttribute("href", "assets/ui/icons.svg#" + id);
    svg.append(use);
    return svg;
  }
  const note = make(
    "p",
    "Available stock only. Collection and Statistics retain historical acquisitions; queued, reserved and pending work is listed separately.",
    "inventory-note",
  );
  const nav = make("div", undefined, "tefi-switcher ui-inventory-tabs");
  nav.setAttribute("role", "tablist");
  nav.setAttribute("aria-label", "Inventory stages");
  const layout = make("div", undefined, "inventory-layout"),
    list = make("div", undefined, "inventory-list"),
    detail = make("section", undefined, "inventory-detail");
  detail.id = "inventoryDetail";
  detail.tabIndex = 0;
  detail.setAttribute("aria-label", "Selected inventory entry details");
  const heading = make("h3", "Select an entry"),
    facts = make("dl"),
    actions = make("div", undefined, "inventory-actions"),
    message = make("p");
  message.id = "inventoryMessage";
  message.setAttribute("role", "status");
  detail.append(heading, facts, actions, message);
  const work = make("details", undefined, "inventory-work"),
    workTitle = make("summary", "Inside machines — unavailable stock"),
    workBody = make("div");
  work.append(workTitle, workBody);
  work.id = "inventoryWork";
  layout.append(list, detail);
  content.append(note, nav, layout, work);
  for (const s of stages) {
    const b = make("button", s[0].toUpperCase() + s.slice(1));
    b.id = "ui-inventory-" + s;
    b.dataset.stage = s;
    b.setAttribute("role", "tab");
    b.onclick = () => select(s);
    nav.append(b);
    const p = make("section");
    p.id = "inventory-stage-" + s;
    p.dataset.uiInventory = s;
    p.setAttribute("role", "tabpanel");
    p.setAttribute("aria-labelledby", b.id);
    b.setAttribute("aria-controls", p.id);
    list.append(p);
    panels.set(s, p);
  }
  // Retain established runtime IDs, now owned by this renderer.
  $("polishedInventoryList").replaceChildren();
  $("refinedInventoryList").replaceChildren();
  panels.get("polished").append($("polishedInventoryList"));
  panels.get("refined").append($("refinedInventoryList"));
  $("processedInventorySection").hidden = true;
  function select(s) {
    if (!stages.includes(s)) return;
    stage = s;
    content.dataset.uiStage = s;
    for (const [key, p] of panels) p.hidden = key !== s;
    for (const b of nav.children) {
      b.setAttribute("aria-selected", String(b.dataset.stage === s));
      b.tabIndex = b.dataset.stage === s ? 0 : -1;
    }
    selected = null;
    render(true);
  }
  nav.addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const i = stages.indexOf(stage),
      next =
        e.key === "Home"
          ? 0
          : e.key === "End"
            ? 4
            : (i + (e.key === "ArrowRight" ? 1 : -1) + 5) % 5;
    select(stages[next]);
    nav.children[next].focus();
  });
  function selectedEntry() {
    if (!selected) return null;
    return (
      model
        .snapshot(save)
        .sections[selected.stage].filter((e) => e.key === selected.key)[
        selected.occurrence || 0
      ] || null
    );
  }
  function showDetails(entry) {
    const sig = JSON.stringify(entry);
    if (detail.dataset.signature === sig) return;
    detail.dataset.signature = sig;
    const focusedAction = document.activeElement?.dataset.inventoryAction;
    set(heading, entry?.name || "Select an entry");
    facts.replaceChildren();
    actions.replaceChildren();
    set(message, "");
    if (!entry) {
      facts.append(
        make("p", "Choose available stock to inspect its saved details."),
      );
      return;
    }
    for (const [label, value] of model.details(entry))
      facts.append(make("dt", label), make("dd", String(value)));
    const link = (label, target) => {
      const b = make("button", label);
      b.dataset.inventoryAction = target;
      b.onclick = () => navigate(target, entry.stage, entry.key);
      actions.append(b);
      if (focusedAction === target) b.focus({ preventScroll: true });
    };
    if (entry.stage === "pickaxes") {
      link("Craft, equip or repair", "pickaxes");
      return;
    }
    if (!(entry.amount > 0)) return;
    if (["raw", "polished", "refined"].includes(entry.stage))
      link("Open Furnace selection", "furnace");
    if (
      isMinerDevelopment() &&
      entry.stage === "raw" &&
      entry.resourceId !== "stone"
    )
      link("Open Polisher controls", "polishers");
    if (
      isMinerDevelopment() &&
      (entry.stage === "polished" ||
        (entry.stage === "refined" && entry.refineCount < 15))
    )
      link("Open Refiner controls", "refiner");
  }
  function navigate(target, s, key) {
    try {
      if (recoveryState.active || pendingDevelopmentWrite)
        throw Error("Finish save recovery or Retry before processing.");
      if (isMinerDevelopment()) validateDevelopmentSave(save);
      const entry = model.find(save, s, key);
      if (!entry || (entry.amount !== undefined && entry.amount <= 0))
        throw Error(
          "This stock is no longer available. Review the updated Inventory.",
        );
      if (
        target === "refiner" &&
        !(
          entry.stage === "polished" ||
          (entry.stage === "refined" && entry.refineCount < 15)
        )
      )
        throw Error("This cohort is not eligible for another pass.");
      close();
      if (target === "furnace") {
        openFurnace();
        $("furnaceModal").querySelector(".close-button").focus();
      } else if (target === "pickaxes") openDevelopmentPickaxes();
      else {
        TEFIUI.selectFactory(target);
        const control = $(
          target === "polishers" ? "polisherOre" : "refinerSelection",
        );
        if (control && !control.disabled) control.focus();
        else
          $(
            target === "polishers" ? "polisherPanel" : "refinerPanel",
          ).scrollIntoView({ block: "nearest" });
      }
    } catch (error) {
      set(message, error.message);
    }
  }
  function render(force = false) {
    if (!save || recoveryState.active) return;
    if (!force && modal.style.display !== "block") return;
    const next = JSON.stringify([
      save.developmentProfile,
      save.inventory,
      save.stoneValue,
      save.processedInventory,
      save.materials,
      save.manual,
      save.permanentPerks?.pickaxeDurability,
      save.factory,
      save.autoFurnaceBatch,
    ]);
    if (next === signature && !force) return;
    signature = next;
    builds++;
    const data = model.snapshot(save),
      active = new Set(),
      order = new Map(),
      focused = document.activeElement;
    for (const s of stages) {
      const panel = panels.get(s),
        parent =
          s === "polished"
            ? $("polishedInventoryList")
            : s === "refined"
              ? $("refinedInventoryList")
              : panel;
      const occurrences = new Map();
      let tier = null,
        group = parent;
      parent.querySelectorAll(".inventory-empty").forEach((n) => n.remove());
      for (const entry of data.sections[s]) {
        if (s === "raw" && entry.tier !== tier) {
          tier = entry.tier;
          let section = parent.querySelector('[data-tier="' + tier + '"]');
          if (!section) {
            section = make("details");
            section.dataset.tier = tier;
            section.open = tier === 0 || tier === 1;
            section.append(
              make("summary", tier ? "Tier " + tier : "Stone"),
              make("div", undefined, "inventory-grid"),
            );
            parent.append(section);
          }
          group = section.lastElementChild;
        }
        const count = occurrences.get(entry.key) || 0;
        occurrences.set(entry.key, count + 1);
        const key = s + ":" + entry.key + ":" + count;
        active.add(key);
        let c = cards.get(key);
        if (!c) {
          const button = make("button", undefined, "inventory-entry"),
            title = make("strong"),
            amount = make("span");
          button.append(icon(entry.icon), title, amount);
          if (s === "raw")
            amount.id =
              "inv" +
              entry.resourceId[0].toUpperCase() +
              entry.resourceId.slice(1);
          button.onclick = () => {
            selected = { stage: s, key: entry.key, occurrence: count };
            for (const c of cards.values())
              c.button.setAttribute("aria-pressed", "false");
            button.setAttribute("aria-pressed", "true");
            showDetails(selectedEntry());
          };
          group.append(button);
          c = { button, title, amount };
          cards.set(key, c);
        }
        if (!order.has(group)) order.set(group, []);
        order.get(group).push(c.button);
        set(c.title, entry.name);
        const line =
          s === "pickaxes"
            ? (entry.equipped ? "Equipped · " : "") +
              (entry.durability === null
                ? "Indestructible"
                : entry.durability === 0
                  ? "Broken"
                  : format(entry.durability).exact +
                    " / " +
                    format(entry.maximum).exact)
            : (s === "polished"
                ? "Polished ×"
                : s === "refined"
                  ? "Refined " + entry.refineCount + " ×"
                  : "×") +
              format(entry.amount).exact +
              (entry.unit !== undefined
                ? " · unit $" + format(entry.unit).exact
                : "");
        set(c.amount, line);
        c.button.setAttribute("aria-label", entry.name + " · " + line);
        c.button.setAttribute(
          "aria-pressed",
          String(
            selected?.stage === s &&
              selected.key === entry.key &&
              selected.occurrence === count,
          ),
        );
      }
      if (!data.sections[s].length)
        parent.append(
          make(
            "p",
            data.supported
              ? "No available " + s + " stock."
              : "This section is unavailable in legacy mode.",
            "inventory-empty",
          ),
        );
    }
    for (const [key, c] of cards)
      if (!active.has(key)) {
        if (c.button.contains(document.activeElement))
          nav.querySelector('[aria-selected="true"]').focus();
        c.button.remove();
        cards.delete(key);
      }
    for (const [parent, nodes] of order)
      nodes.forEach((node, i) => {
        if (parent.children[i] !== node)
          parent.insertBefore(node, parent.children[i] || null);
      });
    if (
      focused?.isConnected &&
      modal.contains(focused) &&
      document.activeElement !== focused
    )
      focused.focus({ preventScroll: true });
    const workSig = JSON.stringify(data.work);
    if (work.dataset.signature !== workSig) {
      work.dataset.signature = workSig;
      workBody.replaceChildren();
      for (const item of data.work) {
        const l = item.lot;
        workBody.append(
          make(
            "p",
            item.owner +
              " · " +
              item.status +
              " · " +
              (l
                ? l.name +
                  " · " +
                  l.stage +
                  (l.stage === "refined" ? " " + l.refineCount : "") +
                  " ×" +
                  format(l.amount).exact
                : format(item.amount).exact),
          ),
        );
      }
      if (!data.work.length)
        workBody.append(
          make(
            "p",
            data.supported
              ? "No queued, reserved or pending resources."
              : "Only available stock is shown in legacy mode.",
          ),
        );
    }
    showDetails(selectedEntry());
  }
  function open() {
    if (!save || recoveryState.active) return;
    returnFocus = document.activeElement;
    modal.style.display = "block";
    render();
    modal.querySelector(".close-button").focus();
  }
  function close() {
    modal.style.display = "none";
    if (returnFocus?.isConnected && !returnFocus.closest("[inert]"))
      returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  }
  modal.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
    if (e.key === "Tab") {
      const controls = [
          ...modal.querySelectorAll(
            'button:not(:disabled),summary,[tabindex="0"]',
          ),
        ].filter((n) => n.getClientRects().length),
        first = controls[0],
        last = controls.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
  globalThis.InventoryView = Object.freeze({
    open,
    close,
    render,
    select,
    navigate,
    snapshot: () => ({ builds, cards: cards.size, stage }),
  });
  select("raw");
})();
