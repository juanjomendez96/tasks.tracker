---
name: context-check
description: Recommends what to do about the session's context right now - /clear, /compact (with ready-to-paste focus text), /rewind, /btw, or delegating to a subagent - and why. Use this whenever the user asks "should I compact", "should I clear", says the context is getting long, the session feels slow, confused or expensive, they are switching to a different task, or Claude keeps getting the same thing wrong after corrections, even if they never name a command.
---

# Context check

Every request re-sends the whole conversation, so stale history costs tokens on every turn and, as it grows, makes recall of the important parts worse. The goal is the smallest set of high-signal tokens for the work in front of you. Each command below trades something different, so pick by situation, not by habit.

You cannot run these commands or see token counts. Give a recommendation and the exact text to type, and suggest `/context` (what fills the window) or `/usage` (cost and where it goes) to confirm when the situation is unclear.

## Decide

Read the situation from the conversation and the user's words, then take the first row that fits.

| Situation | Recommend | Why |
|---|---|---|
| The next task is unrelated to what this session did | `/clear <name>` (offer the `handoff` skill first if anything is worth keeping) | Clearing is free; the next task stops paying for this one's history. The name lets them `/resume` it later. |
| The same correction has failed twice or more | `/clear`, then one rewritten prompt that folds in what was learned | A third correction adds to a conversation that already holds two failed attempts. Draft the new prompt for them. |
| The last few turns went down a wrong path, but earlier work is good | `/rewind` (or Esc twice) to before the detour; use "summarize from here" if the detour should leave a short trace | Drops the dead end without losing the good history. |
| Same task, long history, and they need to keep going | `/compact <focus>` | Keeps continuity. Note that compacting is itself a large request, and larger once the prompt cache has expired. |
| A quick side question unrelated to the work | `/btw <question>` | Answered without entering the history. |
| The next step is noisy: running a test suite, reading big logs, broad searching, fetching docs | Delegate to a subagent that returns a short summary (see the `model-routing` skill: `scout`, `log-triage`) | The noise stays in the subagent's context. |
| Context is small and the task is continuing | Do nothing | Clearing or compacting a healthy session throws away useful context and can cost more than it saves. |

## Write the compact focus

For a `/compact` recommendation, write the focus line from the actual session instead of a generic one. Name the things that would hurt to lose: the decisions and their reasons, the files being changed, the failing test or error, and the commands that work. For example:

`/compact keep the auth refactor decisions, the files under src/auth/, the failing test_login_expiry and its error, and the pytest command`

Offer to add a `# Compact instructions` section to the project's CLAUDE.md if they compact often and it has none (the `context-audit` skill covers CLAUDE.md in more depth). Do not edit it without a yes.

## Reply format

Keep the answer short: the recommendation on the first line, one sentence of why, the exact command to paste, and anything to do before it (like writing a handoff). If you drafted a replacement prompt, show it in a code block.
