"use strict";
// Persistence helpers wrapping chrome.storage.local for quick-reply definitions (spec 005).
// Selected conversation text is never stored anywhere (005-R11).
(() => {
  const QB = (globalThis.QuoteBar ??= {});

  function callStorageGet(chromeApi, key) {
    const local = chromeApi?.storage?.local;
    if (!local || typeof local.get !== "function") return Promise.resolve(null);
    return new Promise((resolve, reject) => {
      let settled = false;
      const done = (val) => {
        if (!settled) {
          settled = true;
          resolve(val);
        }
      };
      const fail = (err) => {
        if (!settled) {
          settled = true;
          reject(err);
        }
      };
      try {
        const ret = local.get(key, (items) => {
          const err = chromeApi?.runtime?.lastError;
          if (err) fail(err);
          else done(items);
        });
        if (ret && typeof ret.then === "function") ret.then(done, fail);
      } catch (e) {
        fail(e);
      }
    });
  }

  function callStorageSet(chromeApi, payload) {
    const local = chromeApi?.storage?.local;
    if (!local || typeof local.set !== "function") {
      return Promise.reject(new Error("chrome.storage.local is unavailable."));
    }
    return new Promise((resolve, reject) => {
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      const fail = (err) => {
        if (!settled) {
          settled = true;
          reject(err);
        }
      };
      try {
        const ret = local.set(payload, () => {
          const err = chromeApi?.runtime?.lastError;
          if (err) fail(err);
          else done();
        });
        if (ret && typeof ret.then === "function") ret.then(done, fail);
      } catch (e) {
        fail(e);
      }
    });
  }

  // 005-R1: loads saved actions or falls back to a fresh copy of the six defaults.
  QB.loadQuickReplies = async (chromeApi = globalThis.chrome) => {
    try {
      const items = await callStorageGet(chromeApi, QB.STORAGE_KEY);
      if (!items || typeof items !== "object") return QB.defaultActions();
      return QB.parseStoredConfig(items[QB.STORAGE_KEY]).actions;
    } catch {
      return QB.defaultActions();
    }
  };

  // 005-R8, 005-R9: validates before writing; never overwrites valid storage on validation failure.
  QB.saveQuickReplies = async (actions, chromeApi = globalThis.chrome) => {
    const check = QB.validateActions(actions);
    if (!check.ok) return { ok: false, errors: check.errors, actions: null };
    try {
      await callStorageSet(chromeApi, {
        [QB.STORAGE_KEY]: { version: QB.STORAGE_VERSION, actions: check.actions },
      });
      return { ok: true, errors: [], actions: check.actions };
    } catch (err) {
      return {
        ok: false,
        errors: [
          {
            index: -1,
            id: null,
            field: "storage",
            message: err?.message || "Failed to save quick replies to browser storage.",
          },
        ],
        actions: null,
      };
    }
  };

  // 005-R7(f): writes fresh defaults back to storage so open tabs also receive onChanged.
  QB.resetQuickReplies = async (chromeApi = globalThis.chrome) =>
    QB.saveQuickReplies(QB.defaultActions(), chromeApi);

  // 005-R9: subscribes to live quickReplies changes in chrome.storage.local; returns unsubscribe fn.
  QB.subscribeQuickReplies = (onChange, chromeApi = globalThis.chrome) => {
    const onChanged = chromeApi?.storage?.onChanged;
    if (!onChanged || typeof onChanged.addListener !== "function") return () => {};
    const listener = (changes, areaName) => {
      if (areaName !== "local" || !changes || !(QB.STORAGE_KEY in changes)) return;
      const parsed = QB.parseStoredConfig(changes[QB.STORAGE_KEY]?.newValue);
      onChange(parsed.actions);
    };
    onChanged.addListener(listener);
    return () => {
      if (typeof onChanged.removeListener === "function") onChanged.removeListener(listener);
    };
  };
})();
