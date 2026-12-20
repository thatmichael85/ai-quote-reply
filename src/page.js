"use strict";
// Pluggable site-adapter registry and shared editor helpers (spec 003-R4, 003-R7).
// Site-specific DOM hooks live under src/sites/*.js; core/placement/menu/content stay site-agnostic.
(() => {
  const QB = (globalThis.QuoteBar ??= {});
  const REQUIRED_METHODS = [
    "isSessionUrl",
    "isInComposer",
    "conversationFor",
    "composerFor",
    "boundsFor",
    "insertAtEnd",
  ];
  const sites = [];

  const elementOf = (node) => (node?.nodeType === 1 ? node : node?.parentElement) ?? null;
  const isTextarea = (el) => {
    const Ctor = el?.ownerDocument?.defaultView?.HTMLTextAreaElement ?? globalThis.HTMLTextAreaElement;
    return !!Ctor && el instanceof Ctor;
  };
  const norm = (s) => String(s).replace(/\s+/g, " ").trim();

  // One line per editor paragraph (ProseMirror keeps a <p> per line; an empty one holds a <br>).
  function readComposerText(el) {
    if (isTextarea(el)) return el.value;
    const kids = Array.from(el.children);
    if (kids.length && kids.every((k) => k.tagName === "P")) return kids.map((p) => p.textContent).join("\n");
    return el.innerText ?? el.textContent ?? "";
  }

  // React-safe textarea insertion: uses the native value setter and fires a bubbling input event.
  function insertIntoTextarea(el, block) {
    const { replaceAll, text } = QB.insertionText(readComposerText(el), block);
    const landed = () => norm(readComposerText(el)).endsWith(norm(block));
    const Ctor = el.ownerDocument?.defaultView?.HTMLTextAreaElement ?? globalThis.HTMLTextAreaElement;
    const setValue = Object.getOwnPropertyDescriptor(Ctor.prototype, "value").set;
    setValue.call(el, replaceAll ? text : el.value + text);
    el.dispatchEvent(new (el.ownerDocument?.defaultView?.Event ?? Event)("input", { bubbles: true }));
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
    return landed();
  }

  QB.pageHelpers = { elementOf, isTextarea, readComposerText, insertIntoTextarea, norm };

  QB.registerSite = (adapter) => {
    if (!adapter || typeof adapter !== "object") {
      throw new Error("Site adapter must be an object");
    }
    if (typeof adapter.id !== "string" || !adapter.id.trim()) {
      throw new Error("Site adapter must define a non-empty string id");
    }
    for (const key of REQUIRED_METHODS) {
      if (typeof adapter[key] !== "function") {
        throw new Error(`Site adapter "${adapter.id}" is missing required function "${key}"`);
      }
    }
    const existing = sites.findIndex((s) => s.id === adapter.id);
    if (existing >= 0) sites[existing] = adapter;
    else sites.push(adapter);
    return adapter;
  };

  QB.getSite = (id) => sites.find((s) => s.id === id) ?? null;
  QB.getRegisteredSites = () => sites.slice();
  QB.clearSites = () => { sites.length = 0; };

  QB.activeSite = (href = globalThis.location?.href ?? "") =>
    sites.find((s) => s.isSessionUrl(String(href))) ?? null;

  const siteForNode = (node) => QB.activeSite(node?.ownerDocument?.defaultView?.location?.href);
  const siteForDoc = (doc) => QB.activeSite(doc?.defaultView?.location?.href);

  QB.isSessionUrl = (href) => !!QB.activeSite(href);
  QB.findConversation = (doc) => siteForDoc(doc)?.findConversation?.(doc) ?? null;
  QB.findComposer = (doc) => siteForDoc(doc)?.findComposer?.(doc) ?? null;
  QB.isInComposer = (node) => siteForNode(node)?.isInComposer(node) ?? false;
  QB.conversationFor = (node) => siteForNode(node)?.conversationFor(node) ?? null;
  QB.composerFor = (conv) => siteForNode(conv)?.composerFor(conv) ?? null;
  QB.boundsFor = (conv) => {
    const site = siteForNode(conv);
    if (site) return site.boundsFor(conv);
    const r = conv.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom };
  };
  QB.readComposerText = (el) => {
    const site = siteForNode(el);
    return site?.readComposerText ? site.readComposerText(el) : readComposerText(el);
  };
  QB.insertAtEnd = (el, block) => {
    const site = siteForNode(el);
    return site ? site.insertAtEnd(el, block) : Promise.resolve(false);
  };
})();
