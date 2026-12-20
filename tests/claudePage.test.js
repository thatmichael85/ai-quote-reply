import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import "../src/core.js";
import "../src/page.js";
import "../src/sites/claude.js";
import { FakeDataTransfer, FakeClipboardEvent, emulateEditorPaste } from "./helpers.js";

const QB = globalThis.QuoteBar.getSite("claude");
const fixture = readFileSync(resolve(process.cwd(), "tests/fixtures/session.html"), "utf8");

beforeEach(() => {
  document.body.innerHTML = fixture;
  vi.stubGlobal("DataTransfer", FakeDataTransfer);
  vi.stubGlobal("ClipboardEvent", FakeClipboardEvent);
});
afterEach(() => vi.unstubAllGlobals());

describe("isSessionUrl", () => {
  it("001-R2: true only for claude.ai/code session pages", () => {
    expect(QB.isSessionUrl("https://claude.ai/code/session_01AkxUtp3xoC2uXgHJTfr71v")).toBe(true);
    expect(QB.isSessionUrl("https://claude.ai/code/session_01Abc?tab=files")).toBe(true);
    expect(QB.isSessionUrl("https://claude.ai/code/session_01Abc/")).toBe(true);
    expect(QB.isSessionUrl("https://claude.ai/code")).toBe(false);
    expect(QB.isSessionUrl("https://claude.ai/code/")).toBe(false);
    expect(QB.isSessionUrl("https://claude.ai/code/artifacts")).toBe(false);
    expect(QB.isSessionUrl("https://claude.ai/new")).toBe(false);
    expect(QB.isSessionUrl("https://claude.ai/chat/abc")).toBe(false);
    expect(QB.isSessionUrl("https://example.com/code/session_01Abc")).toBe(false);
    expect(QB.isSessionUrl("https://claude.ai.evil.com/code/session_01Abc")).toBe(false);
  });
});

describe("finding page parts", () => {
  it("001-R3: finds the conversation and the message box, which are separate", () => {
    const conv = QB.findConversation(document);
    const box = QB.findComposer(document);
    expect(conv?.getAttribute("data-testid")).toBe("epitaxy-virtual-transcript");
    expect(box?.getAttribute("data-testid")).toBe("code-prompt-input");
    expect(conv.contains(box)).toBe(false);
  });
  it("002-R3: on code pages the bounds are still the conversation's own box", () => {
    const conv = QB.findConversation(document);
    conv.getBoundingClientRect = () => ({ top: 100, bottom: 600, left: 0, right: 1000 });
    expect(QB.boundsFor(conv)).toEqual({ top: 100, bottom: 600 });
  });
  it("001-R14: returns null when the message box is gone", () => {
    document.querySelectorAll("[data-message-box]").forEach((n) => n.remove());
    expect(QB.findComposer(document)).toBe(null);
  });
});

describe("panes (side chat)", () => {
  const side = () => document.querySelector('[aria-label="Side chat prompt"]');
  const main = () => document.querySelector('[data-testid="code-prompt-input"][aria-label="Prompt"]');
  it("001-R18: conversationFor finds the main list and the side chat's messages area", () => {
    const mainConv = QB.conversationFor(document.getElementById("assistant-text").firstChild);
    const sideConv = QB.conversationFor(document.getElementById("side-text").firstChild);
    expect(mainConv.getAttribute("data-testid")).toBe("epitaxy-virtual-transcript");
    expect(sideConv.contains(document.getElementById("side-text"))).toBe(true);
    expect(sideConv.contains(side())).toBe(false);
    expect(QB.conversationFor(document.getElementById("sidebar-link"))).toBe(null);
    expect(QB.conversationFor(side().firstChild)).toBe(null);
  });
  it("001-R18/D9: composerFor returns the message box of the same pane", () => {
    expect(QB.composerFor(QB.conversationFor(document.getElementById("assistant-text")))).toBe(main());
    expect(QB.composerFor(QB.conversationFor(document.getElementById("side-text")))).toBe(side());
  });
  it("001-R3: isInComposer is true inside either message box only", () => {
    expect(QB.isInComposer(main().firstChild)).toBe(true);
    expect(QB.isInComposer(side().firstChild)).toBe(true);
    expect(QB.isInComposer(document.getElementById("side-text"))).toBe(false);
  });
});

describe("readComposerText", () => {
  it("001-R7: reads one line per editor paragraph", () => {
    const box = QB.findComposer(document);
    box.innerHTML = "<p>hi</p><p><br></p>";
    expect(QB.readComposerText(box)).toBe("hi\n");
  });
  it("001-R7: an empty editor reads as blank", () => {
    expect(QB.readComposerText(QB.findComposer(document)).trim()).toBe("");
  });
});

describe("insertAtEnd (rich editor)", () => {
  it("001-R7/R13: appends after an existing draft as one pasted paragraph per line", async () => {
    const box = QB.findComposer(document);
    box.innerHTML = "<p>hi</p>";
    const seen = emulateEditorPaste(box);
    const ok = await QB.insertAtEnd(box, "> x\n\n");
    expect(ok).toBe(true);
    expect(seen).toEqual([{ html: "<p></p><p></p><p>&gt; x</p><p></p><p></p>", plain: "\n\n> x\n\n" }]);
    expect(QB.readComposerText(box)).toBe("hi\n\n> x\n\n");
  });
  it("001-R5: keeps code indentation and escapes markup", async () => {
    const box = QB.findComposer(document);
    const seen = emulateEditorPaste(box);
    await QB.insertAtEnd(box, ">   y(<a>);");
    expect(seen[0].html).toBe("<p>&gt;   y(&lt;a&gt;);</p>");
  });
  it("001-R13: puts the caret at the end of the editor before pasting", async () => {
    const box = QB.findComposer(document);
    box.innerHTML = "<p>one</p><p>two</p>";
    let caret = null;
    box.addEventListener("paste", () => {
      const s = document.getSelection();
      caret = { node: s.anchorNode, offset: s.anchorOffset, collapsed: s.isCollapsed };
    });
    await QB.insertAtEnd(box, "> x\n\n");
    expect(caret.collapsed).toBe(true);
    expect(box.lastElementChild.contains(caret.node) || caret.node === box.lastElementChild).toBe(true);
  });
  it("REVIEW-I1: a paste the editor handled is not inserted again, even if the editor reshaped it", async () => {
    const box = QB.findComposer(document);
    box.addEventListener("paste", (e) => {
      e.preventDefault();
      box.innerHTML = "<blockquote><p>x</p></blockquote><p></p>"; // e.g. "> " turned into a blockquote
    });
    const execCommand = vi.fn(() => true);
    document.execCommand = execCommand;
    expect(await QB.insertAtEnd(box, "> x\n\n")).toBe(true);
    expect(execCommand).not.toHaveBeenCalled();
    delete document.execCommand;
  });
  it("001-R14: returns false when the editor ignores the paste and no fallback works", async () => {
    const box = QB.findComposer(document);
    expect(await QB.insertAtEnd(box, "> x\n\n")).toBe(false);
  });
});

describe("insertAtEnd (textarea)", () => {
  it("001-R7/R13: appends to a textarea value and fires input", async () => {
    document.body.insertAdjacentHTML("beforeend", '<textarea id="t">hi</textarea>');
    const t = document.getElementById("t");
    const onInput = vi.fn();
    t.addEventListener("input", onInput);
    expect(await QB.insertAtEnd(t, "> x\n\n")).toBe(true);
    expect(t.value).toBe("hi\n\n> x\n\n");
    expect(onInput).toHaveBeenCalled();
    expect(t.selectionStart).toBe(t.value.length);
  });
});
