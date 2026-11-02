---
name: handoff
description: Saves the state of the current session to a short handoff note in tmp/handoff/ so the user can /clear (or stop for the day) without losing the thread, and later resumes a fresh session from that note. Use this whenever the user says handoff, "save progress", "I'm about to /clear", "wrap up this session", "continue tomorrow", "pick up where I left off", "resume from the note", or wants to start over without re-explaining everything, even if they never say the word handoff.
---

# Handoff

A long session fills with exploration, tool output and dead ends that the next step does not need, and every one of those tokens is re-read on every turn. The cheapest fix is to clear the session, but clearing throws away what was learned. A handoff note keeps only what cannot be re-derived from the repo or git, so a fresh session starts small and still knows where it is.

The note has fixed sections, in `assets/handoff-template.md` (next to this file). Read it and use its headings verbatim and in order.

You cannot run `/clear` yourself. You write the note, then tell the user what to type.

## Write mode

Use this when the user wants to save progress, is about to clear, or is stopping.

1. **Gather only what is not recoverable.** Use what you already know from the conversation, plus `git branch --show-current`, `git log -1 --format=%h` and `git status --short`. Do not re-read files to fill the note.
2. **Check the destination is ignored.** Run `git check-ignore -q tmp/`. If `tmp/` is not ignored, say so and offer to add `tmp/` to `.gitignore` before writing. Do not add it without a yes. Outside a git repo, just write the note.
3. **Write `tmp/handoff/YYYY-MM-DD-<slug>.md`** (create the folder if needed; the slug is 2–4 lowercase words for the task, and today's date is in your context). Fill each section:
   - **Goal**, **Current state**: one or two sentences each.
   - **Decisions**: each with its reason. The reason is the part that is lost on a clear.
   - **Files**: paths with a few words on why each matters. Paths only, never file contents; the next session reads them when it needs them.
   - **Commands that work**: the real test or build commands and what they prove.
   - **Dead ends**: what was tried and why it failed, so it is not retried.
   - **Next steps**: a checkbox list with the first step concrete enough to start without questions.
   - **Open questions**: anything that needs the user.
   A section with nothing to say keeps its heading and says `N/A`.
4. **Keep it short.** Aim for under about 60 lines. Do not paste code, diffs or command output; point to the file or command instead. If you are tempted to paste something, it belongs in a path reference.
5. **Tell the user what to do next**, with the exact commands:
   - `/clear <slug>` (naming the session lets them `/resume` it later)
   - then, in the new session: `resume from tmp/handoff/<file>`

## Resume mode

Use this when the user starts a session by asking to pick up, continue or resume.

1. **Find the note.** If the user named one, use it. Otherwise take the newest file in `tmp/handoff/` (`ls -t tmp/handoff/ | head`). If there are none, say so and ask what to continue.
2. **Read only that note.** Do not open the files it lists yet.
3. **Check for drift.** Run `git log --oneline` and `git status --short` and compare with the note's branch and last commit. If the repo moved on or is on a different branch, tell the user before acting.
4. **Restate in a few lines**: the goal, the current state and the first unchecked next step. Then ask whether to go ahead, unless the user already said to.
5. **Load the rest just in time.** Read a listed file only when the step you are on needs it. Reading every listed file up front would rebuild the bloated context the handoff was meant to avoid.
6. As steps are finished, tick them in the note so it stays accurate.
