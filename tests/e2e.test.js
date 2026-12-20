// @vitest-environment-options {"url": "https://claude.ai/code/session_01E2ESession"}
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { JSDOM } from "jsdom";
import "../src/core.js";
import "../src/storage.js";
import "../src/placement.js";
import "../src/page.js";
import "../src/sites/claude.js";
import "../src/sites/muse.js";
import "../src/menu.js";
import "../src/content.js";
import {
  FakeDataTransfer,
  FakeClipboardEvent,
  emulateEditorPaste,
  createFakeChromeStorage,
} from "./helpers.js";

const QB = globalThis.QuoteBar;
const sessionFixture = readFileSync(resolve(process.cwd(), "tests/fixtures/session.html"), "utf8");
const museFixture = readFileSync(resolve(process.cwd(), "tests/fixtures/muse.html"), "utf8");
const optionsHtml = readFileSync(resolve(process.cwd(), "src/options.html"), "utf8");
const coreSrc = readFileSync(resolve(process.cwd(), "src/core.js"), "utf8");
const storageSrc = readFileSync(resolve(process.cwd(), "src/storage.js"), "utf8");
const optionsSrc = readFileSync(resolve(process.cwd(), "src/options.js"), "utf8");

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const rect = { left: 300, top: 380, width: 120, height: 20, right: 420, bottom: 400, x: 300, y: 380 };

function mountOptionsTab(sharedChrome) {
  const dom = new JSDOM(optionsHtml.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ""), {
    url: "chrome-extension://test-extension-id/src/options.html",
    runScripts: "outside-only",
  });
  dom.window.chrome = sharedChrome;
  dom.window.eval(coreSrc);
  dom.window.eval(storageSrc);
  dom.window.eval(optionsSrc);
  return dom;
}

function selectText(node, start = 0, end = node.textContent.length) {
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  const sel = document.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

async function highlight(node, start, end) {
  selectText(node, start, end);
  document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  await tick();
}

const pressKey = (k) =>
  document.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));

let env, optionsDom, ctl;

beforeEach(async () => {
  env = createFakeChromeStorage();
  vi.stubGlobal("chrome", env.chrome);
  vi.stubGlobal("DataTransfer", FakeDataTransfer);
  vi.stubGlobal("ClipboardEvent", FakeClipboardEvent);
  Range.prototype.getClientRects = () => [rect];

  history.replaceState(null, "", "/code/session_01E2ESession");
  document.body.innerHTML = sessionFixture;
  document
    .querySelectorAll('[data-testid="epitaxy-virtual-transcript"], [data-side-session-pane] > div')
    .forEach((c) => {
      c.getBoundingClientRect = () => ({ top: 80, bottom: 650, left: 0, right: 1000 });
    });

  ctl = QB.start(window);
  optionsDom = mountOptionsTab(env.chrome);
  await tick();
});

afterEach(() => {
  QB.stop();
  optionsDom?.window.close();
  vi.unstubAllGlobals();
  document.getSelection().removeAllRanges();
});

