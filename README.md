# AI Quote Reply

A personal Chrome extension for AI chat apps — currently **claude.ai** (`claude.ai/chat/…` and
`claude.ai/code/session_…`) and **muse.ai** (main chat `/` and `/thread/…`). Highlight any text in
the conversation and a small menu appears. Pick an action and the text is quoted into the message
box with a preset line under it, cursor ready to type. Highlight more snippets to queue multiple
quotes in the same draft. Nothing is ever sent for you.

![Highlight a sentence, click Explain; highlight another, press A: both quotes land in the message box](docs/screenshots/demo.gif)

<sub>The real extension on a stand-in chat page (recorded with Playwright, since claude.ai itself needs a login).</sub>

![Multi-quote flow and dark-mode flip on a stand-in muse.ai thread](docs/screenshots/muse-demo.gif)

<sub>AI Quote Reply v0.3.0 on a stand-in muse.ai thread (matching live DOM hooks, sidebar items redacted).</sub>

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

**Highlight text and the menu appears.** It matches the page's theme.

| Light | Dark |
|---|---|
| ![Menu under a highlighted sentence, light theme](docs/screenshots/1-menu-light.png) | ![Menu under a highlighted sentence, dark theme](docs/screenshots/1-menu-dark.png) |

**Pick an action (here Disagree, key D).** The text is quoted into the message box with the preset
line under it, and the cursor waits at the end. Nothing is sent.

![Quote and "I disagree with this because" in the message box](docs/screenshots/2-inserted-dark.png)

**Near the message box, the menu moves above the text** so it never covers the box.

![Menu shown above a highlighted sentence near the message box](docs/screenshots/3-flips-above-dark.png)

## Install

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and choose this folder (`claude-quote-bar`).
3. Open or reload a supported `claude.ai` or `muse.ai` chat tab.

After changing the code, click the reload icon on the extension's card, then reload the tab.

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
