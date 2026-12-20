// @vitest-environment-options {"url": "https://muse.ai/thread/00000000-0000-0000-0000-000000000000"}
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import "../src/core.js";
import "../src/placement.js";
import "../src/page.js";
import "../src/sites/claude.js";
import "../src/sites/muse.js";
import "../src/menu.js";
import "../src/content.js";

const QB = globalThis.QuoteBar;
const fixture = readFileSync(resolve(process.cwd(), "tests/fixtures/muse.html"), "utf8");
const THREAD = "/thread/00000000-0000-0000-0000-000000000000";
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const $ = (sel) => document.querySelector(sel);
const textOf = (id) => document.getElementById(id).firstChild;
const box = () => $('textarea[data-hatch-composer-prehydration-input="true"]');
const log = () => $('[role="log"][data-hatch-chat-column="true"]');
const rectAt = (top, bottom) => ({ left: 260, right: 560, width: 300, top, bottom, height: bottom - top, x: 260, y: top });

let ctl;
async function selectAndRelease(node, start = 0, end = node.textContent.length) {
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  document.getSelection().removeAllRanges();
  document.getSelection().addRange(range);
  document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  await tick();
}
const press = (k) => document.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));

beforeEach(() => {
  history.replaceState(null, "", THREAD);
  document.body.innerHTML = fixture;
  $("#scroller").getBoundingClientRect = () => ({ top: 0, bottom: 800, left: 0, right: 1000, height: 800, width: 1000 });
  $("#composer-card").getBoundingClientRect = () => ({ top: 690, bottom: 790, left: 100, right: 900, height: 100, width: 800 });
  $("#composer-inner").getBoundingClientRect = () => ({ top: 700, bottom: 780, left: 120, right: 880, height: 80, width: 760 });
  box().getBoundingClientRect = () => ({ top: 710, bottom: 760, left: 140, right: 860, height: 50, width: 720 });
  log().getBoundingClientRect = () => ({ top: 20, bottom: 1200, left: 100, right: 900, height: 1180, width: 800 });
  Range.prototype.getClientRects = () => [rectAt(260, 280)];
  ctl = QB.start(window);
});
afterEach(() => {
  QB.stop();
  vi.restoreAllMocks();
  document.getSelection().removeAllRanges();
});

describe("muse.ai URLs", () => {
  it("003-R1: matches muse.ai main chat and thread pages alongside claude.ai", () => {
    expect(QB.isSessionUrl("https://muse.ai/")).toBe(true);
    expect(QB.isSessionUrl("https://muse.ai/?foo=1")).toBe(true);
    expect(QB.isSessionUrl("https://muse.ai/thread/00000000-0000-0000-0000-000000000000")).toBe(true);
    expect(QB.isSessionUrl("https://muse.ai/thread/00000000-0000-0000-0000-000000000000?view=1")).toBe(true);
    expect(QB.isSessionUrl("https://claude.ai/chat/54c3de82-bb17-4307-beb3-7ea5fe78aa30")).toBe(true);
    expect(QB.isSessionUrl("https://claude.ai/code/session_01Abc")).toBe(true);
  });

  it("003-R1: excludes other muse.ai paths and lookalike hosts", () => {
    expect(QB.isSessionUrl("https://muse.ai/settings")).toBe(false);
    expect(QB.isSessionUrl("https://muse.ai/thread")).toBe(false);
    expect(QB.isSessionUrl("https://muse.ai/thread/not-a-uuid")).toBe(false);
    expect(QB.isSessionUrl("https://muse.ai.evil.com/thread/00000000-0000-0000-0000-000000000000")).toBe(false);
    expect(QB.isSessionUrl("https://example.com/")).toBe(false);
  });
});

describe("muse.ai page parts", () => {
  it("003-R2: identifies chat column messages and excludes sidebar and textarea", () => {
    expect(QB.conversationFor(textOf("assistant-text"))).toBe(log());
    expect(QB.conversationFor(textOf("user-text"))).toBe(log());
    expect(QB.conversationFor($("#sidebar-link span").firstChild)).toBe(null);
    expect(QB.conversationFor(box())).toBe(null);
    expect(QB.isInComposer(box())).toBe(true);
    expect(QB.composerFor(log())).toBe(box());
  });

  it("003-R2: clamps bounds above the floating composer card", () => {
    expect(QB.boundsFor(log())).toEqual({ top: 0, bottom: 690 });
  });
});

describe("muse.ai flow", () => {
  it("003-R2/R5: quotes multiple selections into the textarea using native setter and input events", async () => {
    const onInput = vi.fn();
    box().addEventListener("input", onInput);

    await selectAndRelease(textOf("assistant-text"));
    expect(ctl.menu.isOpen()).toBe(true);
    press("e");
    await tick(20);
    expect(onInput).toHaveBeenCalledTimes(1);
    expect(box().value).toBe(
      "> First issue: missing keys are deleted silently during corrections.\n\nExplain this in simpler terms."
    );
    expect(document.activeElement).toBe(box());
    expect(box().selectionStart).toBe(box().value.length);

    await selectAndRelease(textOf("assistant-text-2"));
    expect(ctl.menu.isOpen()).toBe(true);
    press("d");
    await tick(20);
    expect(onInput).toHaveBeenCalledTimes(2);
    expect(box().value).toBe(
      "> First issue: missing keys are deleted silently during corrections.\n\nExplain this in simpler terms.\n\n" +
      "> Second issue: concurrent edits can fork the append chain.\n\nI disagree with this because "
    );
    expect(box().selectionStart).toBe(box().value.length);
  });

  it("003-R2: flips menu above the selection when close to the composer card", async () => {
    Range.prototype.getClientRects = () => [rectAt(660, 680)];
    await selectAndRelease(textOf("assistant-text"));
    expect(ctl.menu.isOpen()).toBe(true);
    expect(ctl.menu.el.classList.contains("side-above")).toBe(true);
  });

  it("003-R2: copies to clipboard with a note if the textarea disappears", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await selectAndRelease(textOf("assistant-text"));
    box().remove();
    press("a");
    await tick(20);
    expect(writeText).toHaveBeenCalledWith(
      "> First issue: missing keys are deleted silently during corrections.\n\nI accept this."
    );
    expect(ctl.menu.isNoting()).toBe(true);
  });

  it("003-R1: stays hidden on unsupported muse.ai routes", async () => {
    history.replaceState(null, "", "/settings");
    await selectAndRelease(textOf("assistant-text"));
    expect(ctl.menu.isOpen()).toBe(false);
  });
});
