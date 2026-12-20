"use strict";
// Pure logic: default actions, validation, quote formatting, draft joining, key mapping, theme detection (specs 001, 005).
(() => {
  const QB = (globalThis.QuoteBar ??= {});

  QB.STORAGE_KEY = "quickReplies";
  QB.STORAGE_VERSION = 1;
  QB.GROUPS = Object.freeze(["reply", "explain", "decision", "custom"]);
  QB.GROUP_LABELS = Object.freeze({
    reply: "Reply",
    explain: "Explain",
    decision: "Decision",
    custom: "Custom",
  });

  // 001-R4, 001-R5, 005-R1: six built-in defaults in their three original groups.
  const DEFAULT_ACTIONS = Object.freeze([
    Object.freeze({ id: "reply", label: "Reply", key: "r", glyph: "↩", text: "", group: "reply", hidden: false }),
    Object.freeze({
      id: "explain",
      label: "Explain",
      key: "e",
      glyph: "?",
      text: "Explain this in simpler terms.",
      group: "explain",
      hidden: false,
    }),
    Object.freeze({ id: "eli5", label: "ELI5", key: "5", glyph: "5", text: "ELI5", group: "explain", hidden: false }),
    Object.freeze({
      id: "accept",
      label: "Accept",
      key: "a",
      glyph: "✓",
      text: "I accept this.",
      group: "decision",
      hidden: false,
    }),
    Object.freeze({
      id: "reject",
      label: "Reject",
      key: "x",
      glyph: "✕",
      text: "I reject this.",
      group: "decision",
      hidden: false,
    }),
    Object.freeze({
      id: "disagree",
      label: "Disagree",
      key: "d",
      glyph: "≠",
      text: "I disagree with this because ",
      group: "decision",
      hidden: false,
    }),
  ]);

  QB.DEFAULT_ACTIONS = DEFAULT_ACTIONS;
  QB.defaultActions = () => DEFAULT_ACTIONS.map((a) => ({ ...a }));

  // Kept for backwards compatibility with pure callers referencing defaults directly.
  QB.PRESETS = Object.fromEntries(
    DEFAULT_ACTIONS.map(({ id, label, key, glyph, text }) => [id, { label, key, glyph, text }]),
  );
  QB.MENU_GROUPS = [["reply"], ["explain", "eli5"], ["accept", "reject", "disagree"]];

  // Stably orders actions by group (reply -> explain -> decision -> custom), preserving within-group order.
  QB.orderByGroup = (actions) => {
    const buckets = new Map(QB.GROUPS.map((g) => [g, []]));
    for (const a of actions) {
      const bucket = buckets.get(a.group);
      if (bucket) bucket.push(a);
    }
    const out = [];
    for (const g of QB.GROUPS) out.push(...buckets.get(g));
    return out;
  };

  // 005-R3: non-hidden actions grouped in display order, omitting empty groups.
  QB.visibleGroups = (actions = DEFAULT_ACTIONS) => {
    const buckets = new Map(QB.GROUPS.map((g) => [g, []]));
    for (const a of actions) {
      if (!a || a.hidden === true) continue;
      const bucket = buckets.get(a.group);
      if (bucket) bucket.push(a);
    }
    const groups = [];
    for (const g of QB.GROUPS) {
      const items = buckets.get(g);
      if (items.length > 0) groups.push(items);
    }
    return groups;
  };

  // 005-R8: validates and normalises a candidate action list without trimming reply text.
  QB.validateActions = (actions) => {
    if (!Array.isArray(actions)) {
      return {
        ok: false,
        errors: [{ index: -1, id: null, field: "actions", message: "Quick replies must be an array." }],
        actions: null,
      };
    }

    const errors = [];
    const seenIds = new Set();
    const seenKeys = new Map(); // lowerKey -> { index, label }
    const normalised = [];

    for (let i = 0; i < actions.length; i++) {
      const raw = actions[i];
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        errors.push({ index: i, id: null, field: "action", message: `Action #${i + 1} must be an object.` });
        continue;
      }

      const id = typeof raw.id === "string" ? raw.id.trim() : "";
      if (!id) {
        errors.push({ index: i, id: null, field: "id", message: `Action #${i + 1} is missing a valid ID.` });
      } else if (seenIds.has(id)) {
        errors.push({ index: i, id, field: "id", message: `Duplicate action ID "${id}".` });
      } else {
        seenIds.add(id);
      }

      const label = typeof raw.label === "string" ? raw.label.trim() : "";
      if (!label) {
        errors.push({ index: i, id: id || null, field: "label", message: "Label cannot be blank." });
      }

      const glyph = raw.glyph === undefined || raw.glyph === null ? "" : typeof raw.glyph === "string" ? raw.glyph.trim() : null;
      if (glyph === null) {
        errors.push({ index: i, id: id || null, field: "glyph", message: "Symbol must be a string." });
      }

      let key = "";
      if (raw.key !== undefined && raw.key !== null && raw.key !== "") {
        if (typeof raw.key !== "string") {
          errors.push({ index: i, id: id || null, field: "key", message: "Shortcut key must be a single character." });
        } else {
          const chars = [...raw.key];
          if (chars.length !== 1 || /\s/.test(raw.key)) {
            errors.push({
              index: i,
              id: id || null,
              field: "key",
              message: "Shortcut key must be a single non-space character (or empty).",
            });
          } else {
            key = raw.key.toLowerCase();
            if (seenKeys.has(key)) {
              const prev = seenKeys.get(key);
              errors.push({
                index: i,
                id: id || null,
                field: "key",
                message: `Shortcut key "${key.toUpperCase()}" is already used by "${prev.label}".`,
              });
            } else {
              seenKeys.set(key, { index: i, label: label || `#${i + 1}` });
            }
          }
        }
      }

      const group = typeof raw.group === "string" ? raw.group : "";
      if (!QB.GROUPS.includes(group)) {
        errors.push({
          index: i,
          id: id || null,
          field: "group",
          message: `Unknown group "${String(raw.group ?? "")}".`,
        });
      }

      if (typeof raw.text !== "string") {
        errors.push({ index: i, id: id || null, field: "text", message: "Reply text must be a string." });
      }

      if (raw.hidden !== undefined && typeof raw.hidden !== "boolean") {
        errors.push({ index: i, id: id || null, field: "hidden", message: "Hidden flag must be a boolean." });
      }

      normalised.push({
        id,
        label,
        glyph: glyph ?? "",
        key,
        text: typeof raw.text === "string" ? raw.text : "",
        group,
        hidden: Boolean(raw.hidden),
      });
    }

    if (errors.length > 0) return { ok: false, errors, actions: null };
    return { ok: true, errors: [], actions: QB.orderByGroup(normalised) };
  };

  // 005-R1: parses stored payload, falling back to a fresh copy of defaults when missing or corrupt.
  QB.parseStoredConfig = (stored) => {
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) {
      return { actions: QB.defaultActions(), fromFallback: true };
    }
    if (stored.version !== QB.STORAGE_VERSION || !Array.isArray(stored.actions)) {
      return { actions: QB.defaultActions(), fromFallback: true };
    }
    const res = QB.validateActions(stored.actions);
    if (!res.ok) return { actions: QB.defaultActions(), fromFallback: true };
    return { actions: res.actions, fromFallback: false };
  };

  // 001-R5: Markdown quote of the selected text.
  QB.formatQuote = (text) => {
    const lines = String(text)
      .replace(/\r\n?/g, "\n")
      .replace(/ /g, " ")
      .split("\n")
      .map((l) => l.replace(/\s+$/, ""));
    while (lines.length && lines[0] === "") lines.shift();
    while (lines.length && lines[lines.length - 1] === "") lines.pop();
    const out = [];
    for (const l of lines) {
      if (l === "" && out[out.length - 1] === "") continue; // collapse blank runs
      out.push(l);
    }
    return out.map((l) => (l === "" ? ">" : "> " + l)).join("\n");
  };

  // 005-R2: uses the chosen action's exact text verbatim (preserving trailing spaces and newlines).
  QB.buildBlock = (actionOrId, selectedText, actions = DEFAULT_ACTIONS) => {
    const action =
      actionOrId && typeof actionOrId === "object"
        ? actionOrId
        : actions.find((a) => a.id === actionOrId);
    if (!action) throw new Error(`Unknown quote action: ${String(actionOrId)}`);
    return QB.formatQuote(selectedText) + "\n\n" + action.text;
  };

  // 001-R7: what to add at the end of the existing draft (never removes the draft).
  QB.insertionText = (existing, block) => {
    if (!String(existing).trim()) return { replaceAll: true, text: block };
    const tail = /\s*$/.exec(existing)[0];
    const newlines = (tail.match(/\n/g) || []).length;
    return { replaceAll: false, text: "\n".repeat(Math.max(0, 2 - newlines)) + block };
  };

  // 005-R5: matches visible actions with a single-character shortcut key, case-insensitively.
  QB.keyToCommand = (e, actions = DEFAULT_ACTIONS) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return null;
    if (e.key === "Escape") return "close";
    if (typeof e.key !== "string" || [...e.key].length !== 1) return null;
    const k = e.key.toLowerCase();
    for (const a of actions) {
      if (!a || a.hidden === true || !a.key) continue;
      if (a.key.toLowerCase() === k) return a.id;
    }
    return null;
  };

  // 001-R15: relative luminance of a computed CSS colour; transparent counts as light.
  QB.isDarkColor = (css) => {
    const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)/.exec(String(css));
    if (!m) return false;
    if (m[4] !== undefined && parseFloat(m[4]) === 0) return false;
    const lin = (v) => {
      const c = Number(v) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * lin(m[1]) + 0.7152 * lin(m[2]) + 0.0722 * lin(m[3]) < 0.4;
  };
})();
