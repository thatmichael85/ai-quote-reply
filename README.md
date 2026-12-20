# AI Quote Reply

A personal Chrome extension for AI chat apps — currently **claude.ai** (`claude.ai/chat/…` and
`claude.ai/code/session_…`) and **muse.ai** (main chat `/` and `/thread/…`). Highlight any text in
the conversation and a small menu appears. Pick an action and the text is quoted into the message
box with a preset line under it, cursor ready to type. Highlight more snippets to queue multiple
quotes in the same draft. Nothing is ever sent for you.

![Highlight a sentence, click Explain; highlight another, press A: both quotes land in the message box](docs/screenshots/demo.gif)

<sub>The real extension on a stand-in chat page (recorded with Playwright, since claude.ai itself needs a login).</sub>

![Multi-quote flow on a live muse.ai side chat](docs/screenshots/muse-demo.gif)

<sub>AI Quote Reply v0.3.0 on a live muse.ai side chat (other sidebar rows and cursor label redacted).</sub>

> **Not published to the Chrome Web Store.** This extension is installed unpacked directly from this repository (see [Install](#install)).

| Action | Key | Text under the quote |
|---|---|---|
| Reply | R | *(nothing)* |
| Explain | E | Explain this in simpler terms. |
| ELI5 | 5 | ELI5 |
| Accept | A | I accept this. |
| Reject | X | I reject this. |
| Disagree | D | I disagree with this because … |

Esc closes the menu. Behaviour is defined in [`.llms/specs/001-quote-bar.md`](.llms/specs/001-quote-bar.md),
[`.llms/specs/002-chat-pages.md`](.llms/specs/002-chat-pages.md), and
[`.llms/specs/003-muse-ai-support.md`](.llms/specs/003-muse-ai-support.md).

## How it looks

### claude.ai

**Highlight text and the menu appears.** It matches the page's theme.

| Light | Dark |
|---|---|
| ![Menu under a highlighted sentence, light theme](docs/screenshots/1-menu-light.png) | ![Menu under a highlighted sentence, dark theme](docs/screenshots/1-menu-dark.png) |

**Pick an action (here Disagree, key D).** The text is quoted into the message box with the preset
line under it, and the cursor waits at the end. Nothing is sent.

![Quote and "I disagree with this because" in the message box](docs/screenshots/2-inserted-dark.png)

**Near the message box, the menu moves above the text** so it never covers the box.

![Menu shown above a highlighted sentence near the message box](docs/screenshots/3-flips-above-dark.png)

### muse.ai

Recorded on a live `muse.ai` side chat (other sidebar rows and agent cursor label redacted).

| Menu open above highlighted text | Two quotes queued in one draft (never auto-sent) |
|---|---|
| ![AI Quote Reply menu above highlighted text on live muse.ai](docs/screenshots/muse-1-menu.png) | ![Two quotes queued in the live muse.ai message box with Send enabled](docs/screenshots/muse-2-multi-quote.png) |

## Install

This extension is **not published to the Chrome Web Store** — load it unpacked from this repository:

1. Clone this repository (or pull the latest changes).
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose this folder (`ai-quote-reply`).
4. Open or reload a supported `claude.ai` or `muse.ai` chat tab.

After pulling updates or changing the code, click the reload icon on the extension's card in
`chrome://extensions`, then reload the tab.

The extension runs only on `https://claude.ai/*` and `https://muse.ai/*`, asks for no other
permissions, stores nothing, and makes no network requests.

## Develop

```bash
npm install
npm test
```

## Adding a new AI site

Site-specific DOM knowledge is isolated to one self-registering adapter per site under `src/sites/`.
`src/core.js`, `src/placement.js`, `src/menu.js`, and `src/content.js` never reference site selectors.

To support another AI frontend:

1. Create `src/sites/<site>.js` and call `QuoteBar.registerSite(adapter)` with:

   | Field | Required | Contract |
   |---|---|---|
   | `id` | yes | Unique non-empty string (e.g. `"chatgpt"`). |
   | `isSessionUrl(href)` | yes | Returns `true` only on conversation URLs where the menu should act. |
   | `isInComposer(node)` | yes | Returns `true` if `node` is inside the site's message input. |
   | `conversationFor(node)` | yes | Returns the conversation container holding `node`, or `null` (must return `null` inside the composer or outside the conversation). |
   | `composerFor(conv)` | yes | Returns the message input matching `conv` (or `null` if missing). |
   | `boundsFor(conv)` | yes | Returns `{ top, bottom }` client coordinates excluding floating headers and the composer card. |
   | `insertAtEnd(el, block)` | yes | Async function that inserts `block` as user input (after any existing draft), focuses the box at the end, and resolves `true` on success. |
   | `findConversation(doc)` | optional | Convenience helper returning the primary conversation container. |
   | `findComposer(doc)` | optional | Convenience helper returning the primary composer element. |
   | `readComposerText(el)` | optional | Overrides the default text reader in `QuoteBar.pageHelpers.readComposerText`. |

   Reusable helpers are exposed on `QuoteBar.pageHelpers`:
   `elementOf`, `isTextarea`, `readComposerText`, `insertIntoTextarea` (React-safe native setter +
   bubbling `input` event), and `norm`.

2. Add the site's match pattern to `content_scripts[0].matches` and load `src/sites/<site>.js`
   in `content_scripts[0].js` (after `src/page.js` and before `src/content.js`) in `manifest.json`.
3. Add a fixture in `tests/fixtures/<site>.html`, unit tests in `tests/<site>.test.js`, and update
   `tests/manifest.test.js` for the new host match.
4. Keep the extension permission-free: no `permissions`, `host_permissions`, background worker,
   storage, or network requests.

Current adapters:
- `src/sites/claude.js` — `claude.ai/code/session_…` (including side chats) and `claude.ai/chat/<uuid>`
- `src/sites/muse.js` — `muse.ai/` and `muse.ai/thread/<uuid>`

### For AI coding agents

`AGENTS.md`, `CLAUDE.md`, and `GEMINI.md` all link to [`.llms/AGENTS.md`](.llms/AGENTS.md), so most
agents load the repo rules automatically. To add a new AI frontend:

1. Read `.llms/specs/001-quote-bar.md`, `.llms/specs/002-chat-pages.md`, and
   `.llms/specs/003-muse-ai-support.md` for required behaviour and constraints.
2. Inspect the target site's DOM read-only to identify:
   - exact conversation URL pattern(s) (exclude home/settings/list pages),
   - the message list container (and any separate side-chat panes),
   - the message input element (`<textarea>` or rich editor such as ProseMirror/contenteditable),
   - any floating header/composer card overlapping the scroll area, and
   - how the page sets light vs dark mode.
3. Add a single new adapter file `src/sites/<site>.js` calling `QuoteBar.registerSite(...)` (do
   not put site selectors in `core.js`, `placement.js`, `menu.js`, or `content.js`). Reuse
   `QuoteBar.pageHelpers.insertIntoTextarea` for React-controlled `<textarea>` editors.
4. Register the match pattern and script path in `manifest.json`, keeping the extension
   permission-free (no `permissions`, `host_permissions`, background worker, storage, or network
   calls, and never auto-send).
5. Bump the minor version in both `manifest.json` and `package.json`.
6. Add `tests/fixtures/<site>.html` (using synthetic text and dummy IDs — no private chat data or
   real URLs) and `tests/<site>.test.js`, update `tests/manifest.test.js`, and run `npm test`.
7. Remind the user to click **Reload** on the extension card in `chrome://extensions` (since the
   extension is not published to the Chrome Web Store) and verify on the live site that draft state
   updates, the Send button enables, and dark mode matches.
