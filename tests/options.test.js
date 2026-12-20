import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import "../src/core.js";
import "../src/storage.js";
import "../src/options.js";
import { createFakeChromeStorage } from "./helpers.js";

const QB = globalThis.QuoteBar;
const optionsHtml = readFileSync(resolve(process.cwd(), "src/options.html"), "utf8");
const bodyMatch = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(optionsHtml);
const bodyMarkup = bodyMatch[1].replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");

const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const cardFor = (id) => [...document.querySelectorAll(".action-card")].find((c) => c.dataset.actionId === id);
const setInput = (el, val) => {
  el.value = val;
  el.dispatchEvent(new Event("input", { bubbles: true }));
};
const setSelect = (el, val) => {
  el.value = val;
  el.dispatchEvent(new Event("change", { bubbles: true }));
};
const submitForm = async () => {
  document.getElementById("options-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await tick();
};

let env, page;

beforeEach(async () => {
  document.body.innerHTML = bodyMarkup;
  env = createFakeChromeStorage();
  page = await QB.initOptionsPage(document, env.chrome);
});

afterEach(() => {
  page?.destroy();
});

describe("options page UI (spec 005)", () => {
  it("005-R7/R10: renders the six defaults grouped with accessible labels, verbatim note, and trailing-space badge", () => {
    expect(document.getElementById("verbatim-note").textContent).toMatch(/trailing spaces/i);
    expect(document.querySelectorAll(".action-card")).toHaveLength(6);

    const disagreeCard = cardFor("disagree");
    expect(disagreeCard.querySelector("[data-trailing-space]").hidden).toBe(false);
    expect(disagreeCard.querySelector("[data-preview]").textContent).toBe(
      "> Selected conversation snippet\n\nI disagree with this because ",
    );

    const acceptCard = cardFor("accept");
    expect(acceptCard.querySelector("[data-trailing-space]").hidden).toBe(true);
  });

  it("005-R7/R9: edits built-in Accept wording, adds a multi-line custom quick reply, and saves to storage", async () => {
    const acceptText = cardFor("accept").querySelector('[data-field="text"]');
    setInput(acceptText, "I accept this and then do step 2.");

    document.getElementById("add-reply-btn").click();
    const customSection = document.querySelector('[data-group="custom"]');
    const newCard = customSection.querySelector(".action-card");
    expect(newCard).toBeTruthy();

    setInput(newCard.querySelector('[data-field="glyph"]'), "🧪");
    setInput(newCard.querySelector('[data-field="label"]'), "Add tests");
    setInput(newCard.querySelector('[data-field="key"]'), "t");
    setInput(newCard.querySelector('[data-field="text"]'), "Please add tests:\n- Unit\n- E2E ");
    expect(newCard.querySelector("[data-trailing-space]").hidden).toBe(false);

    await submitForm();

    expect(document.getElementById("save-status").textContent).toBe("Saved");
    expect(document.getElementById("error-summary").hidden).toBe(true);

    const stored = await QB.loadQuickReplies(env.chrome);
    expect(stored).toHaveLength(7);
    expect(stored.find((a) => a.id === "accept").text).toBe("I accept this and then do step 2.");
    const added = stored.find((a) => a.label === "Add tests");
    expect(added).toMatchObject({
      glyph: "🧪",
      key: "t",
      group: "custom",
      hidden: false,
      text: "Please add tests:\n- Unit\n- E2E ",
    });
  });

  it("005-R7: supports hiding/unhiding, reordering within a group, moving across groups, and deleting actions", async () => {
    // Reorder inside Decision group: move Reject above Accept
    cardFor("reject").querySelector('[data-cmd="move-up"]').click();
    const decisionIds = [...document.querySelectorAll('[data-group="decision"] .action-card')].map(
      (c) => c.dataset.actionId,
    );
    expect(decisionIds).toEqual(["reject", "accept", "disagree"]);

    // Hide ELI5
    cardFor("eli5").querySelector('[data-cmd="toggle-hidden"]').click();
    expect(cardFor("eli5").classList.contains("is-hidden")).toBe(true);
    expect(cardFor("eli5").querySelector("[data-hidden-badge]").textContent).toBe("Hidden");

    // Move Explain into Custom group
    setSelect(cardFor("explain").querySelector('[data-field="group"]'), "custom");
    expect(document.querySelector('[data-group="custom"] [data-action-id="explain"]')).toBeTruthy();

    // Delete Reply
    cardFor("reply").querySelector('[data-cmd="delete"]').click();
    expect(cardFor("reply")).toBeUndefined();

    await submitForm();
    const stored = await QB.loadQuickReplies(env.chrome);
    expect(stored.map((a) => a.id)).toEqual(["eli5", "reject", "accept", "disagree", "explain"]);
    expect(stored.find((a) => a.id === "eli5").hidden).toBe(true);
    expect(stored.find((a) => a.id === "explain").group).toBe("custom");
  });

  it("005-R8: surfaces validation errors with aria-invalid and refuses to overwrite valid saved settings", async () => {
    // First save a known good edit
    setInput(cardFor("accept").querySelector('[data-field="text"]'), "Valid saved accept.");
    await submitForm();

    // Introduce duplicate shortcut key ("R" colliding with Reply) and blank label on Explain
    setInput(cardFor("accept").querySelector('[data-field="key"]'), "r");
    setInput(cardFor("explain").querySelector('[data-field="label"]'), "   ");
    await submitForm();

    const banner = document.getElementById("error-summary");
    expect(banner.hidden).toBe(false);
    expect(banner.textContent).toMatch(/Label cannot be blank/);
    expect(banner.textContent).toMatch(/already used by "Reply"/);
    expect(cardFor("accept").querySelector('[data-field="key"]').getAttribute("aria-invalid")).toBe("true");
    expect(cardFor("explain").querySelector('[data-field="label"]').getAttribute("aria-invalid")).toBe("true");

    // Storage still holds the last valid state
    const stored = await QB.loadQuickReplies(env.chrome);
    expect(stored.find((a) => a.id === "accept").text).toBe("Valid saved accept.");
    expect(stored.find((a) => a.id === "accept").key).toBe("a");
  });

  it("005-R7(f): resets to the six defaults only after inline confirmation (no native confirm dialog)", async () => {
    cardFor("reply").querySelector('[data-cmd="delete"]').click();
    await submitForm();
    expect(await QB.loadQuickReplies(env.chrome)).toHaveLength(5);

    const resetConfirm = document.getElementById("reset-confirm");
    expect(resetConfirm.hidden).toBe(true);

    // Cancel leaves current list intact
    document.getElementById("reset-btn").click();
    expect(resetConfirm.hidden).toBe(false);
    document.getElementById("cancel-reset-btn").click();
    expect(resetConfirm.hidden).toBe(true);
    expect(document.querySelectorAll(".action-card")).toHaveLength(5);

    // Confirm restores all 6 defaults immediately
    document.getElementById("reset-btn").click();
    document.getElementById("confirm-reset-btn").click();
    await tick();

    expect(resetConfirm.hidden).toBe(true);
    expect(document.querySelectorAll(".action-card")).toHaveLength(6);
    expect(await QB.loadQuickReplies(env.chrome)).toEqual(QB.defaultActions());
    expect(document.getElementById("save-status").textContent).toMatch(/Reset to defaults/);
  });
});
