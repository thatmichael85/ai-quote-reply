import { describe, it, expect, vi } from "vitest";
import "../src/core.js";
import "../src/storage.js";
import { createFakeChromeStorage } from "./helpers.js";

const QB = globalThis.QuoteBar;

describe("chrome.storage.local persistence (spec 005)", () => {
  it("005-R1: falls back to fresh defaults when storage is empty, unavailable, corrupt, or throws", async () => {
    const empty = createFakeChromeStorage();
    expect(await QB.loadQuickReplies(empty.chrome)).toEqual(QB.defaultActions());

    expect(await QB.loadQuickReplies(undefined)).toEqual(QB.defaultActions());

    const corrupt = createFakeChromeStorage({ quickReplies: { version: 1, actions: "not-an-array" } });
    expect(await QB.loadQuickReplies(corrupt.chrome)).toEqual(QB.defaultActions());

    const throwing = {
      storage: {
        local: {
          get() {
            return Promise.reject(new Error("disk error"));
          },
        },
      },
    };
    expect(await QB.loadQuickReplies(throwing)).toEqual(QB.defaultActions());
  });

  it("005-R1: supports callback-style chrome.storage.local implementations", async () => {
    const custom = QB.defaultActions();
    custom[3].text = "I accept this callback.";
    const cbChrome = {
      storage: {
        local: {
          get(_key, cb) {
            cb({ quickReplies: { version: 1, actions: custom } });
          },
        },
      },
    };
    const loaded = await QB.loadQuickReplies(cbChrome);
    expect(loaded[3].text).toBe("I accept this callback.");
  });

  it("005-R8/R9: validates before saving and never overwrites valid stored settings on invalid input", async () => {
    const env = createFakeChromeStorage();
    const valid = QB.defaultActions();
    valid[3].text = "I accept this and then run tests.";
    const firstSave = await QB.saveQuickReplies(valid, env.chrome);
    expect(firstSave.ok).toBe(true);

    const invalid = QB.defaultActions();
    invalid[0].label = "   ";
    const badSave = await QB.saveQuickReplies(invalid, env.chrome);
    expect(badSave.ok).toBe(false);
    expect(badSave.errors[0].field).toBe("label");

    // Previous valid data remains intact in storage
    const afterBad = await QB.loadQuickReplies(env.chrome);
    expect(afterBad[3].text).toBe("I accept this and then run tests.");
  });

  it("005-R7/R9: subscribeQuickReplies fires on local quickReplies updates, ignores other areas/keys, and unsubscribes", async () => {
    const env = createFakeChromeStorage();
    const onChange = vi.fn();
    const unsub = QB.subscribeQuickReplies(onChange, env.chrome);

    // Unrelated key in local storage is ignored
    await env.chrome.storage.local.set({ otherKey: 123 });
    expect(onChange).not.toHaveBeenCalled();

    // Non-local area event is ignored
    for (const fn of env.listeners) {
      fn({ quickReplies: { newValue: { version: 1, actions: [] } } }, "sync");
    }
    expect(onChange).not.toHaveBeenCalled();

    // Valid quickReplies save notifies subscribers
    const updated = QB.defaultActions();
    updated[3].text = "Updated live!";
    await QB.saveQuickReplies(updated, env.chrome);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].find((a) => a.id === "accept").text).toBe("Updated live!");

    // Reset restores defaults and notifies subscribers
    await QB.resetQuickReplies(env.chrome);
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange.mock.calls[1][0].find((a) => a.id === "accept").text).toBe("I accept this.");

    unsub();
    expect(env.listeners.size).toBe(0);
  });
});
