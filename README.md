# AI Quote Reply

A personal Chrome extension for AI chat apps. Highlight any text in a conversation to open a small menu that quotes the snippet (`> `) into the message box with a preset reply — highlight more snippets to queue multiple quotes in one draft, with nothing ever sent automatically.

| `claude.ai` (Playwright stand-in fixture) | `muse.ai` (live side chat, sidebar redacted) |
|---|---|
| ![Highlight a sentence, click Explain; highlight another, press A: both quotes land in the message box](docs/screenshots/demo.gif) | ![Multi-quote flow on a live muse.ai side chat](docs/screenshots/muse-demo.gif) |

## Supported sites & actions

| Site | Active conversation URLs | Adapter |
|---|---|---|
| **claude.ai** | `claude.ai/chat/<uuid>`, `claude.ai/code/session_…` (including side chats) | `src/sites/claude.js` |
| **muse.ai** | `muse.ai/` (main chat), `muse.ai/thread/<uuid>` | `src/sites/muse.js` |

| Action | Key | Text added under the quote |
|---|---|---|
| Reply | `R` | *(nothing)* |
| Explain | `E` | `Explain this in simpler terms.` |
| ELI5 | `5` | `ELI5` |
| Accept | `A` | `I accept this.` |
| Reject | `X` | `I reject this.` |
| Disagree | `D` | `I disagree with this because ` |

Press a shortcut key or click an item while the menu is open; `Esc` closes it. The menu matches the page's light or dark theme and flips above the selection near the composer so it never covers the input box.

## Customising quick replies

Click the **AI Quote Reply** toolbar icon in Chrome (or open `chrome://extensions` → **AI Quote Reply** → **Extension options**) to open the quick-replies editor tab:

- **Edit any reply:** change the symbol, label, single-key shortcut, group (`Reply`, `Explain`, `Decision`, `Custom`), or reply text of any default or custom item — for example, updating **Accept** to `"I accept this and then proceed with step 2."` Line breaks and trailing spaces (such as `"I disagree with this because "`) are preserved verbatim.
- **Add, reorder, hide, or delete:** create new custom quick replies (multi-line supported, optional shortcut key), reorder within each group, hide or delete items you don't use, or **Reset to defaults** at any time.
- **Local & live:** settings are saved locally in `chrome.storage.local` on this browser profile (selected conversation text is never stored anywhere) and already-open `claude.ai` and `muse.ai` tabs update immediately when you save.

<details>
<summary>More screenshots (light & dark themes, composer flip, multi-quote)</summary>

### `claude.ai`

| Light theme | Dark theme |
|---|---|
| ![Menu under a highlighted sentence, light theme](docs/screenshots/1-menu-light.png) | ![Menu under a highlighted sentence, dark theme](docs/screenshots/1-menu-dark.png) |

| Quoted into the draft with cursor at the end | Flips above selection near the message box |
|---|---|
| ![Quote and "I disagree with this because" in the message box](docs/screenshots/2-inserted-dark.png) | ![Menu shown above a highlighted sentence near the message box](docs/screenshots/3-flips-above-dark.png) |

### `muse.ai`

| Menu above highlighted text | Multiple quotes queued in one draft |
|---|---|
| ![AI Quote Reply menu above highlighted text on live muse.ai](docs/screenshots/muse-1-menu.png) | ![Two quotes queued in the live muse.ai message box with Send enabled](docs/screenshots/muse-2-multi-quote.png) |

</details>

## Install

> **Not published to the Chrome Web Store.** Install unpacked from a local clone or release archive.

1. Clone this repository (or unpack a release archive) into `ai-quote-reply`.
2. Open `chrome://extensions` and enable **Developer mode** (top right).
3. Click **Load unpacked** and select the `ai-quote-reply` folder.
4. Open or reload a supported chat tab.

After pulling updates or editing code, click the **Reload** icon on the extension card in `chrome://extensions`, then reload the chat tab.

The extension runs only on the host matches in `manifest.json`, requests only `"storage"` to save your quick-reply templates locally, never stores conversation text, and makes no network requests.

## Development & adding a new AI site

```bash
npm install
npm test
```

Behaviour and repo rules live in [`.llms/specs/`](.llms/specs/) and [`.llms/AGENTS.md`](.llms/AGENTS.md) (linked from `AGENTS.md`, `CLAUDE.md`, and `GEMINI.md` so AI coding agents load them automatically).

Site-specific DOM selectors and editor insertion live in one self-registering adapter per site under `src/sites/`. Core modules (`src/core.js`, `src/placement.js`, `src/menu.js`, `src/content.js`) stay site-agnostic.

To add support for another AI frontend (humans and AI coding agents):

1. **Inspect the live DOM (read-only):** read the active specs in [`.llms/specs/`](.llms/specs/), then inspect the target site to identify:
   - exact conversation URL pattern(s) (excluding home, settings, and list pages),
   - the message list container (plus any separate side-chat panes),
   - the message input element (`<textarea>` vs. rich editor such as ProseMirror/`contenteditable`),
   - any floating header or composer card overlapping the scroll area, and
   - how the page signals light vs. dark mode.
2. **Create `src/sites/<site>.js`:** call `QuoteBar.registerSite(adapter)` implementing:

   | Field | Required | Contract |
   |---|---|---|
   | `id` | yes | Unique non-empty string (e.g. `"chatgpt"`). |
   | `isSessionUrl(href)` | yes | Returns `true` only on conversation URLs where the menu should act. |
   | `isInComposer(node)` | yes | Returns `true` if `node` is inside the site's message input. |
   | `conversationFor(node)` | yes | Returns the conversation container holding `node`, or `null` (must return `null` inside the composer or outside the conversation). |
   | `composerFor(conv)` | yes | Returns the message input matching `conv` (or `null` if missing). |
   | `boundsFor(conv)` | yes | Returns `{ top, bottom }` client coordinates excluding floating headers and the composer card. |
   | `insertAtEnd(el, block)` | yes | Async function that appends `block` as user input after any existing draft, focuses the box with caret at the end, and resolves `true` on success. |
   | `findConversation(doc)` | optional | Convenience helper returning the primary conversation container. |
   | `findComposer(doc)` | optional | Convenience helper returning the primary composer element. |
   | `readComposerText(el)` | optional | Overrides `QuoteBar.pageHelpers.readComposerText`. |

   Reuse `QuoteBar.pageHelpers` where applicable: `elementOf`, `isTextarea`, `readComposerText`, `insertIntoTextarea` (React-safe native value setter + bubbling `input` event), and `norm`.
3. **Register in `manifest.json` & bump version:** add the host match to `content_scripts[0].matches`, list `src/sites/<site>.js` in `content_scripts[0].js` (after `src/page.js`, before `src/content.js`), keep permissions minimal (`["storage"]` only — no `host_permissions`, network calls, or storing conversation text), and bump the minor version in both `manifest.json` and `package.json`.
4. **Add tests:** create `tests/fixtures/<site>.html` (synthetic text and dummy IDs only — never private chat content or real session URLs) and `tests/<site>.test.js`, update `tests/manifest.test.js`, and pass `npm test`.
5. **Verify live:** click **Reload** on the extension card in `chrome://extensions`, reload the target chat tab, and confirm draft state updates, the Send button enables, and light/dark themes match.
