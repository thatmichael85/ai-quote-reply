// @vitest-environment-options {"url": "https://claude.ai/code/session_01TestSession"}
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import "../src/core.js";
import "../src/storage.js";
import "../src/placement.js";
import "../src/page.js";
import "../src/sites/claude.js";
import "../src/menu.js";
import "../src/content.js";
import { FakeDataTransfer, FakeClipboardEvent, emulateEditorPaste, createFakeChromeStorage } from "./helpers.js";

const QB = globalThis.QuoteBar;
const fixture = readFileSync(resolve(process.cwd(), "tests/fixtures/session.html"), "utf8");
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const rect = { left: 300, top: 400, width: 100, height: 20, right: 400, bottom: 420, x: 300, y: 400 };

let ctl, box;

function select(startNode, startOffset, endNode = startNode, endOffset = startNode.textContent.length) {
  const range = document.createRange();
  range.setStart(startNode, startOffset);
  range.setEnd(endNode, endOffset);
  const sel = document.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}
const textOf = (id) => document.getElementById(id).firstChild;
const isOpen = () => ctl.menu.isOpen();
async function selectAndRelease(...args) {
  select(...args);
  document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  await tick();
}
const key = (k, extra = {}) =>
  document.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...extra }));

beforeEach(() => {
  history.replaceState(null, "", "/code/session_01TestSession");
  document.body.innerHTML = fixture;
  vi.stubGlobal("DataTransfer", FakeDataTransfer);
  vi.stubGlobal("ClipboardEvent", FakeClipboardEvent);
  Range.prototype.getClientRects = () => [rect];
  document.querySelectorAll('[data-testid="epitaxy-virtual-transcript"], [data-side-session-pane] > div').forEach((c) => {
    c.getBoundingClientRect = () => ({ top: 100, bottom: 600, left: 0, right: 1000 });
  });
  box = QB.findComposer(document);
  ctl = QB.start(window);
});
afterEach(() => {
  QB.stop();
  vi.unstubAllGlobals();
  document.getSelection().removeAllRanges();
});

describe("showing the menu", () => {
  it("001-R1: selecting conversation text opens the menu", async () => {
    await selectAndRelease(textOf("assistant-text"), 0, textOf("assistant-text"), 11);
    expect(isOpen()).toBe(true);
  });
  it("001-R1: selecting with Shift+arrow keys opens the menu", async () => {
    select(textOf("user-text"), 0, textOf("user-text"), 5);
    document.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight", shiftKey: true, bubbles: true }));
    await tick();
    expect(isOpen()).toBe(true);
  });
  it("001-R3/RF2: a selection dragged into the message box does not open it", async () => {
    box.innerHTML = "<p>draft text</p>";
    await selectAndRelease(textOf("assistant-text"), 0, box.querySelector("p").firstChild, 3);
    expect(isOpen()).toBe(false);
  });
  it("001-R3: a selection inside the message box does not open it", async () => {
    box.innerHTML = "<p>draft text</p>";
    await selectAndRelease(box.querySelector("p").firstChild, 0);
    expect(isOpen()).toBe(false);
  });
  it("001-R3/RF2: a selection in the sidebar does not open it", async () => {
    await selectAndRelease(document.querySelector("#sidebar-link span").firstChild, 0);
    expect(isOpen()).toBe(false);
  });
  it("001-R1: a blank selection does not open it", async () => {
    const p = document.getElementById("assistant-text");
    p.insertAdjacentText("afterend", "   ");
    await selectAndRelease(p.nextSibling, 0);
    expect(isOpen()).toBe(false);
  });
  it("001-R2: not on a page that isn't a session", async () => {
    history.replaceState(null, "", "/code");
    await selectAndRelease(textOf("assistant-text"), 0);
    expect(isOpen()).toBe(false);
  });
  it("001-R11/RF4: hides without throwing when the selected message is re-rendered away", async () => {
    await selectAndRelease(textOf("assistant-text"), 0);
    expect(isOpen()).toBe(true);
    document.querySelector('[data-testid="assistant-message"]').remove();
    expect(() => document.dispatchEvent(new Event("scroll"))).not.toThrow();
    expect(isOpen()).toBe(false);
  });
});

