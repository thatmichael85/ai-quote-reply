import { describe, it, expect } from "vitest";
import "../src/core.js";

const QB = globalThis.QuoteBar;

describe("formatQuote", () => {
  it("001-R5: prefixes every line with > ", () => {
    expect(QB.formatQuote("a\nb")).toBe("> a\n> b");
  });
  it("001-R5: a blank line inside the selection becomes >", () => {
    expect(QB.formatQuote("a\n\nb")).toBe("> a\n>\n> b");
  });
  it("001-R5: trims leading/trailing blank lines and trailing spaces", () => {
    expect(QB.formatQuote("\n  \na  \n\n")).toBe("> a");
  });
  it("001-R5: collapses runs of 3+ newlines to one blank line", () => {
    expect(QB.formatQuote("a\n\n\n\nb")).toBe("> a\n>\n> b");
  });
  it("001-R5: normalises non-breaking spaces and CRLF", () => {
    expect(QB.formatQuote("a b\r\nc")).toBe("> a b\n> c");
  });
  it("RF1: a triple-click selection's trailing newline leaves no stray >", () => {
    expect(QB.formatQuote("Para text.\n")).toBe("> Para text.");
  });
  it("RF3: quoting a quote nests it", () => {
    expect(QB.formatQuote("> old")).toBe("> > old");
  });
  it("001-R5: keeps leading indentation of code lines", () => {
    expect(QB.formatQuote("if (x) {\n  y();\n}")).toBe("> if (x) {\n>   y();\n> }");
  });
});

describe("buildBlock and presets", () => {
  it("001-R5: Reply leaves the cursor on the line after a blank line", () => {
    expect(QB.buildBlock("reply", "x")).toBe("> x\n\n");
  });
  it("001-R5: Disagree keeps its trailing space so the reason follows 'because '", () => {
    expect(QB.buildBlock("disagree", "x")).toBe("> x\n\nI disagree with this because ");
  });
  it("001-R5: every action's preset text", () => {
    const texts = Object.fromEntries(Object.entries(QB.PRESETS).map(([k, v]) => [k, v.text]));
    expect(texts).toEqual({
      reply: "",
      explain: "Explain this in simpler terms.",
      eli5: "ELI5",
      accept: "I accept this.",
      reject: "I reject this.",
      disagree: "I disagree with this because ",
    });
  });
  it("001-R4: grouped order and keys", () => {
    expect(QB.MENU_GROUPS).toEqual([["reply"], ["explain", "eli5"], ["accept", "reject", "disagree"]]);
    expect(Object.values(QB.PRESETS).map((p) => p.key).join("")).toBe("re5axd");
  });
});

describe("insertionText", () => {
  it("001-R7: an empty (whitespace-only) draft is replaced", () => {
    expect(QB.insertionText("  \n", "B")).toEqual({ replaceAll: true, text: "B" });
  });
  it("001-R7: an existing draft gets the block after one blank line", () => {
    expect(QB.insertionText("hi", "B")).toEqual({ replaceAll: false, text: "\n\nB" });
  });
  it("001-R7: a draft already ending in a newline gets only the missing newline", () => {
    expect(QB.insertionText("hi\n", "B")).toEqual({ replaceAll: false, text: "\nB" });
  });
  it("001-R7: a draft ending in a blank line gets no extra newline", () => {
    expect(QB.insertionText("hi\n \n", "B")).toEqual({ replaceAll: false, text: "B" });
  });
});

describe("keyToCommand", () => {
  it("001-R9: each key maps to its action, case-insensitive", () => {
    expect(QB.keyToCommand({ key: "r" })).toBe("reply");
    expect(QB.keyToCommand({ key: "E" })).toBe("explain");
    expect(QB.keyToCommand({ key: "5" })).toBe("eli5");
    expect(QB.keyToCommand({ key: "a" })).toBe("accept");
    expect(QB.keyToCommand({ key: "X" })).toBe("reject");
    expect(QB.keyToCommand({ key: "d" })).toBe("disagree");
  });
  it("001-R9: Escape closes", () => {
    expect(QB.keyToCommand({ key: "Escape" })).toBe("close");
  });
  it("001-R9/RF5: modifier keys, IME composition and other keys do nothing", () => {
    expect(QB.keyToCommand({ key: "c", metaKey: true })).toBe(null);
    expect(QB.keyToCommand({ key: "a", ctrlKey: true })).toBe(null);
    expect(QB.keyToCommand({ key: "a", altKey: true })).toBe(null);
    expect(QB.keyToCommand({ key: "a", isComposing: true })).toBe(null);
    expect(QB.keyToCommand({ key: "q" })).toBe(null);
  });
  it("005-R5: custom action keys match case-insensitively while hidden and keyless actions do not fire", () => {
    const custom = [
      { id: "accept", label: "Accept", key: "a", glyph: "✓", text: "Hidden", group: "decision", hidden: true },
      { id: "next", label: "Next step", key: "n", glyph: "→", text: "Do next", group: "custom", hidden: false },
      { id: "nokey", label: "No key", key: "", glyph: "", text: "Clickable only", group: "custom", hidden: false },
    ];
    expect(QB.keyToCommand({ key: "a" }, custom)).toBe(null);
    expect(QB.keyToCommand({ key: "N" }, custom)).toBe("next");
    expect(QB.keyToCommand({ key: "" }, custom)).toBe(null);
    expect(QB.keyToCommand({ key: "Escape" }, custom)).toBe("close");
  });
});

