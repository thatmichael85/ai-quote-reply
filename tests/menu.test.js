import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "../src/core.js";
import "../src/menu.js";

const QB = globalThis.QuoteBar;
let menu, onAction;

beforeEach(() => {
  document.documentElement.querySelectorAll("[data-quote-bar]").forEach((n) => n.remove());
  onAction = vi.fn();
  menu = QB.createMenu({ onAction });
});
afterEach(() => vi.useRealTimers());

const buttons = () => [...menu.root.querySelectorAll("button")];

describe("createMenu", () => {
  it("001-R4: rows in grouped order with symbol, name and key", () => {
    expect(buttons().map((b) => b.textContent)).toEqual([
      "↩ReplyR",
      "?ExplainE",
      "5ELI55",
      "✓AcceptA",
      "✕RejectX",
      "≠DisagreeD",
    ]);
    expect(menu.root.querySelectorAll("[data-divider]")).toHaveLength(2);
  });
  it("001-R15: each button has an accessible name with its key", () => {
    expect(buttons().map((b) => b.getAttribute("aria-label"))).toEqual([
      "Reply (R)",
      "Explain (E)",
      "ELI5 (5)",
      "Accept (A)",
      "Reject (X)",
      "Disagree (D)",
    ]);
  });
  it("001-R12: pressing the mouse on the menu does not take the selection away", () => {
    const ev = new MouseEvent("mousedown", { bubbles: true, cancelable: true, composed: true });
    buttons()[3].dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
  });
  it("001-R4: clicking a row runs that action", () => {
    buttons()[3].click();
    expect(onAction).toHaveBeenCalledWith("accept");
  });
  it("001-R10: show places the menu and marks the side; hide hides it", () => {
    menu.show({ left: 40, top: 60, side: "below", caretX: 30, maxWidth: 300, dark: false });
    expect(menu.isOpen()).toBe(true);
    expect(menu.host.style.left).toBe("40px");
    expect(menu.host.style.top).toBe("60px");
    expect(menu.el.classList.contains("side-below")).toBe(true);
    menu.hide();
    expect(menu.isOpen()).toBe(false);
  });
  it("001-R15: dark flag switches the palette", () => {
    menu.show({ left: 0, top: 0, side: "above", caretX: 20, maxWidth: 300, dark: true });
    expect(menu.el.classList.contains("dark")).toBe(true);
    menu.show({ left: 0, top: 0, side: "above", caretX: 20, maxWidth: 300, dark: false });
    expect(menu.el.classList.contains("dark")).toBe(false);
  });
  it("002-R5: the menu matches the page theme (dark page → dark menu, light page → light menu)", () => {
    const css = menu.root.querySelector("style").textContent;
    const bgOf = (selector) => css.match(new RegExp(`${selector.replace(/\./g, "\\.")}\\s*\\{[^}]*--bg:\\s*([^;]+);`))[1];
    expect(QB.isDarkColor(bgOf(".qb.dark"))).toBe(true);
    expect(QB.isDarkColor(bgOf(".qb"))).toBe(false);
  });
  it("001-R14: a note replaces the rows, then the menu hides by itself", () => {
    vi.useFakeTimers();
    menu.show({ left: 0, top: 0, side: "above", caretX: 20, maxWidth: 300, dark: false });
    menu.note("Couldn't find the message box. Quote copied to clipboard.", 10);
    expect(menu.root.textContent).toContain("Couldn't find the message box. Quote copied to clipboard.");
    expect(buttons().every((b) => b.hidden || b.closest("[hidden]"))).toBe(true);
    vi.advanceTimersByTime(20);
    expect(menu.isOpen()).toBe(false);
    menu.show({ left: 0, top: 0, side: "above", caretX: 20, maxWidth: 300, dark: false });
    expect(buttons().some((b) => !b.closest("[hidden]"))).toBe(true);
  });
  it("001-R15: lives in a shadow root on its own host", () => {
    expect(menu.host.shadowRoot).toBe(menu.root);
    expect(menu.host.hasAttribute("data-quote-bar")).toBe(true);
  });
  it("005-R3: renders custom groups, omits hidden items and empty groups/badges, and updates via setActions", () => {
    menu.setActions([
      { id: "reply", label: "Reply", key: "r", glyph: "↩", text: "", group: "reply", hidden: true },
      { id: "accept", label: "Accept & run", key: "a", glyph: "✓", text: "Go ahead.", group: "decision", hidden: false },
      { id: "custom-1", label: "Ask for tests", key: "t", glyph: "⚗", text: "Add tests.", group: "custom", hidden: false },
      { id: "custom-2", label: "Nitpick", key: "", glyph: "", text: "Minor nit: ", group: "custom", hidden: false },
    ]);
    // Only 2 non-empty groups ("decision" and "custom") -> 1 divider
    expect(menu.root.querySelectorAll("[data-divider]")).toHaveLength(1);
    expect(buttons().map((b) => b.dataset.id)).toEqual(["accept", "custom-1", "custom-2"]);
    expect(buttons().map((b) => b.getAttribute("aria-label"))).toEqual([
      "Accept & run (A)",
      "Ask for tests (T)",
      "Nitpick",
    ]);
    // Keyless & glyphless custom action omits .g and .k spans cleanly
    const nitBtn = buttons()[2];
    expect(nitBtn.querySelector(".g")).toBe(null);
    expect(nitBtn.querySelector(".k")).toBe(null);
    expect(nitBtn.textContent).toBe("Nitpick");

    nitBtn.click();
    expect(onAction).toHaveBeenCalledWith("custom-2");
  });
  it("005-R4: hasVisibleActions becomes false when all actions are hidden or deleted", () => {
    expect(menu.hasVisibleActions()).toBe(true);
    menu.setActions(QB.defaultActions().map((a) => ({ ...a, hidden: true })));
    expect(menu.hasVisibleActions()).toBe(false);
    expect(buttons()).toHaveLength(0);
    menu.setActions([]);
    expect(menu.hasVisibleActions()).toBe(false);
  });
});
