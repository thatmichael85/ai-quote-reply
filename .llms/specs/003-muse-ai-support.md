---
id: "003"
title: "Multi-site support starting with muse.ai"
description: "Quote menu works on claude.ai and muse.ai via a pluggable per-site adapter registry; renamed to AI Quote Reply"
status: active
date: 2026-12-20
supersedes: ["001-R16", "001-R17", "002-R1", "002-R4"]
scope: []
---

# 003: Multi-site support starting with muse.ai

## Part 1: Summary (for humans)

**What and why.** Michael wants the same highlight-to-quote workflow on `muse.ai` (Muffin), where the built-in menu only appears as a message-level popover with a single Reply action and does not support queueing multiple quotes into one message. Because the extension is no longer Claude-only, its display name should also stop referring only to Claude. This spec supersedes `001-R16` (to allow `https://muse.ai/*` alongside `https://claude.ai/*`), `001-R17` and `002-R4` (to use one isolated adapter module per site instead of putting every site in one file), and `002-R1` (to add `muse.ai` chat and thread URLs).

**What you get.**
- Highlight text in a `muse.ai` main chat (`/`) or side chat thread (`/thread/<id>`) and the same vertical quote menu appears with the same six actions and keys (R, E, 5, A, X, D; Esc closes).
- Multiple selections can be quoted one after another into the same draft in `muse.ai`'s message box without sending.
- Each supported site's DOM selectors and insertion logic live in their own self-registering adapter module (`src/sites/claude.js`, `src/sites/muse.js`), dispatched by a small registry/router (`src/page.js`).
- A documented adapter contract (`registerSite`) and shared editor helpers make adding another AI frontend a single new file plus its `manifest.json` entry and tests.
- The extension's display name is updated to **AI Quote Reply** while keeping the repository/folder name unchanged for now.
- `claude.ai` chat and `claude.ai/code` session pages work exactly as before.

**Not included.**
- Renaming the git repository or local folder (`claude-quote-bar`).
- Customizing or suppressing `muse.ai`'s own right-click / message-level menu.
- Other AI chat sites (ChatGPT, Gemini, etc.) — the adapter layout makes them straightforward to add in later specs.
- Changing the six preset actions, keys, or quote formatting rules.

---

## Part 2: Detail (for agents)

### Requirements
| ID | Requirement (WHEN …, the system MUST/SHOULD/MAY …) | Verified by |
|---|---|---|
| 003-R1 | The extension MUST act on `claude.ai/code` session pages (`001-R2`), `claude.ai/chat/<uuid>` pages (`002-R1`), `muse.ai` main chat (`https://muse.ai/`), and `muse.ai` thread pages (`https://muse.ai/thread/<uuid>`). It MUST NOT act on other paths of `claude.ai` or `muse.ai`, or any other site. URL checks MUST be re-evaluated on in-app navigation. | Unit test (URL matcher for both sites) |
| 003-R2 | On supported `muse.ai` pages, every behaviour requirement of spec 001 applies (`001-R1`, `001-R3`..`001-R15`): selection inside the conversation shows the menu, selections in the composer or outside the conversation do not, quotes are formatted with `> ` and appended after any existing draft, cursor ends at the end, nothing is ever sent, clipboard fallback runs if the composer cannot be found, and theme matches the page (`002-R5`). | Unit tests on a `muse.ai` fixture + manual check on live page |
| 003-R3 | The manifest MUST request no permissions beyond running its content script on `https://claude.ai/*` and `https://muse.ai/*`. The extension MUST NOT make network requests or store selected text anywhere. | Manifest test (`tests/manifest.test.js`) |
| 003-R4 | Page-structure knowledge MUST be isolated to one self-registering adapter module per supported site under `src/sites/` (`src/sites/claude.js` for `claude.ai`, `src/sites/muse.js` for `muse.ai`). A small registry/router module (`src/page.js`) MUST provide `QuoteBar.registerSite(adapter)`, shared editor helpers (e.g. React-safe textarea insertion), and dispatch `QuoteBar`'s page methods to the matching adapter based on `location.href`. `src/core.js`, `src/placement.js`, `src/menu.js`, and `src/content.js` MUST stay site-agnostic. | Code review + unit tests |
| 003-R5 | On `muse.ai`, inserting into the composer (`<textarea>`) MUST use the native `HTMLTextAreaElement.prototype.value` setter and dispatch a bubbling `input` event so React picks up the change, then focus the textarea and place the caret at the end. | Unit test on `muse.ai` fixture + manual check on live page |
| 003-R6 | The extension's `manifest.json` `name` MUST be `"AI Quote Reply"`, and `description` MUST reflect support for both `claude.ai` and `muse.ai`. Version bumps from `0.2.0` to `0.3.0` in both `manifest.json` and `package.json`. | Manifest test + code review |
| 003-R7 | `QuoteBar.registerSite(adapter)` MUST validate that every adapter provides the required contract fields (`id`, `isSessionUrl`, `conversationFor`, `composerFor`, `boundsFor`, `isInComposer`, `insertAtEnd`) and `README.md` MUST document the contract and steps to add a new AI frontend. | Unit test (registry validation & dispatch) + README review |

