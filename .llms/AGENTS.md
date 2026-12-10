# claude-quote-bar

@~/.llms/dev-rules.md
This is a code project: also follow `~/.llms/dev-rules.md`.

A personal Chrome extension (Manifest V3, loaded unpacked) for Michael. On a claude.ai/code
session page or a claude.ai chat page, highlighting text in the conversation shows a small menu;
each action quotes the text into the message box with a preset line and leaves the cursor ready
to type.

## Source of truth
- Behaviour is defined by the specs in `.llms/specs/`. Start with `001-quote-bar.md`, then
  `002-chat-pages.md` (chat pages).
- When unsure how something should behave, check the specs before guessing.
- Clickable UX mockup that 001 was agreed from: https://claude.ai/artifact/Cvu2LxUBxszAasVPYfTDNi

## Rules for this repo
- claude.ai's page structure is not a public API. Everything that depends on it (session-page URL
  check, finding the conversation area, finding the message box, inserting text) lives in ONE
  module, so a claude.ai redesign is a fix in one place (001-R17).
- The extension must never send a message, and must never send data anywhere (001-R8, 001-R16).
- Plain JavaScript, no build step for the extension itself. Dev-only tooling (tests) is fine.
- Tests name the requirement they verify, e.g. `it("001-R5: prefixes every line with > ")`.
- Every change that ships in the extension bumps the version, following semver, in the same
  change: MAJOR when existing behaviour is removed or changed incompatibly (e.g. an action or its
  key goes away), MINOR for new behaviour (e.g. a new page or action), PATCH for fixes. Bump
  `manifest.json` and `package.json` together (a test checks they match). Changes to tests, docs or
  specs alone don't bump it.