describe("End-to-End flow: options tab <-> chrome.storage.local <-> live AI chat tabs (spec 005)", () => {
  it("005-R1..R10: editing Accept and adding custom replies updates an already-open claude.ai tab live and inserts verbatim text without sending", async () => {
    const optDoc = optionsDom.window.document;
    const setOptInput = (el, v) => {
      el.value = v;
      el.dispatchEvent(new optionsDom.window.Event("input", { bubbles: true }));
    };

    // 1. In the Options tab: customise Accept's wording, hide ELI5, and add two custom quick replies
    // (one multi-line with shortcut 'T' and trailing space, one keyless clickable reply).
    const findOptCard = (id) =>
      [...optDoc.querySelectorAll(".action-card")].find((c) => c.dataset.actionId === id);

    setOptInput(
      findOptCard("accept").querySelector('[data-field="text"]'),
      "I accept this and then implement step 2 and run the test suite.",
    );
    findOptCard("eli5").querySelector('[data-cmd="toggle-hidden"]').click();

    optDoc.getElementById("add-reply-btn").click();
    const customCards1 = optDoc.querySelectorAll('[data-group="custom"] .action-card');
    const customWithKey = customCards1[0];
    setOptInput(customWithKey.querySelector('[data-field="glyph"]'), "⚡");
    setOptInput(customWithKey.querySelector('[data-field="label"]'), "Follow-up task");
    setOptInput(customWithKey.querySelector('[data-field="key"]'), "T");
    setOptInput(
      customWithKey.querySelector('[data-field="text"]'),
      "Looks good so far.\nNext, please handle ",
    );

    optDoc.getElementById("add-reply-btn").click();
    const customKeyless = optDoc.querySelectorAll('[data-group="custom"] .action-card')[1];
    setOptInput(customKeyless.querySelector('[data-field="label"]'), "Summarize risks");
    setOptInput(customKeyless.querySelector('[data-field="text"]'), "What are the main edge cases here?");

    optDoc
      .getElementById("options-form")
      .dispatchEvent(new optionsDom.window.Event("submit", { bubbles: true, cancelable: true }));
    await tick();
    expect(optDoc.getElementById("save-status").textContent).toBe("Saved");

    // Verify selected conversation text is never present in storage (005-R11)
    expect(JSON.stringify(env.data)).not.toContain("Placeholder");

    // 2. Without reloading the claude.ai tab, select conversation text -> menu reflects live edits!
    const box = QB.findComposer(document);
    emulateEditorPaste(box);
    const enterCheck = vi.fn();
    box.addEventListener("keydown", enterCheck);

    const assistantText = document.getElementById("assistant-text").firstChild;
    await highlight(assistantText, 0, 11); // "Placeholder"
    expect(ctl.menu.isOpen()).toBe(true);

    const menuButtons = [...ctl.menu.root.querySelectorAll("button")];
    expect(menuButtons.map((b) => b.getAttribute("aria-label"))).toEqual([
      "Reply (R)",
      "Explain (E)",
      "Accept (A)",
      "Reject (X)",
      "Disagree (D)",
      "Follow-up task (T)",
      "Summarize risks",
    ]);
    // 4 non-empty groups (reply, explain, decision, custom) -> 3 dividers
    expect(ctl.menu.root.querySelectorAll("[data-divider]")).toHaveLength(3);
    // Hidden ELI5 shortcut '5' does nothing
    pressKey("5");
    await tick();
    expect(ctl.menu.isOpen()).toBe(true);

    // 3. Press 'A' -> inserts customised Accept reply verbatim
    pressKey("a");
    await tick(25);
    expect(QB.readComposerText(box)).toBe(
      "> Placeholder\n\nI accept this and then implement step 2 and run the test suite.",
    );
    expect(ctl.menu.isOpen()).toBe(false);

    // 4. Select another snippet and press 'T' -> appends multi-line custom reply with trailing space preserved
    const userText = document.getElementById("user-text").firstChild;
    await highlight(userText, 0, 5);
    const quotedUser = userText.textContent.slice(0, 5).trim();
    pressKey("t");
    await tick(25);
    expect(QB.readComposerText(box)).toBe(
      "> Placeholder\n\nI accept this and then implement step 2 and run the test suite.\n\n" +
        `> ${quotedUser}\n\nLooks good so far.\nNext, please handle `,
    );
    expect(enterCheck).not.toHaveBeenCalled();

    // 5. Switch to a muse.ai thread tab sharing the same chrome.storage.local -> loads persisted custom list
    QB.stop();
    const museUrl = "https://muse.ai/thread/00000000-0000-0000-0000-000000000000";
    vi.spyOn(QB, "activeSite").mockImplementation(() => QB.getSite("muse"));
    vi.spyOn(QB, "isSessionUrl").mockReturnValue(true);
    document.body.innerHTML = museFixture;
    document.getElementById("scroller").getBoundingClientRect = () => ({
      top: 0,
      bottom: 800,
      left: 0,
      right: 1000,
      height: 800,
      width: 1000,
    });
    document.getElementById("composer-card").getBoundingClientRect = () => ({
      top: 690,
      bottom: 790,
      left: 100,
      right: 900,
      height: 100,
      width: 800,
    });
    const museLog = document.querySelector('[role="log"][data-hatch-chat-column="true"]');
    museLog.getBoundingClientRect = () => ({ top: 20, bottom: 1200, left: 100, right: 900, height: 1180, width: 800 });
    const museBox = document.querySelector('textarea[data-hatch-composer-prehydration-input="true"]');
    museBox.getBoundingClientRect = () => ({ top: 710, bottom: 760, left: 140, right: 860, height: 50, width: 720 });

    ctl = QB.start(window);
    await tick();

    // Click the keyless custom quick reply on muse.ai
    await highlight(document.getElementById("assistant-text").firstChild);
    expect(ctl.menu.isOpen()).toBe(true);
    const keylessBtn = [...ctl.menu.root.querySelectorAll("button")].find(
      (b) => b.textContent === "Summarize risks",
    );
    expect(keylessBtn).toBeTruthy();
    keylessBtn.click();
    await tick(25);
    expect(museBox.value).toBe(
      "> First issue: missing keys are deleted silently during corrections.\n\nWhat are the main edge cases here?",
    );
    expect(museUrl).toContain("muse.ai");

    // 6. Delete all actions in Options tab -> open tab refuses to show empty menu (005-R4)
    for (const delBtn of [...optDoc.querySelectorAll('[data-cmd="delete"]')]) delBtn.click();
    optDoc
      .getElementById("options-form")
      .dispatchEvent(new optionsDom.window.Event("submit", { bubbles: true, cancelable: true }));
    await tick();

    await highlight(document.getElementById("assistant-text").firstChild);
    expect(ctl.menu.isOpen()).toBe(false);

    // 7. Reset to defaults in Options tab -> live tab immediately gets the 6 defaults back
    optDoc.getElementById("reset-btn").click();
    optDoc.getElementById("confirm-reset-btn").click();
    await tick();

    await highlight(document.getElementById("assistant-text").firstChild);
    expect(ctl.menu.isOpen()).toBe(true);
    expect([...ctl.menu.root.querySelectorAll("button")].map((b) => b.dataset.id)).toEqual([
      "reply",
      "explain",
      "eli5",
      "accept",
      "reject",
      "disagree",
    ]);
  });
});
