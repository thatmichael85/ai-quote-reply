---
id: "005"
title: "User-customizable quick replies"
description: "Users can edit, hide, delete, reorder, reset, and add custom quick replies via an options page persisted in chrome.storage.local"
status: active
date: 2026-12-20
supersedes: ["001-R4", "001-R5", "001-R9", "003-R3"]
scope: []
---

# 005: User-customizable quick replies

## Part 1: Summary (for humans)

**What and why.** Until now, the six quote actions and their reply text were hardcoded. Michael wants users to be able to add their own quick replies and change what any action inserts — for example, editing **Accept** from `"I accept this."` to `"I accept this and then do the next step."` or adding a multi-line custom template. This spec supersedes `001-R4`, `001-R5`, and `001-R9` (so menu rows, preset text, and shortcut keys come from the user's saved list instead of hardcoded tables) and `003-R3` (to allow the `"storage"` permission, an options page, a toolbar icon, and a tiny background script that opens the options page when the icon is clicked).

**What you get.**
- A single **Options page** (`open_in_tab: true`), opened either from `chrome://extensions` → Extension options or by clicking the extension's toolbar icon.
- A unified editable list seeded with the six defaults in their existing three groups (**Reply** · **Explain, ELI5** · **Accept, Reject, Disagree**), with a **Custom** group below for newly added replies.
- Edit any action's **label**, **symbol**, **shortcut key** (optional single character), **group**, and **reply text** (multi-line supported; trailing spaces and line breaks are preserved).
- **Add** new custom quick replies, **hide/show** any action, **reorder** actions within their group, **delete** any action, and **Reset to defaults** (with an inline confirmation step).
- Saved in `chrome.storage.local` (stays on this browser profile; works reliably for an unpacked extension with no manifest key needed). Selected conversation text is never stored and no network requests are made.
- Open `claude.ai` and `muse.ai` tabs update immediately when you save changes — no page reload needed.

**Not included.**
- Syncing quick replies across machines (`chrome.storage.sync`), import/export JSON, or cloud backup.
- Dynamic template variables/placeholders (e.g. `{{date}}`, cursor placement markers inside the middle of a reply).
- Changing site adapters (`src/sites/claude.js`, `src/sites/muse.js`), Markdown quote formatting rules, placement rules, or the never-auto-send rule (`001-R8`).
- A separate toolbar popup editor (one UI only).

---

## Part 2: Detail (for agents)

### Requirements
| ID | Requirement (WHEN …, the system MUST/SHOULD/MAY …) | Verified by |
|---|---|---|
| 005-R1 | The extension MUST store the user's quick-reply configuration in `chrome.storage.local` under a single key (`quickReplies`: `{ version: 1, actions: Action[] }`). Each `Action` has `{ id, label, glyph, key, text, group, hidden }`. When storage is empty, unavailable, or contains invalid/corrupt data, the system MUST fall back to a fresh copy of the six default actions from spec `001` in groups `"reply"`, `"explain"`, and `"decision"`. | Unit tests (normalisation & fallback) + content test |
| 005-R2 | Quote formatting MUST keep every rule of `001-R5` (`> ` prefix, blank lines as `>`, trimmed leading/trailing blank lines, collapsed blank runs, trailing spaces trimmed on quoted lines, NBSP normalised). For the reply text inserted after `> quote\n\n`, the system MUST use the chosen action's exact `text` value **verbatim**, preserving trailing spaces and internal/trailing newlines (e.g. `"I disagree with this because "` and multi-line replies). | Unit tests (`formatQuote`, `buildBlock`) |
| 005-R3 | WHEN rendering the quote menu, the system MUST show only non-hidden actions (`hidden !== true`), ordered by group (`"reply"`, `"explain"`, `"decision"`, `"custom"`) and then by their order within the group. Dividers MUST appear only between non-empty groups. Each row MUST display the action's symbol (if any), label, and uppercase shortcut key badge (omitted if `key` is `""`), with `aria-label` set to `"${label} (${KEY})"` when a key is present or `"${label}"` when keyless. Built-in IDs `accept` and `reject`/`disagree` keep their green/red glyph accent; other actions use the normal theme foreground colour. | Unit tests (`menu.test.js`) |
| 005-R4 | WHEN zero visible actions remain (all hidden or deleted), selecting conversation text MUST NOT open the quote menu. | Unit test (`content.test.js`) |
| 005-R5 | WHILE the menu is open and focus is not in the message box, pressing a single key (case-insensitive) matching any **visible** action's `key` MUST run that action, and `Escape` MUST close the menu and clear the selection. Keys with Cmd, Ctrl, or Alt held, or during IME composition, MUST be ignored. Actions with `key === ""` MUST still be clickable in the menu and have no keyboard trigger. | Unit tests (`core.test.js`, `content.test.js`) |
| 005-R6 | The extension MUST provide a single management UI as an options page (`options_ui: { page: "src/options.html", open_in_tab: true }`). Clicking the extension's toolbar icon MUST open that options page tab directly via a minimal `background.service_worker` whose only responsibility is calling `chrome.runtime.openOptionsPage()` on `chrome.action.onClicked`. | Manifest test + manual check |
| 005-R7 | On the options page, users MUST be able to: (a) edit any action's `label`, `glyph`, `key`, `group` (`reply` / `explain` / `decision` / `custom`), and `text` (multi-line `<textarea>`); (b) add a new custom quick reply (defaulting to group `"custom"`); (c) hide or unhide any action; (d) reorder actions within their group (Move up / Move down); (e) delete any action (including defaults); and (f) reset all actions to the six defaults after an in-page confirmation step (no native `confirm()` dialog). | Options page integration / E2E tests |
| 005-R8 | Validation before saving an action list MUST reject: (a) blank `label` (after trimming); (b) `key` longer than 1 character or whitespace; (c) duplicate non-empty `key` across actions (case-insensitive); (d) unknown `group` value; and (e) invalid/duplicate `id`. Validations MUST surface a clear error message in the options UI and MUST NOT overwrite previously saved valid settings. | Unit tests (validator) + options page test |
| 005-R9 | Saving valid changes in the options page MUST persist them to `chrome.storage.local` and show a brief confirmation status (e.g. `"Saved"`). Already-open supported chat tabs MUST subscribe to `chrome.storage.onChanged` (area `"local"`, key `"quickReplies"`) and immediately rebuild their menu and key map without requiring a page reload. | Content script test + E2E test |
| 005-R10 | The options page MUST respect the user's light/dark preference (`prefers-color-scheme`), provide accessible form labels and keyboard focus states, clearly show a note or preview indicating that trailing spaces and line breaks in reply text are preserved, and share validation/default logic with the content script (no duplicated preset tables). | Code review + options page test |
| 005-R11 | `manifest.json` MUST request only `permissions: ["storage"]` (no `host_permissions`, no `optional_permissions`), keep `content_scripts[0].matches` restricted to `https://claude.ai/*` and `https://muse.ai/*`, declare `options_ui`, `action`, and the minimal `background.service_worker` from `005-R6`. The extension MUST NOT make network requests or store selected conversation text anywhere. | Manifest test (`tests/manifest.test.js`) |
| 005-R12 | When implementation ships, bump `version` in both `manifest.json` and `package.json` from `0.3.0` to `0.4.0`. | Manifest test |

### Decisions
| ID | Decision | Decided by | Why / rejected alternatives |
|---|---|---|---|
| 005-D1 | Use `chrome.storage.local` instead of `chrome.storage.sync`. | Michael | Extension is unpacked (not on Chrome Web Store). Without a pinned manifest `key`, unpacked extension IDs vary by folder path across machines, so `sync` wouldn't sync anyway; `local` has no quota surprises and needs no manifest key. |
| 005-D2 | One clean UI: full options page (`options_ui` with `open_in_tab: true`) opened from both Chrome's extension settings and clicking the toolbar icon (`background.service_worker` calling `openOptionsPage()`). | Michael | Avoids maintaining two UIs (popup + options page) and gives comfortable space for multi-line reply templates. Background service worker is ~3 lines and avoids any blank popup window flash. Rejected: compact toolbar popup editor, or popup redirect page. |
| 005-D3 | Unified editable action list seeded with the six defaults (edit, hide, delete, reorder any action, plus Reset to defaults). | Michael | Cleaner than maintaining two separate special-case lists ("locked built-ins" vs "custom") and lets users customise or remove defaults like Accept directly. |
| 005-D4 | Keep the three default groups (`reply`, `explain`, `decision`) and put new custom replies in a `"custom"` group below; allow picking an action's group and reordering within a group. | Michael | Preserves the familiar grouped layout from `001` while letting custom actions sit cleanly in their own section (or join an existing group if the user wants). Empty groups omit dividers automatically. |
| 005-D5 | Enforcing shortcut key uniqueness across all actions (including hidden ones), case-insensitive. | Agent | Prevents surprising key collisions when unhiding an action later. Users can clear a hidden action's key if they want to reuse it. |
| 005-D6 | Keep `src/sites/claude.js` and `src/sites/muse.js` untouched; put shared defaults/validation/normalisation in `src/core.js` and Chrome storage helpers in `src/storage.js` (loaded before `src/content.js` and `src/options.js`). | Agent | Follows the repository's site-agnostic core architecture (`003-R4`) and keeps pure logic testable in Node without Chrome APIs. |

### Constraints
- Plain JavaScript, no build step for the extension, no `node_modules` shipped, Vitest + jsdom for unit/integration tests.
- Never bypass `001-R8` (never send messages) or store selected conversation text.
- Options page and quote menu must work cleanly in both light and dark themes.
- E2E verification should test the complete flow (customise an existing default like Accept, add a custom multi-line quick reply, persist to storage, verify live update and exact inserted quote + reply text, hide/delete, reset to defaults).

### Out of scope
- `chrome.storage.sync`, pinned manifest `key`, JSON import/export.
- Template placeholders or mid-text cursor marker tokens.
- Modifying `src/sites/*`, quote formatting rules, placement logic, or adding new AI sites.
- Publishing to the Chrome Web Store.

### Open questions
- None.
