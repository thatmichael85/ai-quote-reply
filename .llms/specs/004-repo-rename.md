---
id: "004"
title: "Rename repository and local folder to ai-quote-reply"
description: "Renames the GitHub repo, local folder, and package name from claude-quote-bar to ai-quote-reply; keeps unpacked-only distribution"
status: active
date: 2026-12-20
supersedes: ["003-D4"]
scope: []
---

# 004: Rename repository and local folder to ai-quote-reply

## Part 1: Summary (for humans)

**What and why.** Spec `003` renamed the extension's display name to **AI Quote Reply** while temporarily keeping the repository and local folder named `claude-quote-bar` (`003-D4`). After `muse.ai` support landed and was verified live, Michael decided to rename the repository and local folder too so the repo identity is no longer Claude-specific. This spec supersedes `003-D4` (and notes the updated repo path compared with `001-D6`).

**What you get.**
- GitHub repository renamed from `thatmichael85/claude-quote-bar` to `thatmichael85/ai-quote-reply` (GitHub redirects the old URL automatically).
- Local clone renamed from `~/agents_workdir/claude-quote-bar` to `~/agents_workdir/ai-quote-reply`, with `origin` pointing at the new URL.
- `package.json` `name`, `README.md` install path, and `.llms/AGENTS.md` updated to `ai-quote-reply`.
- Clear note that the extension remains **unpacked-only** (not published to the Chrome Web Store).

**Not included.**
- Any runtime or extension behaviour changes (no version bump; stays `0.3.0`).
- Editing frozen specs `001` or `003` (they stay as adopted per spec `012`).

---

## Part 2: Detail (for agents)

### Requirements
| ID | Requirement (WHEN …, the system MUST/SHOULD/MAY …) | Verified by |
|---|---|---|
| 004-R1 | The repository name on GitHub, the local checkout folder name, `package.json` `name`, and `README.md` install folder MUST use `ai-quote-reply` (formerly `claude-quote-bar`). | Repo check + code review |
| 004-R2 | The extension's display name in `manifest.json` MUST remain `"AI Quote Reply"`, and docs (GitHub description, `README.md`, `.llms/AGENTS.md`) MUST note that it is not published to the Chrome Web Store (loaded unpacked only). | Code review |

### Decisions
| ID | Decision | Decided by | Why / rejected alternatives |
|---|---|---|---|
| 004-D1 | Rename the existing repository (`claude-quote-bar` → `ai-quote-reply`) rather than creating a new repo. | Michael | Preserves full git history, specs `001`–`003`, PRs, and screenshots; GitHub redirects old URLs automatically. |
| 004-D2 | Keep `001-quote-bar.md` (`001-D6`) and `003-muse-ai-support.md` (`003-D4`) frozen without edits; record the rename in this spec and `.llms/AGENTS.md`. | Agent | Follows spec `012` immutability rules so historical specs remain untouched while future agents have accurate context. |

### Constraints
- Users with Chrome already pointing at `~/agents_workdir/claude-quote-bar` must re-point **Load unpacked** in `chrome://extensions` once to `~/agents_workdir/ai-quote-reply`.

### Out of scope
- Publishing to the Chrome Web Store.
- Changes to extension source code or version number.

### Open questions
- None.
