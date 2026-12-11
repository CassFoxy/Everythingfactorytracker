/* GAME30: stable, cosmetic Shop views. Existing handlers remain the only purchase path. */
(() => {
  const $ = (id) => document.getElementById(id),
    model = ShopViewModel.create(ManualShopModel, PickaxeModel);
  const format = StatisticsViewModel.create(
    ORES,
    GameplayStatisticsModel,
  ).format;
  const cash = (n) => "$" + format(n).exact;
  const text = (n, v) => {
    if (n.textContent !== String(v)) n.textContent = v;
  };
  const make = (tag, cls, id) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (id) n.id = id;
    return n;
  };
  const descriptions = {
    miningPower:
      "Increase resources per manual click. Adds to your equipped Pickaxe's raw Power.",
    miningLuck:
      "Improve manual ore selection with your Pickaxe. Locked ore tiers stay locked.",
    miningDuplication:
      "Each eligible resource can gain one extra copy. Materials never duplicate.",
  };
  const cards = new Map(),
    legacy = new Map();
  let signature = "",
    renders = 0,
    ready = false;
  const flags = () => ({
    pending: !!pendingDevelopmentWrite,
    recovery: recoveryState.active,
  });
  const basis = (id) =>
    JSON.stringify([isMinerDevelopment(), save.cash, save.shop?.[id], flags()]);
  function feedback(message) {
    text($("shopFeedback"), message);
  }
  function setup() {
    const header = document.querySelector(".shop-panel .section-heading");
    const summary = make("p", "shop-mode-summary", "shopModeSummary");
    header.append(summary);
    for (const id of Object.keys(ManualShopModel.definitions)) {
      const card = $(id + "Card"),
        status = $(id + "Status"),
        h = card.querySelector("h3");
      card.classList.add("shop-upgrade");
      card.tabIndex = -1;
      const desc = make("p", "shop-description");
      desc.textContent = descriptions[id];
      h.after(desc);
      const progress = make("progress", "shop-level-progress");
      progress.setAttribute(
        "aria-label",
        ManualShopModel.definitions[id].name + " level",
      );
      const effects = make("p", "shop-effects", id + "Effects"),
        availability = make("p", "shop-availability", id + "Availability");
      status.after(progress, effects, availability);
      const list = make("div", "shop-quote-list"),
        options = [];
      for (const [mode, suffix] of [
        [1, ""],
        [10, "10"],
        ["max", "Max"],
      ]) {
        const button = $("buy" + id[0].toUpperCase() + id.slice(1) + suffix),
          row = make("div", "shop-quote-row"),
          quote = make("span", "shop-quote", id + "Quote" + suffix);
        button.setAttribute("aria-describedby", quote.id);
        button.setAttribute(
          "aria-label",
          button.textContent + " · " + ManualShopModel.definitions[id].name,
        );
        const old = button.parentElement;
        row.append(button, quote);
        list.append(row);
        if (!old.children.length) old.remove();
        button.addEventListener(
          "click",
          (e) => {
            const shown = cards.get(id);
            let message = "";
            if (e.detail > 1)
              message =
                "Purchase already handled. Review the updated levels before buying again.";
            else if (shown.basis !== basis(id))
              message =
                "Shop quote changed. Please review the updated purchase.";
            else if (flags().pending) message = "Retry the pending save first.";
            else if (flags().recovery) message = "Resolve Save Recovery first.";
            if (message) {
              e.preventDefault();
              e.stopImmediatePropagation();
              feedback(message);
              render();
            }
          },
          true,
        );
        button.addEventListener(
          "keydown",
          (e) => {
            if (e.repeat && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              e.stopImmediatePropagation();
            }
          },
          true,
        );
        options.push({ button, quote, mode });
      }
      card.append(list);
      cards.set(id, {
        card,
        status,
        progress,
        effects,
        availability,
        options,
        basis: null,
      });
    }
    for (const [id, owned, getCost] of [
      ["dropper", "droppers", getDropperCost],
      ["adder", "adders", getAdderCost],
      ["multiplier", "multipliers", getMultiplierCost],
    ]) {
      const card = $(id + "Card"),
        button = $("buy" + id[0].toUpperCase() + id.slice(1)),
        info = make("p", "shop-legacy-summary", id + "ShopSummary");
      card.classList.add("shop-legacy");
      card.append(info);
      button.setAttribute("aria-describedby", info.id);
      // The original legacy command remains synchronous and uses its original autosave.
      // Feedback reports the actual purchase, never claims a durable private commit.
      button.addEventListener(
        "click",
        () => {
          if (isMinerDevelopment()) return;
          const before = { owned: save[owned], cash: save.cash };
          queueMicrotask(() => {
            if (save[owned] === before.owned + 1)
              feedback(
                id[0].toUpperCase() +
                  id.slice(1) +
                  " purchased · Owned " +
                  save[owned] +
                  " · " +
                  cash(before.cash - save.cash) +
                  " spent. Legacy autosave applies.",
              );
          });
        },
        true,
      );
      legacy.set(id, { card, button, info, owned, getCost });
    }
    ready = true;
    render();
  }
  function render() {
    if (!ready || typeof save === "undefined" || !save) return;
    const dev = isMinerDevelopment(),
      f = flags();
    const key = JSON.stringify([
      dev,
      save.cash,
      save.shop,
      save.droppers,
      save.adders,
      save.multipliers,
      save.factoryLevel,
      f,
    ]);
    if (signature === key) return;
    signature = key;
    renders++;
    text(
      $("shopModeSummary"),
      dev
        ? "Cash upgrades · " +
            cash(save.cash) +
            " available · Reset on Rebirth."
        : "Legacy Shop · " +
            cash(save.cash) +
            " available · Adder at Level 2; Multiplier at Level 5.",
    );
    for (const c of cards.values()) c.card.hidden = !dev;
    if (dev)
      for (const r of model.rows(save, f)) {
        const c = cards.get(r.id);
        c.basis = basis(r.id);
        text(
          c.status,
          r.name +
            " " +
            r.level +
            " / " +
            r.max +
            (r.level === r.max ? " · Max Level" : ""),
        );
        c.progress.max = r.max;
        c.progress.value = r.level;
        text(
          c.effects,
          "Current: " +
            r.current +
            (r.next
              ? " → Next: " + r.next + " · " + cash(r.nextPrice)
              : " · Maximum reached"),
        );
        const first = r.options[0];
        c.card.dataset.shopState = first.reason ? "unavailable" : "available";
        text(
          c.availability,
          first.reason || "Available · Choose a purchase below",
        );
        r.options.forEach((o, i) => {
          const { button, quote } = c.options[i];
          const detail = o.levels
            ? o.levels +
              (o.levels === 1 ? " level · " : " levels · ") +
              r.level +
              " → " +
              o.target +
              " · " +
              cash(o.cost) +
              " total · " +
              cash(o.remaining) +
              " left"
            : r.level + " → " + r.level + " · No levels purchased";
          text(
            quote,
            o.reason ? o.reason + (o.levels ? " · " + detail : "") : detail,
          );
          button.disabled = !!o.reason;
          button.title = o.reason || detail;
        });
        if (
          c.options.some(
            (o) => document.activeElement === o.button && o.button.disabled,
          )
        )
          c.card.focus({ preventScroll: true });
      }
    for (const [id, c] of legacy) {
      c.card.hidden = dev;
      c.button.disabled =
        dev || f.pending || f.recovery || save.cash < c.getCost();
      if (dev) continue;
      const cost = c.getCost(),
        reason = f.recovery
          ? "Save Recovery active"
          : f.pending
            ? "Save pending Retry"
            : !Number.isFinite(cost)
              ? "Price unavailable"
              : save.cash < cost
                ? "Insufficient Cash"
                : "Available";
      if (!Number.isFinite(cost)) c.button.disabled = true;
      text(
        c.info,
        "Owned " +
          save[c.owned] +
          " · Next " +
          (Number.isFinite(cost) ? cash(cost) : "unavailable") +
          " · " +
          reason,
      );
    }
  }
  globalThis.ShopView = Object.freeze({
    render,
    snapshot: () => ({ renders, cards: cards.size }),
  });
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", setup, { once: true });
  else setup();
})();
