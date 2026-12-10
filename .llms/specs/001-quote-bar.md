---
id: "001"
title: "Quote bar for claude.ai/code sessions"
description: "Chrome extension: highlight text on claude.ai/code session pages to quote it into the message box with one of six actions; never sends"
status: active
date: 2026-11-29
supersedes: []
superseded_by: ["002"]
# 002: 001-R2: adds chat pages to the pages the extension acts on
---

# 001: Quote bar for claude.ai/code sessions

---

## Part 1: Summary (for humans)

**What and why.** Michael uses Claude Code through claude.ai/code. Responding to one specific part
of Claude's answer means copying it, typing `> ` in front and then writing a reply. This Chrome
extension makes that one step: highlight text on a session page, a small menu pops up, pick an
action, and the text is quoted into the message box with a preset line under it and the cursor
ready to type. Nothing is ever sent automatically.

**What you get.**
- A menu that appears by itself when you highlight text in the conversation (no right-click).
- Six actions, grouped: **Reply** | **Explain**, **ELI5** | **Accept**, **Reject**, **Disagree**.
- Single-key shortcuts while the menu is open (R, E, 5, A, X, D; Esc closes it).
- The menu stays inside the visible screen: it moves to the other side of the text, slides
  sideways or pins to the edge when there's no room, and follows the text as you scroll.
- Works only on claude.ai/code session pages, nowhere else.
- Installed by loading the folder in Chrome ("Load unpacked"). No Chrome Web Store listing.

**Not included.**
- Other sites, other claude.ai pages, the claude.ai/code home page or session list.
- Sending the message for you.
- A settings page or custom actions (the six actions and their wording are fixed for now).
- A right-click menu. Firefox, Safari, Chrome on phones.

---

## Part 2: Detail (for agents)

