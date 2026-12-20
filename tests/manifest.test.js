// @vitest-environment node
import { it, expect, vi } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import vm from "node:vm";

const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

it("005-R11: requests only storage permission and runs content scripts only on claude.ai and muse.ai", () => {
  expect(manifest.permissions).toEqual(["storage"]);
  expect(manifest).not.toHaveProperty("host_permissions");
  expect(manifest).not.toHaveProperty("optional_permissions");
  expect(manifest.content_scripts).toHaveLength(1);
  expect(manifest.content_scripts[0].matches).toEqual(["https://claude.ai/*", "https://muse.ai/*"]);
});

it("003-R6: display name is AI Quote Reply and description names both sites", () => {
  expect(manifest.name).toBe("AI Quote Reply");
  expect(manifest.description).toMatch(/claude\.ai/i);
  expect(manifest.description).toMatch(/muse\.ai/i);
});

it("005-R6/R11: declares options_ui in a tab, toolbar action, background worker, and all referenced files exist", () => {
  expect(manifest.options_ui).toEqual({ page: "src/options.html", open_in_tab: true });
  expect(manifest.action).toBeTruthy();
  expect(manifest.action).not.toHaveProperty("default_popup");
  expect(manifest.background).toEqual({ service_worker: "src/background.js" });

  const files = [
    ...manifest.content_scripts[0].js,
    manifest.options_ui.page,
    manifest.background.service_worker,
    "src/options.css",
    "src/options.js",
  ];
  for (const f of files) {
    expect(existsSync(new URL(`../${f}`, import.meta.url)), f).toBe(true);
  }

  // MV3 CSP check: options.html must not contain inline executable script code.
  const optionsHtml = readFileSync(new URL("../src/options.html", import.meta.url), "utf8");
  const scriptTags = [...optionsHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  expect(scriptTags.length).toBeGreaterThan(0);
  for (const [, attrs, body] of scriptTags) {
    expect(attrs).toMatch(/\bsrc=/i);
    expect(body.trim()).toBe("");
  }
});

it("005-R6: clicking the toolbar action opens the options page via background service worker", () => {
  const listeners = [];
  const openOptionsPage = vi.fn();
  const bgSource = readFileSync(new URL("../src/background.js", import.meta.url), "utf8");
  vm.runInNewContext(bgSource, {
    chrome: {
      action: { onClicked: { addListener: (fn) => listeners.push(fn) } },
      runtime: { openOptionsPage },
    },
  });
  expect(listeners).toHaveLength(1);
  listeners[0]();
  expect(openOptionsPage).toHaveBeenCalledTimes(1);
});

it("005-R12: manifest and package.json carry matching semver version 0.4.0", () => {
  expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
  expect(pkg.version).toBe(manifest.version);
  expect(manifest.version).toBe("0.4.0");
});