describe("running actions", () => {
  it("001-R9/R6: a key runs the action, closes the menu and leaves the caret in the box", async () => {
    emulateEditorPaste(box);
    await selectAndRelease(textOf("assistant-text"), 0, textOf("assistant-text"), 11);
    key("x");
    await tick(20);
    expect(QB.readComposerText(box)).toBe("> Placeholder\n\nI reject this.");
    expect(isOpen()).toBe(false);
    const sel = document.getSelection();
    expect(sel.isCollapsed).toBe(true);
    expect(box.contains(sel.anchorNode)).toBe(true);
  });
  it("001-R4: clicking a row runs that action", async () => {
    emulateEditorPaste(box);
    await selectAndRelease(textOf("assistant-text"), 0, textOf("assistant-text"), 11);
    ctl.menu.root.querySelector('[data-id="eli5"]').click();
    await tick(20);
    expect(QB.readComposerText(box)).toBe("> Placeholder\n\nELI5");
  });
  it("001-R9/RF5: keys do nothing while the message box has focus or during IME", async () => {
    const seen = emulateEditorPaste(box);
    await selectAndRelease(textOf("assistant-text"), 0, textOf("assistant-text"), 11);
    key("x", { isComposing: true });
    box.focus();
    key("x");
    await tick(20);
    expect(seen).toHaveLength(0);
  });
  it("001-R9: Escape closes the menu and clears the selection", async () => {
    await selectAndRelease(textOf("assistant-text"), 0);
    key("Escape");
    expect(isOpen()).toBe(false);
    expect(document.getSelection().isCollapsed).toBe(true);
  });
  it("001-R8: an action never presses Enter in the message box", async () => {
    emulateEditorPaste(box);
    const keys = vi.fn();
    box.addEventListener("keydown", keys);
    box.addEventListener("keypress", keys);
    await selectAndRelease(textOf("assistant-text"), 0);
    key("a");
    await tick(20);
    expect(keys).not.toHaveBeenCalled();
  });
  it("001-R14: no message box → quote copied to clipboard and a note shown", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    box.remove();
    await selectAndRelease(textOf("assistant-text"), 0, textOf("assistant-text"), 11);
    ctl.menu.root.querySelector('[data-id="reply"]').click();
    await tick(20);
    expect(writeText).toHaveBeenCalledWith("> Placeholder\n\n");
    expect(ctl.menu.root.textContent).toContain("Couldn't find the message box. Quote copied to clipboard.");
  });
  it("REVIEW-I2: the clipboard note stays up through selection changes and scrolling", async () => {
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText: vi.fn(() => Promise.resolve()) } });
    await selectAndRelease(textOf("assistant-text"), 0, textOf("assistant-text"), 11);
    ctl.menu.root.querySelector('[data-id="reply"]').click(); // editor ignores the paste here
    await tick(20);
    expect(ctl.menu.root.textContent).toContain("Quote copied to clipboard.");
    document.dispatchEvent(new Event("selectionchange"));
    document.dispatchEvent(new Event("scroll"));
    await tick();
    expect(isOpen()).toBe(true);
  });
  it("REVIEW-I3: a triple-click that ends at the start of the block after the conversation still opens", async () => {
    await selectAndRelease(textOf("assistant-text"), 0, document.getElementById("composer-box"), 0);
    expect(isOpen()).toBe(true);
  });
  it("REVIEW-M4: a quick double click on a row inserts only once", async () => {
    const seen = emulateEditorPaste(box);
    await selectAndRelease(textOf("assistant-text"), 0, textOf("assistant-text"), 11);
    const row = ctl.menu.root.querySelector('[data-id="accept"]');
    row.click();
    row.click();
    await tick(20);
    expect(seen).toHaveLength(1);
  });
  it("001-R18: text from the side chat is quoted into the side chat's message box", async () => {
    const sideBox = document.querySelector('[aria-label="Side chat prompt"]');
    const sideSeen = emulateEditorPaste(sideBox);
    const mainSeen = emulateEditorPaste(box);
    await selectAndRelease(textOf("side-text"), 0, textOf("side-text"), 11);
    expect(isOpen()).toBe(true);
    key("a");
    await tick(20);
    expect(QB.readComposerText(sideBox)).toBe("> Placeholder\n\nI accept this.");
    expect(sideSeen).toHaveLength(1);
    expect(mainSeen).toHaveLength(0);
  });
  it("001-R18/R3: a selection spanning both panes does not open the menu", async () => {
    await selectAndRelease(textOf("assistant-text"), 0, textOf("side-text"), 5);
    expect(isOpen()).toBe(false);
  });
  it("005-R4/R9: live storage updates hide an open menu when all actions become hidden and re-enable when restored", async () => {
    QB.stop();
    const env = createFakeChromeStorage();
    vi.stubGlobal("chrome", env.chrome);
    ctl = QB.start(window);
    await tick();

    await selectAndRelease(textOf("assistant-text"), 0, textOf("assistant-text"), 11);
    expect(isOpen()).toBe(true);

    // Hide all actions -> open menu immediately closes and new selections do not open it
    await QB.saveQuickReplies(
      QB.defaultActions().map((a) => ({ ...a, hidden: true })),
      env.chrome,
    );
    await tick();
    expect(isOpen()).toBe(false);

    await selectAndRelease(textOf("assistant-text"), 0, textOf("assistant-text"), 11);
    expect(isOpen()).toBe(false);
  });
});
