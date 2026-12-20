# ai-quote-reply

@~/.llms/dev-rules.md
This is a code project: also follow `~/.llms/dev-rules.md`.

A personal Chrome extension (**AI Quote Reply**, Manifest V3, loaded unpacked — **not published to
the Chrome Web Store**) for Michael. Formerly `claude-quote-bar` (repo, local folder, and package
name renamed to `ai-quote-reply` on 2026-12-20; see spec `004`). On supported AI chat pages
(`claude.ai/code` sessions, `claude.ai/chat` chats, `muse.ai` main chat and `/thread/<uuid>`),
highlighting text in the conversation shows a small menu; each action quotes the text into the
message box with a preset line and leaves the cursor ready to type.

## Source of truth
- Behaviour is defined by the specs in `.llms/specs/`. Start with `001-quote-bar.md`, then
  `002-chat-pages.md` (claude.ai chat pages), then `003-muse-ai-support.md` (multi-site adapter
  registry, muse.ai support, display name `AI Quote Reply`), then `004-repo-rename.md` (repo,
  folder, and package renamed from `claude-quote-bar` to `ai-quote-reply`), then
  `005-custom-quick-replies.md` (user-customizable quick replies via options page and
  `chrome.storage.local`).
- When unsure how something should behave, check the specs before guessing.
- Clickable UX mockup that 001 was agreed from: https://claude.ai/artifact/Cvu2LxUBxszAasVPYfTDNi

## Rules for this repo
- Site page structures are not public APIs. Each site's DOM hooks live in its own self-registering
  adapter module under `src/sites/` (`src/sites/claude.js`, `src/sites/muse.js`), dispatched by
  `src/page.js` (003-R4, 003-R7). `core.js`, `storage.js`, `placement.js`, `menu.js`, `content.js`,
  `options.js`, and `background.js` stay site-agnostic. When adding a new AI frontend, follow the
  `QuoteBar.registerSite` contract and 5-step checklist in `README.md` ("Development & adding a new
  AI site"), using only synthetic text and dummy IDs in test fixtures.
- The extension must never send a message, and must never send data anywhere (001-R8, 001-R16).
- Plain JavaScript, no build step for the extension itself. Dev-only tooling (tests) is fine.
- Tests name the requirement they verify, e.g. `it("001-R5: prefixes every line with > ")`.
- Every change that ships in the extension bumps the version, following semver, in the same
  change: MAJOR when existing behaviour is removed or changed incompatibly (e.g. an action or its
  key goes away), MINOR for new behaviour (e.g. a new page or action), PATCH for fixes. Bump
  `manifest.json` and `package.json` together (a test checks they match). Changes to tests, docs or
  specs alone don't bump it.
