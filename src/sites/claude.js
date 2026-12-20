"use strict";
// Adapter for claude.ai/code session pages and claude.ai chat pages (001-R17, 002-R4, 003-R4).
// Hooks were read from the live page on 2026-11-29; see specs 001 and 002, "Answers".
(() => {
  const QB = (globalThis.QuoteBar ??= {});
  const { elementOf, isTextarea, readComposerText, insertIntoTextarea, norm } = QB.pageHelpers;

  const SESSION_URL = /^https:\/\/claude\.ai\/code\/session_[A-Za-z0-9]+(?:[/?#]|$)/;
  // 002-R1: claude.ai chat pages, read from the live page 2026-11-29 (spec 002, "Answers").
  const CHAT_URL = /^https:\/\/claude\.ai\/chat\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:[/?#]|$)/i;
  const CONVERSATION = '[data-testid="epitaxy-virtual-transcript"]';
  const CHAT_LIST = '[role="feed"][aria-label="Chat messages"]';
  const COMPOSERS = ['[data-testid="code-prompt-input"]', '[data-testid="chat-input"]', '[data-message-box][contenteditable="true"]'];
  // 002-D1: on chat pages the header and the composer card float over the scroller holding the list.
  const CHAT_SCROLLER = '[data-testid="pane-scroller"]';
  const CHAT_HEADER = '[data-testid="chat-header"]';
  const CHAT_COMPOSER_CARD = '[data-cds="ChatComposer"]';

  // The side chat pane (live page, 2026-11-29): [data-side-session-pane] holds a messages area and,
  // in another child, its own message box (same data-testid as the main box, aria-label
  // "Side chat prompt"). It sits beside the main conversation inside the same container.
  const SIDE_PANE = "[data-side-session-pane]";
  const sidePaneOf = (el) => el?.closest(SIDE_PANE) ?? null;

  const isSessionUrl = (href) => SESSION_URL.test(String(href)) || CHAT_URL.test(String(href));
  const findConversation = (doc) => doc.querySelector(CONVERSATION);
  const findComposer = (doc) => {
    for (const sel of COMPOSERS) {
      const el = doc.querySelector(sel);
      if (el) return el;
    }
    return null;
  };
  const isInComposer = (node) => !!elementOf(node)?.closest(COMPOSERS.join(","));

  // 001-R18: the message list a node is in: the main conversation's list, or the side chat's
  // messages area (the child of the side pane that doesn't hold its message box).
  const conversationFor = (node) => {
    const el = elementOf(node);
    if (!el || isInComposer(el)) return null;
    const list = el.closest(CONVERSATION) || el.closest(CHAT_LIST); // code transcript first (002-D1)
    if (list) return list;
    const pane = sidePaneOf(el);
    if (!pane) return null;
    const area = Array.from(pane.children).find((c) => c.contains(el));
    return area && !area.querySelector(COMPOSERS.join(",")) ? area : null;
  };

  // 001-D9: the message box in the same pane as the message list (side chat box for side chat text,
  // otherwise the first box outside any side pane).
  const composerFor = (conv) => {
    if (!conv?.isConnected) return null;
    const pane = sidePaneOf(conv);
    const boxes = Array.from(conv.ownerDocument.querySelectorAll(COMPOSERS.join(",")));
    return boxes.find((b) => sidePaneOf(b) === pane) ?? null;
  };

  // 001-R10 / 002-R3: the vertical extent of the visible conversation, in client coordinates.
  // Code pages: the list's own box. Chat pages: the scroller, minus the header and composer card
  // that float over it.
  const boundsFor = (conv) => {
    const scroller = conv.matches(CHAT_LIST) ? conv.closest(CHAT_SCROLLER) : null;
    if (!scroller) {
      const r = conv.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom };
    }
    const r = scroller.getBoundingClientRect();
    let { top, bottom } = r;
    const header = scroller.querySelector(CHAT_HEADER)?.getBoundingClientRect();
    if (header && header.bottom > top && header.bottom < bottom) top = header.bottom;
    const card = scroller.querySelector(CHAT_COMPOSER_CARD)?.getBoundingClientRect();
    if (card && card.top > top && card.top < bottom) bottom = card.top;
    return { top, bottom };
  };

  const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  // Keep runs of spaces (code indentation) from collapsing when the editor parses the HTML.
  const keepSpaces = (s) => s.replace(/ {2}/g, "  ").replace(/^ /, " ");
  const toParagraphs = (text) => text.split("\n").map((l) => `<p>${keepSpaces(escapeHtml(l))}</p>`).join("");
  const nextTask = () => new Promise((r) => setTimeout(r, 0));

  function placeCaret(el, selectAll) {
    const doc = el.ownerDocument;
    const range = doc.createRange();
    if (selectAll) {
      range.selectNodeContents(el);
    } else {
      range.selectNodeContents(el.lastElementChild || el);
      range.collapse(false);
    }
    const sel = doc.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function paste(el, text) {
    const dt = new DataTransfer();
    dt.setData("text/plain", text);
    dt.setData("text/html", toParagraphs(text));
    const ev = new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true });
    el.dispatchEvent(ev);
    return ev.defaultPrevented;
  }

  // Adds `block` after the current draft the way typing would (001-R7, 001-R13), leaving the caret
  // at the end (001-R6). Resolves true when the editor now ends with the block.
  const insertAtEnd = async (el, block) => {
    if (isTextarea(el)) return insertIntoTextarea(el, block);

    const { replaceAll, text } = QB.insertionText(readComposerText(el), block);
    const landed = () => norm(readComposerText(el)).endsWith(norm(block));
    el.focus();
    placeCaret(el, replaceAll);
    await nextTask(); // let the editor pick up the new selection before it handles the paste
    // If the editor took the paste, trust it even when it reshaped the text: falling back now would
    // insert the quote a second time.
    if (paste(el, text) || landed()) return true;

    try {
      el.ownerDocument.execCommand?.("insertText", false, text);
    } catch {
      /* not supported here */
    }
    return landed();
  };

  QB.registerSite({
    id: "claude",
    isSessionUrl,
    findConversation,
    findComposer,
    isInComposer,
    conversationFor,
    composerFor,
    boundsFor,
    readComposerText,
    insertAtEnd,
  });
})();
