# Plan: Spec 003 — Multi-site support (`muse.ai`), adapter registry, and rename to AI Quote Reply

**Spec:** `.llms/specs/003-muse-ai-support.md` (currently `draft` — set `status: active` before code edits).
**Branch:** `muse-ai-support`.

## Steps

1. **Activate spec `003`**
   - Update `status: draft` → `status: active` in `.llms/specs/003-muse-ai-support.md` and commit alone (`docs(spec): 003 active (approved by Michael)`).

2. **Build the pluggable adapter registry (`src/page.js`)**
   - Expose `QuoteBar.registerSite(adapter)` validating required fields:
     `id`, `isSessionUrl`, `conversationFor`, `composerFor`, `boundsFor`, `isInComposer`, `insertAtEnd`.
   - Expose shared helpers on `QuoteBar.pageHelpers` (starting with `insertIntoTextarea(el, block)` using the native `HTMLTextAreaElement.prototype.value` setter + bubbling `input` event + caret placement, plus `elementOf` / `readComposerText`).
   - Dispatch `QuoteBar.isSessionUrl`, `conversationFor`, `composerFor`, `boundsFor`, `isInComposer`, `insertAtEnd`, `readComposerText` to the adapter matching the current URL (checked dynamically on each call so in-app SPA navigation works).

3. **Move `claude.ai` adapter to `src/sites/claude.js`**
   - Move existing `src/claudePage.js` logic into `src/sites/claude.js`, calling `QuoteBar.registerSite({ id: "claude", ... })`.
   - Reuse the shared textarea helper from `src/page.js`.
   - Remove `src/claudePage.js` so there is no duplicate copy.

4. **Add `muse.ai` adapter (`src/sites/muse.js`)**
   - `isSessionUrl(href)`: matches `https://muse.ai/` (main chat) and `https://muse.ai/thread/<uuid>` (with optional query/hash).
   - Conversation selector: `[role="log"][aria-label="Chat messages"][data-hatch-chat-column="true"]`.
   - Composer selector: `textarea[data-hatch-composer-prehydration-input="true"]` (fallback: `textarea[aria-label="Message"]`).
   - `boundsFor(conv)`: uses the nearest scrollable ancestor (`overflow-y: auto|scroll`) if present, clamping bottom above the composer container so the menu never covers the textarea.
   - `insertAtEnd(el, block)`: uses shared React-safe `insertIntoTextarea(el, block)`.

5. **Update `manifest.json`, `package.json`, `README.md`, and `.llms/AGENTS.md`**
   - `manifest.json`: `name: "AI Quote Reply"`, `version: "0.3.0"`, updated `description`, `matches: ["https://claude.ai/*", "https://muse.ai/*"]`, script order: `src/core.js`, `src/placement.js`, `src/page.js`, `src/sites/claude.js`, `src/sites/muse.js`, `src/menu.js`, `src/content.js`.
   - `package.json`: `version: "0.3.0"`.
   - `README.md`: update name/description and add an **"Adding a new AI site"** section documenting the `QuoteBar.registerSite` contract, required fields, shared helpers, `manifest.json` registration, and test expectations.
   - `.llms/AGENTS.md`: note the new adapter layout (`src/page.js` + `src/sites/*.js`).

6. **Tests & E2E screenshot verification**
   - Unit tests:
     - `tests/page.test.js`: registry validation, multi-site dispatch, unknown URL handling.
     - `tests/muse.test.js` + `tests/fixtures/muse.html`: `003-R1`, `003-R2`, `003-R5` (URL matcher, selection inside/outside chat column, composer exclusion, React-safe textarea insertion, multi-quote append, clipboard fallback).
     - Update `tests/manifest.test.js` for `003-R3` and `003-R6` (name, dual host matches, version match, script list).
     - Update existing `claudePage.test.js` / `chat.test.js` / `content.test.js` imports to load `src/page.js` + `src/sites/claude.js` and keep all existing 90 tests passing.
   - Run full Vitest suite (`npm test`).
   - Run headless Chromium (via installed Chrome / Playwright Chromium) loading the real extension scripts against a stand-in `muse.ai` page (`tests/fixtures/muse.html`) and capture screenshots showing:
     1. Highlighted text with the quote menu open on the `muse.ai` fixture.
     2. First action (`Explain`) inserted into the `<textarea>`.
     3. Second highlight + action (`Disagree`) appended cleanly after the first quote in the same draft.
   - Note: live `muse.ai` itself requires a login and blocks `evaluate`, so we'll verify against the fixture in Chromium and you can do a quick reload check on the live tab (checking React state / send button / auto-resize / dark mode).

7. **Commit, review PR, and finish**
   - Review staged diff and run pre-commit hooks.
   - Open PR on GitHub for your review before merging.