### Requirements
| ID | Requirement (WHEN …, the system MUST/SHOULD/MAY …) | Verified by |
|---|---|---|
| 001-R1 | WHEN the user finishes selecting non-blank text inside the conversation area of a session page (mouse, touch, or Shift+arrow keys), the extension MUST show the quote menu next to the selection, without a right-click. | Unit test (selection → show) + manual check |
| 001-R2 | The extension MUST act only on claude.ai/code **session** pages (URL pattern: see OQ1). It MUST NOT show the menu on the claude.ai/code home page or session list, any other claude.ai page, or any other site. Because claude.ai changes pages without reloading, the check MUST be re-evaluated on in-app navigation, not only on load. | Unit test (URL matcher) + manual check |
| 001-R3 | The extension MUST NOT show the menu for selections inside the message box, or outside the conversation area (sidebar, header, other panels). A selection that starts or ends outside the conversation area MUST NOT show it. | Unit test + manual check |
| 001-R4 | The menu MUST be a vertical list with these groups and order, separated by dividers: (Reply) · (Explain, ELI5) · (Accept, Reject, Disagree). Each row MUST show a symbol, the action name and its key: `↩ Reply R`, `? Explain E`, `5 ELI5 5`, `✓ Accept A`, `✕ Reject X`, `≠ Disagree D`. | Unit test (rendered order/labels) |
| 001-R5 | Choosing an action MUST insert: the selected text as a Markdown quote, then one blank line, then the action's preset text (table below). Quote rules: every line prefixed `> `; blank lines inside the selection become `>`; leading/trailing blank lines removed; runs of 3+ newlines collapsed to one blank line; trailing spaces on each line removed; non-breaking spaces become normal spaces. | Unit tests on the quote formatter |
| 001-R6 | After inserting, the message box MUST have focus with the cursor at the very end of the inserted text, the page selection MUST be cleared and the menu MUST be hidden. | Manual check on real page |
| 001-R7 | IF the message box already contains text, the new block MUST be added after it, separated by one blank line. Existing text MUST NOT be removed or changed (other than trailing whitespace trimmed before the separator). | Unit test on the compose function + manual check |
| 001-R8 | The extension MUST NOT send the message, press Send, or press Enter in the message box. | Code review + manual check |
| 001-R9 | WHILE the menu is open and focus is not in the message box, pressing R, E, 5, A, X or D MUST run that action, and Esc MUST close the menu and clear the selection. Key presses with Cmd, Ctrl or Alt held MUST be ignored (so Cmd+C still copies). | Unit test (key map) + manual check |
| 001-R10 | Placement: the menu MUST appear below the selection by default (claude.ai shows its own small toolbar above a selection). IF there is not room below inside the visible area, it MUST appear above; IF there is room on neither side, it MUST stay on screen pinned to the bottom edge of the visible area, over the text. Horizontally it MUST be centred on the selection and slide inward to stay inside the visible area; a small pointer MUST keep pointing at the selection while the menu is beside or over it (not shown when pinned). "Visible area" = the visible part of the window (visual viewport, so pinch-zoom and the on-screen keyboard count), and vertically also the visible part of the conversation area, so the menu never covers the page header or the message box; 8px margin on every side. IF the visible area is narrower than the menu, the menu MUST shrink to fit. | Unit tests on the placement function (pure: rects in, position out) |
| 001-R11 | The menu MUST follow the selection when any part of the page scrolls, the window resizes, or the visual viewport changes. IF no part of the selection is in the visible area, the menu MUST hide, and it MUST reappear when the selection scrolls back into view. | Manual check |
| 001-R12 | Clicking the menu MUST NOT clear the page selection before the action runs. | Manual check |
| 001-R13 | Text MUST be inserted the way the page's editor recognises as user input (so its own state updates: Send button enabled, draft kept, undo works where the editor supports it). Setting the DOM text alone is not enough. Method depends on the editor (OQ2). | Manual check on real page |
| 001-R14 | IF the message box cannot be found when an action runs, the extension SHOULD copy the formatted block to the clipboard and show a short note in place of the menu ("Couldn't find the message box. Quote copied to clipboard."), which disappears after ~3 s. It MUST NOT throw visible errors into the page. | Unit test (fallback path) |
| 001-R15 | The menu MUST be readable in both claude.ai light and dark themes, MUST keep its look regardless of the page's CSS (Shadow DOM), MUST show a visible keyboard focus state, and MUST respect `prefers-reduced-motion`. | Manual check, both themes |
| 001-R16 | The manifest MUST request no permissions beyond running its content script on `https://claude.ai/*`. The extension MUST NOT make network requests or store the selected text anywhere. | Manifest review |
| 001-R18 | claude.ai/code can show a **side chat** pane next to the main conversation, with its own messages and its own message box. Text selected in either pane MUST be quotable, and the quote MUST go into the message box of the pane the text was selected in (main → main box, side chat → side chat box). 001-R3 applies per pane: the menu MUST NOT show for selections that span both panes. | Unit test on a fixture with two panes + manual check |
| 001-R17 | Everything that depends on claude.ai's page structure (session URL check, conversation area, message box, text insertion) MUST live in one module. | Code review |

**Preset text (001-R5):**

| Action | Key | Text under the quote | Cursor |
|---|---|---|---|
| Reply | R | *(none)* | on the line after the blank line |
| Explain | E | `Explain this in simpler terms.` | end of the line |
| ELI5 | 5 | `ELI5` | end of the line |
| Accept | A | `I accept this.` | end of the line |
| Reject | X | `I reject this.` | end of the line |
| Disagree | D | `I disagree with this because ` (trailing space) | after "because ", to type the reason |

