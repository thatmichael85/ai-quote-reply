import { describe, it, expect, beforeEach, vi } from "vitest";
import "../src/core.js";
import "../src/page.js";

const QB = globalThis.QuoteBar;

const makeAdapter = (id, host, overrides = {}) => ({
  id,
  isSessionUrl: (href) => href.startsWith(`https://${host}/`),
  isInComposer: vi.fn(() => false),
  conversationFor: vi.fn((node) => node),
  composerFor: vi.fn(() => null),
  boundsFor: vi.fn(() => ({ top: 10, bottom: 200 })),
  insertAtEnd: vi.fn(async () => true),
  ...overrides,
});

beforeEach(() => {
  QB.clearSites();
});

describe("registerSite validation", () => {
  it("003-R7: rejects missing or malformed adapters", () => {
    expect(() => QB.registerSite(null)).toThrow(/object/);
    expect(() => QB.registerSite({ id: "" })).toThrow(/id/);
    for (const key of ["isSessionUrl", "isInComposer", "conversationFor", "composerFor", "boundsFor", "insertAtEnd"]) {
      const bad = makeAdapter("bad", "bad.test");
      delete bad[key];
      expect(() => QB.registerSite(bad)).toThrow(new RegExp(key));
    }
  });

  it("003-R7: registers valid adapters and replaces duplicates by id", () => {
    const a1 = makeAdapter("alpha", "a.test");
    const a2 = makeAdapter("alpha", "a2.test");
    QB.registerSite(a1);
    expect(QB.getRegisteredSites()).toHaveLength(1);
    QB.registerSite(a2);
    expect(QB.getRegisteredSites()).toHaveLength(1);
    expect(QB.getSite("alpha")).toBe(a2);
  });
});

describe("dispatch", () => {
  it("003-R4: dispatches isSessionUrl and activeSite to the matching adapter", () => {
    const a = makeAdapter("alpha", "alpha.example");
    const b = makeAdapter("beta", "beta.example");
    QB.registerSite(a);
    QB.registerSite(b);
    expect(QB.activeSite("https://alpha.example/chat/1")?.id).toBe("alpha");
    expect(QB.activeSite("https://beta.example/thread/2")?.id).toBe("beta");
    expect(QB.activeSite("https://other.example/")).toBe(null);
    expect(QB.isSessionUrl("https://beta.example/")).toBe(true);
    expect(QB.isSessionUrl("https://other.example/")).toBe(false);
  });

  it("003-R4: returns safe defaults when no adapter matches the current URL", async () => {
    QB.registerSite(makeAdapter("alpha", "alpha.example"));
    const div = document.createElement("div");
    div.getBoundingClientRect = () => ({ top: 5, bottom: 50 });
    expect(QB.conversationFor(div)).toBe(null);
    expect(QB.composerFor(div)).toBe(null);
    expect(QB.isInComposer(div)).toBe(false);
    expect(QB.boundsFor(div)).toEqual({ top: 5, bottom: 50 });
    expect(await QB.insertAtEnd(div, "> hi")).toBe(false);
  });
});
