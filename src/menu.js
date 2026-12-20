"use strict";
// The quote menu (001-R4, R12, R14, R15): a vertical list in its own shadow root so the page's CSS
// can't restyle it. Visual treatment follows the agreed mockup's "Menu list" style.
(() => {
  const QB = (globalThis.QuoteBar ??= {});

  const CSS = `
    :host { all: initial; }
    [hidden] { display: none !important; }
    .qb {
      --bg: rgb(255, 255, 255); --fg: #1a1a19; --muted: #6b6a66; --hover: #f0efea; --line: rgba(0,0,0,.10);
      --good: #1c7a4b; --bad: #b3362e; --ring: #2c5bd0;
      position: relative; box-sizing: border-box; display: flex; flex-direction: column;
      min-width: 210px; padding: 4px; border-radius: 10px;
      background: var(--bg); color: var(--fg); border: 1px solid var(--line);
      font: 13.5px/1.3 system-ui, -apple-system, "Segoe UI", sans-serif;
      box-shadow: 0 8px 24px rgba(0,0,0,.22), 0 1px 3px rgba(0,0,0,.18);
      animation: qin 120ms ease-out;
    }
    /* 002-R5: match the page: a dark page gets a dark menu, a step lighter than claude.ai's background. */
    .qb.dark { --bg: rgb(48, 48, 46); --fg: #f2f1ec; --muted: #a3a29c; --hover: #3d3d3a; --line: rgba(255,255,255,.10);
      --good: #6fd49f; --bad: #ff8f86; --ring: #7d9dff; }
    @keyframes qin { from { opacity: 0; transform: translateY(var(--qfrom, 4px)); } to { opacity: 1; transform: none; } }
    .rows { display: flex; flex-direction: column; }
    button {
      all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 8px;
      padding: 7px 10px; border-radius: 7px; cursor: pointer; white-space: nowrap; color: inherit;
    }
    button:hover, button.active { background: var(--hover); }
    button:focus-visible { outline: 2px solid var(--ring); outline-offset: 0; }
    .g { font-family: ui-monospace, "SF Mono", Menlo, monospace; width: 1.1em; text-align: center; flex-shrink: 0; }
    .l { overflow: hidden; text-overflow: ellipsis; }
    [data-id="accept"] .g { color: var(--good); }
    [data-id="reject"] .g, [data-id="disagree"] .g { color: var(--bad); }
    .k { margin-left: auto; padding-left: 14px; font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 11.5px; color: var(--muted); flex-shrink: 0; }
    [data-divider] { height: 1px; margin: 3px 6px; background: var(--muted); opacity: .35; }
    .note { padding: 8px 10px; max-width: 260px; white-space: normal; }
    .qb::after {
      content: ""; position: absolute; left: var(--caret-x, 50%); width: 10px; height: 10px;
      background: var(--bg); transform: translateX(-50%) rotate(45deg); pointer-events: none;
    }
    .qb.side-above::after { bottom: -4px; }
    .qb.side-below::after { top: -4px; }
    .qb.side-pinned::after { display: none; }
    @media (prefers-reduced-motion: reduce) { .qb { animation: none; } }
  `;

  QB.createMenu = ({ onAction, actions = QB.DEFAULT_ACTIONS }) => {
    const host = document.createElement("div");
    host.setAttribute("data-quote-bar", "");
    host.style.cssText = "all: initial; position: fixed; z-index: 2147483647; left: 0; top: 0; display: none;";
    const root = host.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = CSS;
    const el = document.createElement("div");
    el.className = "qb side-above";
    el.setAttribute("role", "toolbar");
    el.setAttribute("aria-label", "Quote actions");
    el.setAttribute("aria-orientation", "vertical");
    const rows = document.createElement("div");
    rows.className = "rows";
    const note = document.createElement("div");
    note.className = "note";
    note.setAttribute("role", "status");
    note.hidden = true;

    let visibleCount = 0;

    // 005-R3: renders only non-hidden actions grouped in order, omitting empty groups and empty key/glyph badges.
    function renderRows(list) {
      rows.replaceChildren();
      visibleCount = 0;
      const groups = QB.visibleGroups(list);
      groups.forEach((group, gi) => {
        if (gi > 0) {
          const d = document.createElement("div");
          d.setAttribute("data-divider", "");
          d.setAttribute("aria-hidden", "true");
          rows.appendChild(d);
        }
        for (const p of group) {
          visibleCount++;
          const b = document.createElement("button");
          b.type = "button";
          b.dataset.id = p.id;
          const upperKey = p.key ? p.key.toUpperCase() : "";
          b.setAttribute("aria-label", upperKey ? `${p.label} (${upperKey})` : p.label);
          if (p.glyph) {
            const g = document.createElement("span");
            g.className = "g";
            g.textContent = p.glyph;
            g.setAttribute("aria-hidden", "true");
            b.appendChild(g);
          }
          const l = document.createElement("span");
          l.className = "l";
          l.textContent = p.label;
          b.appendChild(l);
          if (upperKey) {
            const k = document.createElement("span");
            k.className = "k";
            k.textContent = upperKey;
            k.setAttribute("aria-hidden", "true");
            b.appendChild(k);
          }
          b.addEventListener("click", () => onAction(p.id));
          rows.appendChild(b);
        }
      });
    }

    renderRows(actions);

    el.append(rows, note);
    root.append(style, el);
    // 001-R12: keep the page selection alive when the menu is pressed.
    el.addEventListener("mousedown", (e) => e.preventDefault());
    document.documentElement.appendChild(host);

    let noteTimer = null;
    let noting = false;
    const menu = {
      host,
      root,
      el,
      isOpen: () => host.style.display !== "none",
      isNoting: () => noting && host.style.display !== "none",
      hasVisibleActions: () => visibleCount > 0,
      setActions(nextActions) {
        renderRows(nextActions);
      },
      measure(maxWidth) {
        host.style.visibility = "hidden";
        host.style.display = "block";
        el.style.maxWidth = `${maxWidth}px`;
        const r = el.getBoundingClientRect();
        return { width: r.width, height: r.height };
      },
      show({ left, top, side, caretX, maxWidth, dark }) {
        clearTimeout(noteTimer);
        noting = false;
        const wasOpen = menu.isOpen() && host.style.visibility !== "hidden";
        rows.hidden = false;
        note.hidden = true;
        el.className = `qb side-${side}${dark ? " dark" : ""}`;
        el.style.maxWidth = `${maxWidth}px`;
        el.style.setProperty("--caret-x", `${caretX}px`);
        el.style.setProperty("--qfrom", side === "below" ? "-4px" : "4px");
        if (wasOpen) el.style.animation = "none"; // only animate when it first appears
        else el.style.animation = "";
        host.style.left = `${left}px`;
        host.style.top = `${top}px`;
        host.style.visibility = "visible";
        host.style.display = "block";
      },
      hide() {
        clearTimeout(noteTimer);
        noting = false;
        host.style.display = "none";
      },
      flash(id) {
        const b = [...rows.querySelectorAll("button")].find((btn) => btn.dataset.id === id);
        if (!b) return;
        b.classList.add("active");
        setTimeout(() => b.classList.remove("active"), 120);
      },
      note(text, ms = 3000) {
        noting = true;
        rows.hidden = true;
        note.hidden = false;
        note.textContent = text;
        el.classList.remove("side-above", "side-below");
        el.classList.add("side-pinned");
        host.style.visibility = "visible";
        host.style.display = "block";
        clearTimeout(noteTimer);
        noteTimer = setTimeout(() => menu.hide(), ms);
      },
    };
    return menu;
  };
})();