### Decisions
| ID | Decision | Decided by | Why / rejected alternatives |
|---|---|---|---|
| 001-D1 | Floating menu that appears on selection. | Michael | He asked for it to pop up automatically. Rejected: Chrome's right-click menu (more stable, but needs a right-click every time). |
| 001-D2 | Vertical menu list, grouped order Reply · Explain, ELI5 · Accept, Reject, Disagree. | Michael | Chosen after trying the mockup. Rejected: horizontal labelled bar, icon-only bar, his original flat order. |
| 001-D3 | Below the selection by default; new quote goes after any existing draft. | Michael | Draft-after was the mockup default he kept. Below replaced above after the live test showed claude.ai's own "Ask in side chat / Quote" toolbar sits above a selection. |
| 001-D4 | Disagree = "your claim or reasoning is wrong" (invites discussion, cursor after "because "). Reject = a decision against something Claude proposed (plan, edit, command). Accept is Reject's opposite. | Agent, accepted by Michael | Michael wasn't sure how Reject and Disagree differ; this split gives each a distinct use. |
| 001-D5 | Keys R, E, 5, A, X, D. | Agent, accepted by Michael | First letter where free; X for Reject because R is Reply; 5 for ELI5. |
| 001-D6 | Chrome extension, Manifest V3, plain JavaScript, loaded unpacked, own repo `~/agents_workdir/claude-quote-bar`. | Agent, accepted by Michael | No build step, no extra extensions, access to claude.ai only. Rejected: Tampermonkey userscript (needs a second extension with access to every site); publishing to the Web Store (not needed for one user). |
| 001-D7 | Selected code is quoted line by line with `> ` like any other text, not wrapped in a code fence. | Agent, accepted by Michael | Matches the mockup; keeps the formatter simple. Revisit if quoted code reads badly in practice. |
| 001-D9 | Panes are told apart by the side chat's own container (`[data-side-session-pane]`): text inside it is side chat text and goes into the box inside it; any other conversation text goes into the box outside it. Inside the side pane, the messages area is its child that doesn't hold the box. | Agent | Read from the live page (Michael pasted the side chat's HTML): both boxes share `data-testid="code-prompt-input"`, the side chat's messages area has no transcript test id, and the side chat sits beside the main list in the same container, which broke the first approach (walking up to the nearest box). |
| 001-D8 | Clipboard fallback when the message box isn't found (001-R14). | Agent, accepted by Michael | A redesign of claude.ai shouldn't make the menu silently do nothing. |

### Constraints
- claude.ai's page structure is not a public API and can change without notice; hence 001-R17.
- Manifest V3 content scripts can't use static `import`. Splitting into several files listed in
  order in `manifest.json` (sharing one namespace) or a single file are both acceptable; the pure
  parts (quote formatter, compose/append, URL matcher, placement, key map) MUST be testable in
  Node without a browser.
- Tests: Vitest + jsdom as dev dependencies only. Nothing from `node_modules` ships in the extension.

### Out of scope
- Any site or page other than claude.ai/code session pages.
- Auto-sending, editing or deleting anything already in the conversation.
- Settings UI, custom actions, per-action wording changes at runtime.
- Chrome Web Store publishing, Firefox/Safari, mobile Chrome.
- Quoting images or other non-text content.

### Open questions
- **OQ1 (to verify on the real page):** the exact URL pattern that marks a session page versus the
  claude.ai/code home page and session list.
- **OQ2 (to verify on the real page):** what the message box is (plain `textarea` or a rich editor
  such as ProseMirror/contenteditable) and which insertion method makes the page register the text
  (001-R13).
- **OQ3 (to verify on the real page):** how to identify the conversation area reliably, so the
  sidebar, header and message box are excluded (001-R3). Tool-call output and code blocks inside the
  conversation count as conversation and are quotable.

**Answers (read from the live page, 2026-11-29):**
- **OQ1:** Session pages are `https://claude.ai/code/session_<id>` (id is letters and digits, e.g.
  `session_01AkxUtp…`). The home page is `https://claude.ai/code`; other sub-pages seen:
  `/code/artifacts`. Match: `^https://claude\.ai/code/session_[A-Za-z0-9]+(?:[/?#]|$)`.
- **OQ2:** The message box is a Tiptap/ProseMirror rich editor:
  `div[contenteditable="true"][data-testid="code-prompt-input"]` (also `role="textbox"`,
  `aria-label="Prompt"`, classes `tiptap ProseMirror`); an empty box holds one empty `<p>`. Not a
  `textarea`. Which insertion method the editor accepts could **not** be tested here: the browser
  bridge cannot run scripts on claude.ai (its JavaScript evaluation returns nothing on this site).
  It is checked in the hands-on test instead (plan Task 6).
- **OQ3:** The conversation is the scroll container `[data-testid="epitaxy-virtual-transcript"]`,
  which holds `role="feed"` (`aria-label="Chat messages"`) with one `role="article"` per message;
  `[data-testid="user-message"]` / `[data-testid="assistant-message"]` mark each side
  (`data-is-streaming` on the assistant one). The list is virtualised: messages scrolled far away are
  removed from the page. Theme: `<html data-mode="light|dark">`.
- **Side chat (read 2026-11-29):** `div[role=region][aria-label="Side chat"]` > `div[data-side-session-pane][role=group]` > (messages area, then a block holding the side chat's own box `[data-testid="code-prompt-input"][aria-label="Side chat prompt"]`). claude.ai's own selection toolbar is `div[role=toolbar][aria-label="Selection actions"]` ("Ask in side chat", "Quote"); its Quote adds an attachment card, not text.
