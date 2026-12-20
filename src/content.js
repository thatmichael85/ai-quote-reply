"use strict";
// Wiring: watches selections on claude.ai/code session pages and chat pages, places the menu and runs actions.
(() => {
  const QB = (globalThis.QuoteBar ??= {});
  const NOTE = "Couldn't find the message box. Quote copied to clipboard.";

  let teardown = null;

  QB.start = (win = window) => {
    if (teardown) teardown();
    const doc = win.document;
    const listeners = [];
    const on = (target, type, fn, opts) => {
      if (!target) return;
      target.addEventListener(type, fn, opts);
      listeners.push(() => target.removeEventListener(type, fn, opts));
    };

    let selectedText = "";
    let selectedConv = null;
    let actions = QB.defaultActions();
    let stopped = false;
    let changedBeforeLoad = false;
    const menu = QB.createMenu({ onAction: (id) => run(id), actions });

    function applyActions(nextActions) {
      actions = nextActions;
      menu.setActions(actions);
      if (!menu.hasVisibleActions()) {
        if (!menu.isNoting()) menu.hide();
        return;
      }
      if (menu.isOpen() && !menu.isNoting()) place();
    }

    if (typeof QB.subscribeQuickReplies === "function") {
      const unsub = QB.subscribeQuickReplies((next) => {
        changedBeforeLoad = true;
        if (!stopped) applyActions(next);
      });
      listeners.push(unsub);
    }
    if (typeof QB.loadQuickReplies === "function") {
      QB.loadQuickReplies().then((loaded) => {
        if (!stopped && !changedBeforeLoad) applyActions(loaded);
      });
    }

    const isEditable = (el) =>
      !!el &&
      (el.isContentEditable ||
        !!el.closest?.('[contenteditable]:not([contenteditable="false"])') ||
        el instanceof win.HTMLTextAreaElement ||
        el instanceof win.HTMLInputElement);

    // 001-R1, R2, R3: the current selection, if the menu should be offered for it.
    function qualifyingSelection() {
      if (!QB.isSessionUrl(win.location.href)) return null;
      const sel = doc.getSelection();
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
      const text = sel.toString();
      if (!text.trim()) return null;
      const range = sel.getRangeAt(0);
      const { startContainer: a, endContainer: b } = range;
      if (!a.isConnected || !b.isConnected) return null;
      const conv = QB.conversationFor(a); // main conversation or side chat (001-R18)
      if (!conv) return null;
      // A triple-click on the last paragraph ends at offset 0 of the block after the message list;
      // anything else that leaves this list (another pane, the sidebar) doesn't count.
      if (!conv.contains(b) && (range.endOffset !== 0 || QB.conversationFor(b))) return null;
      if (QB.isInComposer(a) || QB.isInComposer(b)) return null;
      return { range, text, conv };
    }

    // 001-R10: the boxes of the selected text itself. A range's own getClientRects also returns the
    // border boxes of every element it wholly contains, so a triple-click (which runs on to the start
    // of the next block) would anchor the menu on full-width blocks and on rows the page marks
    // unselectable, such as a message's action buttons.
    function textRects(range) {
      const root = range.commonAncestorContainer;
      if (root.nodeType === 3) return Array.from(range.getClientRects());
      const unselectable = new Map();
      const isUnselectable = (el) => {
        if (!el || el === root.parentElement) return false;
        if (!unselectable.has(el)) {
          const us = win.getComputedStyle(el).userSelect;
          unselectable.set(el, us === "none" || isUnselectable(el.parentElement));
        }
        return unselectable.get(el);
      };
      const rects = [];
      const walker = doc.createTreeWalker(root, win.NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!n.data.trim() || !range.intersectsNode(n) || isUnselectable(n.parentElement)) continue;
        const r = doc.createRange();
        r.selectNodeContents(n);
        if (n === range.startContainer) r.setStart(n, range.startOffset);
        if (n === range.endContainer) r.setEnd(n, range.endOffset);
        if (!r.collapsed) rects.push(...r.getClientRects());
      }
      return rects.length ? rects : Array.from(range.getClientRects());
    }

    function viewport() {
      const vv = win.visualViewport;
      return vv
        ? { x: vv.offsetLeft, y: vv.offsetTop, width: vv.width, height: vv.height }
        : { x: 0, y: 0, width: doc.documentElement.clientWidth || win.innerWidth, height: win.innerHeight };
    }

    // 001-R10, R11, 005-R4
    function place() {
      try {
        if (!menu.hasVisibleActions()) return menu.hide();
        const q = qualifyingSelection();
        if (!q) return menu.hide();
        selectedText = q.text;
        selectedConv = q.conv;
        const area = QB.visibleArea({ viewport: viewport(), conversationRect: QB.boundsFor(q.conv) });
        const maxWidth = Math.max(120, area.right - area.left);
        const menuSize = menu.measure(maxWidth);
        const p = QB.computePlacement({ rects: textRects(q.range), menuSize, area });
        if (!p) return menu.hide();
        menu.show({ ...p, maxWidth, dark: QB.isDarkColor(win.getComputedStyle(doc.body).backgroundColor) });
      } catch {
        menu.hide(); // RF4: a selection torn out by a re-render must never break the page
      }
    }
    const placeSoon = () => win.setTimeout(place, 0);

    // 001-R5..R8, R14
    let busy = false;
    async function run(id) {
      if (busy) return; // a quick double click must not insert twice
      busy = true;
      menu.hide();
      try {
        await insertOrCopy(id);
      } finally {
        busy = false;
      }
    }

    async function insertOrCopy(id) {
      const action = actions.find((a) => a.id === id && !a.hidden);
      if (!action) return;
      const block = QB.buildBlock(action, selectedText, actions);
      const box = selectedConv?.isConnected ? QB.composerFor(selectedConv) : null;
      let ok = false;
      if (box) {
        try {
          ok = await QB.insertAtEnd(box, block);
        } catch {
          ok = false;
        }
      }
      if (ok) return; // the page selection is now the caret in the message box (001-R6)
      win.navigator.clipboard?.writeText(block).catch(() => {});
      menu.note(NOTE);
    }

    const fromMenu = (e) => e.composedPath?.().includes(menu.host);

    on(doc, "mouseup", (e) => { if (!fromMenu(e)) placeSoon(); });
    on(doc, "touchend", (e) => { if (!fromMenu(e)) placeSoon(); });
    on(doc, "keyup", (e) => { if (e.shiftKey || String(e.key).startsWith("Arrow")) placeSoon(); });
    // While the clipboard note is up, only its own timer dismisses it (001-R14).
    on(doc, "selectionchange", () => { if (menu.isOpen() && !menu.isNoting() && !qualifyingSelection()) menu.hide(); });
    const follow = () => { if (!menu.isNoting() && (menu.isOpen() || qualifyingSelection())) place(); };
    on(doc, "scroll", follow, { capture: true, passive: true });
    on(win, "resize", follow);
    on(win.visualViewport, "resize", follow);
    on(win.visualViewport, "scroll", follow);

    // 001-R9, 005-R5
    on(
      win,
      "keydown",
      (e) => {
        if (!menu.isOpen() || isEditable(doc.activeElement)) return;
        const cmd = QB.keyToCommand(e, actions);
        if (!cmd) return;
        e.preventDefault();
        e.stopPropagation();
        if (cmd === "close") {
          menu.hide();
          doc.getSelection()?.removeAllRanges();
          return;
        }
        menu.flash(cmd);
        run(cmd);
      },
      { capture: true },
    );

    teardown = () => {
      stopped = true;
      listeners.forEach((off) => off());
      menu.host.remove();
      teardown = null;
    };
    return { menu, place, getActions: () => actions.slice() };
  };

  QB.stop = () => {
    if (teardown) teardown();
  };

  if (globalThis.chrome?.runtime?.id) QB.start(window);
})();
