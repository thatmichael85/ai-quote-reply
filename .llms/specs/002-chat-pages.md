---
id: "002"
title: "Quote bar on claude.ai chat pages"
description: "The quote bar also works on claude.ai chat pages, with the same actions and keys, and matches the page's light or dark theme"
status: active
date: 2026-11-29
supersedes: ["001-R2"]
# 001-R2: adds chat pages to the pages the extension acts on
superseded_by: []
---

# 002: Quote bar on claude.ai chat pages

---

## Part 1: Summary (for humans)

**What and why.** The quote menu from spec 001 only works on claude.ai/code session pages. Michael
wants the same menu in ordinary claude.ai chats (`claude.ai/chat/…`), with the same six actions,
keys, wording and behaviour.

**What you get.**
- Highlight text in a claude.ai chat and the same menu appears; picking an action quotes the text
  into that chat's message box. Nothing is sent.
- The menu stays clear of the chat's header and message box.
- The menu matches the page's theme (dark menu in dark mode, light menu in light mode), on chat
  and code pages alike.
- claude.ai/code session pages work exactly as before.

**Not included.**
- The new-chat page (`claude.ai/new`, no messages yet), project pages, settings, and anything that
  isn't an open chat.
- Text inside artifact panels or other side panels of a chat.

---

## Part 2: Detail (for agents)

### Requirements
| ID | Requirement (WHEN …, the system MUST/SHOULD/MAY …) | Verified by |
|---|---|---|
| 002-R1 | The extension MUST act on claude.ai chat pages (`https://claude.ai/chat/<id>`) as well as the claude.ai/code session pages of 001-R2. It MUST NOT act on `claude.ai/new`, `/chat` with no id, project pages or any other page. | Unit test (URL matcher) |
| 002-R2 | On a chat page, every requirement of spec 001 applies, with "conversation area" = the chat's message list and "message box" = the chat's message box. | Unit tests on a chat fixture + manual check |
| 002-R3 | On a chat page, the menu's vertical bounds (001-R10 "visible area") MUST exclude the chat header and the message box card, which float over the scrolling area. | Unit test (bounds on chat fixture) |
| 002-R4 | Page-structure knowledge for chat pages MUST live in the same module as for code pages (001-R17). | Code review |
| 002-R5 | On every supported page, the menu MUST match the page's theme: a dark menu on a dark page, a light menu on a light page (as claude.ai's own selection button does). | Unit test (palettes) + manual check |

### Decisions
| ID | Decision | Decided by | Why / rejected alternatives |
|---|---|---|---|
| 002-D1 | Chat message list = `[role="feed"][aria-label="Chat messages"]` (when it isn't inside the code transcript, which is checked first, so code pages keep 001's behaviour). Chat message box = `[data-testid="chat-input"]`. Bounds = the scroll area `[data-testid="pane-scroller"]`, top cut at the bottom of `[data-testid="chat-header"]`, bottom cut at the top of the composer card `[data-cds="ChatComposer"]`. | Agent | Read from the live page (2026-11-29, bridge `get_html`): the feed doesn't contain the box; the header (`absolute top-0`) and the composer sit over the same scroller as the feed, so the feed's own rect would let the menu land on them. |
| 002-D2 | Same menu, actions, keys and placement (below by default) as 001. | Agent | Michael asked for "the extension to work on chat too"; nothing suggested different behaviour. |
| 002-D3 | The menu matches the page theme instead of contrasting with it (002-R5). Dark menu `rgb(48,48,46)`, a step lighter than claude.ai's dark background, with a faint border; light menu white. | Michael | Seeing a light menu on the dark chat page, he said light and dark "seem swapped". The contrasting palette was the agent's own call in 001's build. |

### Constraints
- Same as 001. claude.ai's chat page structure is not a public API either.

### Out of scope
- `claude.ai/new`, projects, artifacts and other side panels in a chat.

### Open questions
- None. Insertion into the chat box is expected to work like the code box (same Tiptap/ProseMirror
  editor); confirmed in the hands-on check.

**Answers (read from the live page, 2026-11-29):**
- Chat URL: `https://claude.ai/chat/<uuid>`.
- Message list: `div[role=feed][aria-label="Chat messages"]` with `role=article` rows;
  `[data-testid="user-message"]`, `[data-testid="assistant-message"]` as on code pages.
- Message box: `div[contenteditable=true][data-testid="chat-input"]` (`tiptap ProseMirror`,
  `aria-label="Write your prompt to Claude"`), inside `fieldset[data-perf-region=composer]` >
  … > `div[data-cds="ChatComposer"]` (the visible card).
- Scroll area: `[data-testid="pane-scroller"]` holds both the feed and the composer;
  header `[data-testid="chat-header"]` is absolutely positioned at its top.
