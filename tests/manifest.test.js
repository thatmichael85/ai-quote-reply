// @vitest-environment node
import { it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";

const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));

it("003-R3: requests no permissions and runs only on claude.ai and muse.ai", () => {
  expect(manifest).not.toHaveProperty("permissions");
  expect(manifest).not.toHaveProperty("host_permissions");
  expect(manifest).not.toHaveProperty("optional_permissions");
  expect(manifest).not.toHaveProperty("background");
  expect(manifest.content_scripts).toHaveLength(1);
  expect(manifest.content_scripts[0].matches).toEqual(["https://claude.ai/*", "https://muse.ai/*"]);
});

it("003-R6: display name is AI Quote Reply and description names both sites", () => {
  expect(manifest.name).toBe("AI Quote Reply");
  expect(manifest.description).toMatch(/claude\.ai/i);
  expect(manifest.description).toMatch(/muse\.ai/i);
});

it("003-R3: every listed script exists", () => {
  for (const f of manifest.content_scripts[0].js) {
    expect(existsSync(new URL(`../${f}`, import.meta.url)), f).toBe(true);
  }
});

it("versioning: manifest and package.json carry the same semver version", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
  expect(pkg.version).toBe(manifest.version);
});
