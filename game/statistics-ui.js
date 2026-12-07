/* GAME27: cached, read-only views; the existing publish path drives refreshes. */
(() => {
  "use strict";
  const model = StatisticsViewModel.create(ORES, GameplayStatisticsModel);
  const $ = (id) => document.getElementById(id),
    modal = $("statsModal");
  const groups = new Map(),
    cards = new Map();
  let signature = "",
    returnFocus = null,
    builds = 0;
  const make = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const text = (node, value) => {
    if (node.textContent !== value) node.textContent = value;
  };
  function card(parent, fact) {
    let view = cards.get(fact.id);
    if (!view) {
      const node = make("article", undefined, "statistics-card"),
        title = make("h4"),
        value = make("abbr"),
        note = make("small");
      node.id = "statistics-card-" + fact.id;
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
        use = document.createElementNS(svg.namespaceURI, "use");
      svg.setAttribute("viewBox", "0 0 32 32");
      svg.setAttribute("aria-hidden", "true");
      use.setAttribute("href", "assets/ui/icons.svg#" + fact.icon);
      svg.append(use);
      svg.classList.add("ui-icon");
      const caption = make("span");
      title.append(svg, caption);
      node.append(title, value, note);
      parent.append(node);
      view = { node, title: caption, value, note };
      cards.set(fact.id, view);
    }
    text(view.title, fact.title);
    text(view.value, fact.short);
    view.value.title = fact.exact;
    view.value.setAttribute("aria-label", fact.title + ": " + fact.exact);
    text(view.note, fact.note);
  }
  function group(parent, fact) {
    let view = groups.get(fact.id);
    if (!view) {
      const node = make("details", undefined, "statistics-group"),
        summary = make("summary", fact.title),
        note = make("p", undefined, "statistics-note"),
        table = make("div", undefined, "statistics-table"),
        children = make("div");
      node.id = "statistics-group-" + fact.id;
      summary.id = node.id + "-title";
      node.append(summary, note, table, children);
      parent.append(node);
      view = { node, summary, note, table, children, signature: "" };
      groups.set(fact.id, view);
    }
    text(view.note, fact.note);
    view.note.hidden = !fact.note;
    const sig = JSON.stringify([fact.headers, fact.rows]);
    if (sig !== view.signature) {
      view.signature = sig;
      if (!fact.headers.length) {
        view.table.replaceChildren();
      } else if (!fact.rows.length) {
        view.table.replaceChildren(
          make(
            "p",
            "No observations recorded in this view yet.",
            "statistics-empty",
          ),
        );
      } else {
        const table = make("table"),
          head = make("thead"),
          row = make("tr"),
          body = make("tbody");
        table.setAttribute("aria-labelledby", view.summary.id);
        for (const label of fact.headers) {
          const th = make("th", label);
          th.scope = "col";
          row.append(th);
        }
        head.append(row);
        for (const values of fact.rows) {
          const tr = make("tr");
          values.forEach((v, i) => {
            const cell = make(i ? "td" : "th");
            if (!i) cell.scope = "row";
            cell.textContent =
              typeof v === "number" || /^(0|[1-9]\d*)(\.\d+)?$/.test(v)
                ? model.format(v).exact
                : v;
            tr.append(cell);
          });
          body.append(tr);
        }
        table.append(head, body);
        view.table.replaceChildren(table);
      }
    }
    view.table.tabIndex = fact.rows.length ? 0 : -1;
    view.table.setAttribute("role", "region");
    view.table.setAttribute(
      "aria-label",
      fact.title + " details; exact recorded values",
    );
    const active = new Set(fact.children.map((c) => c.id));
    for (const node of [...view.children.children])
      if (!active.has(node.id.replace("statistics-group-", ""))) node.remove();
    for (const child of fact.children) {
      const cached = groups.get(child.id);
      if (cached && !cached.node.isConnected) view.children.append(cached.node);
      group(view.children, child);
    }
    if (!fact.headers.length && !fact.children.length)
      view.table.replaceChildren(
        make(
          "p",
          "No observations recorded in this view yet.",
          "statistics-empty",
        ),
      );
    if (
      fact.id === "refiner" &&
      !fact.children.length &&
      !view.children.children.length
    )
      view.children.append(
        make("p", "No observed Refiner attempts.", "statistics-empty"),
      );
  }
  function render(state, scope) {
    const privateMode = state.developmentProfile === "miner-1";
    $("gameplayStatistics").hidden = !privateMode;
    if (!privateMode) {
      $("statisticsEstablished").open = true;
      return;
    }
    if (!["lifetime", "thisRebirth"].includes(scope)) return;
    const s = state.statistics;
    const next = JSON.stringify([
      scope,
      s[scope],
      s.coverage,
      s.bests,
      s.rebirthHistory,
      state.cash,
      state.factoryXP,
      state.factoryLevel,
      state.rebirthCount,
      state.stardust,
      state.gemDust,
      state.oreCollection,
    ]);
    if (next === signature) return;
    signature = next;
    builds++;
    const data = model.snapshot(state, scope);
    text($("statisticsCoverage"), data.coverage);
    text($("statisticsScopeTitle"), data.scopeName + " — recorded activity");
    for (const [id, value] of [
      ["statisticsLifetime", "lifetime"],
      ["statisticsRebirth", "thisRebirth"],
    ]) {
      $(id).setAttribute("aria-pressed", String(scope === value));
    }
    for (const c of data.balances) card($("statisticsBalances"), c);
    for (const c of data.overview) card($("statisticsOverview"), c);
    for (const g of data.groups) group($("statisticsGroups"), g);
  }
  function open() {
    returnFocus = document.activeElement;
    renderDevelopmentStatistics();
    modal.style.display = "block";
    modal.querySelector(".close-button").focus();
  }
  function close() {
    modal.style.display = "none";
    if (returnFocus?.isConnected && !returnFocus.closest("[inert]"))
      returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  }
  modal.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.key !== "Tab") return;
    const controls = [
      ...modal.querySelectorAll('button:not(:disabled),summary,[tabindex="0"]'),
    ].filter((n) => n.getClientRects().length);
    const first = controls[0],
      last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  globalThis.StatisticsView = Object.freeze({
    render,
    open,
    close,
    snapshot: () => ({ builds, groups: groups.size, cards: cards.size }),
  });
})();
