"use strict";
// Adapter for muse.ai main chat (/) and side chat threads (/thread/<uuid>) (spec 003).
// Hooks were read from the live page on 2026-12-20; see spec 003, "Answers".
(() => {
  const QB = (globalThis.QuoteBar ??= {});
  const { elementOf, readComposerText, insertIntoTextarea } = QB.pageHelpers;

  const MAIN_URL = /^https:\/\/muse\.ai\/?(?:[?#]|$)/i;
  const THREAD_URL = /^https:\/\/muse\.ai\/thread\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:[/?#]|$)/i;
  const CHAT_LIST = '[role="log"][aria-label="Chat messages"][data-hatch-chat-column="true"]';
  const COMPOSERS = ['textarea[data-hatch-composer-prehydration-input="true"]', 'textarea[aria-label="Message"]'];
  const MAX_COMPOSER_CARD_HEIGHT = 280;

  const isSessionUrl = (href) => MAIN_URL.test(String(href)) || THREAD_URL.test(String(href));
  const findConversation = (doc) => doc.querySelector(CHAT_LIST);
  const findComposer = (doc) => {
    for (const sel of COMPOSERS) {
      const el = doc.querySelector(sel);
      if (el) return el;
    }
    return null;
  };
  const isInComposer = (node) => !!elementOf(node)?.closest(COMPOSERS.join(","));

  const conversationFor = (node) => {
    const el = elementOf(node);
    if (!el || isInComposer(el)) return null;
    return el.closest(CHAT_LIST);
  };

  const composerFor = (conv) => (conv?.isConnected ? findComposer(conv.ownerDocument) : null);

  const scrollAncestorOf = (el) => {
    const doc = el.ownerDocument;
    const win = doc?.defaultView;
    let cur = el.parentElement;
    while (cur && cur !== doc.documentElement) {
      const oy = win?.getComputedStyle(cur).overflowY;
      if (oy === "auto" || oy === "scroll") return cur;
      cur = cur.parentElement;
    }
    return el;
  };

  // Walk up from the textarea to include its rounded card padding without crossing into the chat column.
  const composerCardOf = (box, conv) => {
    let card = box;
    let cur = box.parentElement;
    while (cur && cur !== box.ownerDocument.body && !cur.contains(conv)) {
      const { height } = cur.getBoundingClientRect();
      if (height === 0 || height > MAX_COMPOSER_CARD_HEIGHT) break;
      card = cur;
      cur = cur.parentElement;
    }
    return card;
  };

  const boundsFor = (conv) => {
    const scroller = scrollAncestorOf(conv);
    const r = scroller.getBoundingClientRect();
    let { top, bottom } = r;
    const box = findComposer(conv.ownerDocument);
    if (box) {
      const cr = composerCardOf(box, conv).getBoundingClientRect();
      if (cr.top > top && cr.top < bottom) bottom = cr.top;
    }
    return { top, bottom };
  };

  // 003-R5: React-controlled <textarea> updated via native value setter + bubbling input event.
  const insertAtEnd = async (el, block) => insertIntoTextarea(el, block);

  QB.registerSite({
    id: "muse",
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
