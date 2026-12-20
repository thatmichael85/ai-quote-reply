// @vitest-environment-options {"url": "https://claude.ai/chat/00000000-0000-0000-0000-000000000000"}
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import "../src/core.js";
import "../src/placement.js";
import "../src/page.js";
import "../src/sites/claude.js";
import "../src/menu.js";
import "../src/content.js";
import { FakeDataTransfer, FakeClipboardEvent, emulateEditorPaste } from "./helpers.js";

const QB = globalThis.QuoteBar;
const fixture = readFileSync(resolve(process.cwd(), "tests/fixtures/chat.html"), "utf8");
const CHAT = "/chat/00000000-0000-0000-0000-000000000000";
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const $ = (sel) => document.querySelector(sel);
const textOf = (id) => document.getElementById(id).firstChild;
const box = () => $('[data-testid="chat-input"]');
const feed = () => $('[role="feed"]');
const rectAt = (top, bottom) => ({ left: 300, right: 400, width: 100, top, bottom, height: bottom - top, x: 300, y: top });

let ctl;
async function selectAndRelease(node, start = 0, end = node.textContent.length) {
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  document.getSelection().removeAllRanges();
  document.getSelection().addRange(range);
  document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  await tick();
}

beforeEach(() => {
  history.replaceState(null, "", CHAT);
  document.body.innerHTML = fixture;
  vi.stubGlobal("DataTransfer", FakeDataTransfer);
  vi.stubGlobal("ClipboardEvent", FakeClipboardEvent);
  // Live layout: header and composer card float over the scroller that holds the feed.
  $('[data-testid="pane-scroller"]').getBoundingClientRect = () => ({ top: 0, bottom: 900, left: 0, right: 1000 });
  $('[data-testid="chat-header"]').getBoundingClientRect = () => ({ top: 0, bottom: 52, left: 0, right: 1000 });
  $('[data-cds="ChatComposer"]').getBoundingClientRect = () => ({ top: 760, bottom: 880, left: 100, right: 900 });
  feed().getBoundingClientRect = () => ({ top: 20, bottom: 1400, left: 100, right: 900 });
  Range.prototype.getClientRects = () => [rectAt(400, 420)];
  ctl = QB.start(window);
});
afterEach(() => {
  QB.stop();
  vi.unstubAllGlobals();
  document.getSelection().removeAllRanges();
});

describe("chat page URLs", () => {
  it("002-R1: chat pages count, alongside code session pages", () => {
    expect(QB.isSessionUrl("https://claude.ai/chat/54c3de82-bb17-4307-beb3-7ea5fe78aa30")).toBe(true);
    expect(QB.isSessionUrl("https://claude.ai/chat/54c3de82-bb17-4307-beb3-7ea5fe78aa30?x=1")).toBe(true);
    expect(QB.isSessionUrl("https://claude.ai/code/session_01Abc")).toBe(true);
  });
  it("002-R1: not the new-chat page, a bare /chat, projects, or other sites", () => {
    expect(QB.isSessionUrl("https://claude.ai/new")).toBe(false);
    expect(QB.isSessionUrl("https://claude.ai/chat")).toBe(false);
    expect(QB.isSessionUrl("https://claude.ai/chat/")).toBe(false);
    expect(QB.isSessionUrl("https://claude.ai/chat/abc")).toBe(false);
    expect(QB.isSessionUrl("https://claude.ai/project/54c3de82-bb17-4307-beb3-7ea5fe78aa30")).toBe(false);
    expect(QB.isSessionUrl("https://example.com/chat/54c3de82-bb17-4307-beb3-7ea5fe78aa30")).toBe(false);
  });
});

describe("chat page parts", () => {
  it("002-R2: chat text belongs to the message list; header, sidebar and box do not", () => {
    expect(QB.conversationFor(textOf("assistant-text"))).toBe(feed());
    expect(QB.conversationFor(textOf("user-text"))).toBe(feed());
    expect(QB.conversationFor(textOf("title-text"))).toBe(null);
    expect(QB.conversationFor($("#sidebar-link span").firstChild)).toBe(null);
    expect(QB.conversationFor(box().firstChild)).toBe(null);
  });
  it("002-R2: the chat's message box is found for its list and counts as a message box", () => {
    expect(QB.composerFor(feed())).toBe(box());
    expect(QB.isInComposer(box().firstChild)).toBe(true);
  });
  it("002-R3: bounds exclude the floating header and the composer card", () => {
    expect(QB.boundsFor(feed())).toEqual({ top: 52, bottom: 760 });
  });
});

describe("chat page flow", () => {
  it("002-R2: selecting chat text and pressing A quotes it into the chat box", async () => {
    const seen = emulateEditorPaste(box());
    await selectAndRelease(textOf("assistant-text"), 0, 11);
    expect(ctl.menu.isOpen()).toBe(true);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true }));
    await tick(20);
    expect(seen).toHaveLength(1);
    expect(QB.readComposerText(box())).toBe("> Placeholder\n\nI accept this.");
  });
  it("002-R3: near the composer card the menu goes above the text instead of over the card", async () => {
    Range.prototype.getClientRects = () => [rectAt(730, 750)];
    await selectAndRelease(textOf("assistant-text"));
    expect(ctl.menu.isOpen()).toBe(true);
    expect(ctl.menu.el.classList.contains("side-above")).toBe(true);
  });
  it("001-R10: a triple-clicked message is anchored on its text, not on the blocks the selection swallows", async () => {
    // Live page: a triple-click runs past the paragraph to offset 0 of the next block, so the range
    // also holds the message's action row and full-width block boxes.
    const TEXT = { left: 190, right: 500, width: 310, top: 130, bottom: 150, height: 20, x: 190, y: 130 };
    const TIME = { left: 310, right: 370, width: 60, top: 156, bottom: 172, height: 16, x: 310, y: 156 };
    const BLOCK = { left: 185, right: 925, width: 740, top: 120, bottom: 245, height: 125, x: 185, y: 120 };
    const time = textOf("actions-time");
    Range.prototype.getClientRects = function () {
      const n = this.startContainer;
      if (n === this.endContainer && n === textOf("assistant-text")) return [TEXT];
      if (n === this.endContainer && n === time) return [TIME];
      return [TEXT, TIME, BLOCK];
    };
    const range = document.createRange();
    range.setStart(textOf("assistant-text"), 0);
    range.setEnd($("fieldset"), 0);
    document.getSelection().removeAllRanges();
    document.getSelection().addRange(range);
    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    await tick();
    expect(ctl.menu.isOpen()).toBe(true);
    expect(ctl.menu.el.classList.contains("side-below")).toBe(true);
    expect(ctl.menu.host.style.top).toBe(`${TEXT.bottom + 10}px`); // gap 10 under the text line
    expect(ctl.menu.host.style.left).toBe(`${TEXT.left + TEXT.width / 2}px`); // centred on the text (menu width 0 in jsdom)
  });
  it("002-R1: no menu on the new-chat page", async () => {
    history.replaceState(null, "", "/new");
    await selectAndRelease(textOf("assistant-text"));
    expect(ctl.menu.isOpen()).toBe(false);
  });
});