### Decisions
| ID | Decision | Decided by | Why / rejected alternatives |
|---|---|---|---|
| 003-D1 | Add `muse.ai` support using the same six actions, keys, formatting, and below-by-default menu placement as `claude.ai`. | Michael | He asked for the quote bar to work on `muse.ai` so he can highlight text and queue multiple replies at once. |
| 003-D2 | Use a pluggable adapter registry (`src/page.js` with `QuoteBar.registerSite`) and place one self-registering adapter per site under `src/sites/` (`claude.js`, `muse.js`). Put shared DOM insertion helpers (like React-safe `<textarea>` insertion) in `src/page.js`. | Michael + Agent | Michael asked to make it extensible for other AI frontends. Adding a new site takes one file under `src/sites/`, a `manifest.json` entry, and tests—no changes to core/menu/content wiring. Rejected: hardcoding URL checks in `src/page.js`. |
| 003-D3 | Include both `muse.ai` main chat (`/`) and thread pages (`/thread/<uuid>`), gated by the presence of `[role="log"][aria-label="Chat messages"][data-hatch-chat-column="true"]`. | Agent | Sidebar links main chat to `/` and side chats to `/thread/<uuid>`. Gating on the chat column selector ensures non-chat views on `/` won't trigger the menu. |
| 003-D4 | Display name `"AI Quote Reply"`. Keep repo/folder name `claude-quote-bar` for now. | Michael | Michael chose `"AI Quote Reply"`. Repo rename stays out of scope to avoid breaking the local unpacked extension path or git remote. |

### Constraints
- Same as 001: plain JavaScript, no build step for the extension, no `node_modules` shipped, Vitest + jsdom for tests.
- `muse.ai`'s DOM structure is not a public API and can change without notice; hence `003-R4`.
- `evaluate` via `chrome-agent-bridge` returned `null` on `muse.ai`; DOM hooks below were verified via `get_html` and a screenshot on 2026-12-20. Live insertion behaviour will be verified manually after implementation.

### Out of scope
- Renaming the GitHub repo or local working directory.
- Adding sites other than `claude.ai` and `muse.ai`.
- Modifying or hiding `muse.ai`'s built-in message-level popover.

### Open questions
- **OQ1 (manual check on live `muse.ai` page):** After implementation, verify that React updates its draft state, the send button enables, and the `<textarea>` auto-resizes when a quote is inserted.
- **OQ2 (live `muse.ai` theme check):** Verify dark-mode background color detection on `muse.ai` (light mode uses `<html class="light">` and `--chat-background: #F9EDEC`).

**Answers (read from live `muse.ai` page, 2026-12-20):**
- Thread URL: `https://muse.ai/thread/<uuid>` (e.g. `2ae56f45-d3ac-45a3-bc32-42401c6bef99`). Main chat link in sidebar: `href="/"`.
- Message list: `div[role="log"][aria-label="Chat messages"][data-hatch-chat-column="true"]` with `[data-message-item="true"]` rows (`data-message-role="assistant"|"user"`). Off-screen messages are virtualised with `opacity-0` placeholder divs and `sr-only` text surrogates.
- Message box: plain `<textarea dir="auto" data-hatch-composer-prehydration-input="true" rows="1" aria-label="Message" placeholder="Message">`.
- Theme: `<html>` carries `class="light"` (with `dark:invert` utility classes indicating `dark` class in dark mode) and CSS variable `--chat-background: #F9EDEC`.