describe("custom quick replies validation and storage parsing (spec 005)", () => {
  it("005-R1: defaultActions returns fresh mutable copies of the six defaults", () => {
    const a = QB.defaultActions();
    const b = QB.defaultActions();
    expect(a).toHaveLength(6);
    a[3].text = "Modified";
    expect(b[3].text).toBe("I accept this.");
  });

  it("005-R1: parseStoredConfig falls back to defaults on missing, wrong-version, or corrupt payloads", () => {
    expect(QB.parseStoredConfig(null)).toEqual({ actions: QB.defaultActions(), fromFallback: true });
    expect(QB.parseStoredConfig("corrupt")).toEqual({ actions: QB.defaultActions(), fromFallback: true });
    expect(QB.parseStoredConfig({ version: 99, actions: [] }).fromFallback).toBe(true);
    expect(QB.parseStoredConfig({ version: 1, actions: [{ id: "bad", label: "" }] }).fromFallback).toBe(true);
  });

  it("005-R1/R4: parseStoredConfig accepts a valid empty action list when all actions were deleted", () => {
    expect(QB.parseStoredConfig({ version: 1, actions: [] })).toEqual({ actions: [], fromFallback: false });
  });

  it("005-R2: buildBlock inserts custom multi-line and trailing-space reply text verbatim", () => {
    const actions = [
      {
        id: "accept",
        label: "Accept + Next",
        key: "a",
        glyph: "✓",
        text: "I accept this and then:\n1. Run tests\n2. Follow up with ",
        group: "decision",
        hidden: false,
      },
    ];
    expect(QB.buildBlock("accept", "Proposed plan\n", actions)).toBe(
      "> Proposed plan\n\nI accept this and then:\n1. Run tests\n2. Follow up with ",
    );
  });

  it("005-R8: validateActions rejects blank labels, multi-char/space keys, duplicate keys (even hidden), bad groups, and duplicate IDs", () => {
    expect(
      QB.validateActions([{ id: "c1", label: "   ", glyph: "", key: "k", text: "ok", group: "custom", hidden: false }]).ok,
    ).toBe(false);

    expect(
      QB.validateActions([{ id: "c1", label: "Two chars", glyph: "", key: "ab", text: "ok", group: "custom", hidden: false }]).ok,
    ).toBe(false);

    expect(
      QB.validateActions([{ id: "c1", label: "Space key", glyph: "", key: " ", text: "ok", group: "custom", hidden: false }]).ok,
    ).toBe(false);

    const dupHiddenKey = QB.validateActions([
      { id: "c1", label: "First", glyph: "", key: "k", text: "1", group: "custom", hidden: true },
      { id: "c2", label: "Second", glyph: "", key: "K", text: "2", group: "custom", hidden: false },
    ]);
    expect(dupHiddenKey.ok).toBe(false);
    expect(dupHiddenKey.errors[0].field).toBe("key");

    expect(
      QB.validateActions([{ id: "c1", label: "Bad group", glyph: "", key: "", text: "ok", group: "unknown", hidden: false }]).ok,
    ).toBe(false);

    expect(
      QB.validateActions([
        { id: "dup", label: "One", glyph: "", key: "1", text: "a", group: "custom", hidden: false },
        { id: "dup", label: "Two", glyph: "", key: "2", text: "b", group: "custom", hidden: false },
      ]).ok,
    ).toBe(false);
  });

  it("005-R2/R8: validateActions trims label and normalises key to lowercase while leaving reply text untouched", () => {
    const res = QB.validateActions([
      {
        id: "custom-1",
        label: "  Elaborate  ",
        glyph: " + ",
        key: "L",
        text: "  keep leading and trailing spaces  \nsecond line ",
        group: "custom",
        hidden: false,
      },
    ]);
    expect(res.ok).toBe(true);
    expect(res.actions[0]).toEqual({
      id: "custom-1",
      label: "Elaborate",
      glyph: "+",
      key: "l",
      text: "  keep leading and trailing spaces  \nsecond line ",
      group: "custom",
      hidden: false,
    });
  });
});

describe("isDarkColor", () => {
  it("001-R15: dark and light backgrounds are told apart", () => {
    expect(QB.isDarkColor("rgb(20, 20, 20)")).toBe(true);
    expect(QB.isDarkColor("rgb(250, 249, 245)")).toBe(false);
  });
  it("001-R15: a transparent background counts as light", () => {
    expect(QB.isDarkColor("rgba(0, 0, 0, 0)")).toBe(false);
  });
});
