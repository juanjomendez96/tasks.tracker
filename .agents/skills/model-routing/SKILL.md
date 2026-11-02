---
name: model-routing
description: Decides which model, effort level and execution context a task should use, and delegates noisy or simple work to the cheaper plugin subagents (scout, log-triage, reviewer). Use this whenever the user asks which model to use, says token usage or cost is too high, wants to use a cheaper model, asks to delegate or run something in parallel, or is about to start a search-heavy, log-heavy or review task, even if they never mention models.
---

# Model routing

Not every step needs the strongest model. Finding where a function is called, or boiling a 4,000-line test log down to three failures, is high-volume, low-complexity work; an architecture decision is not. Routing the first kind to a small model, in its own context, saves tokens twice: the cheaper model costs less per request, and the noisy output never enters the main conversation. Start simple, though: delegation has a cost too, because a fresh subagent must gather context the main session already has, so it can be slower and use more total tokens on small tasks.

## The main session keeps its model

The prompt cache is per model, so switching the main model mid-task makes the next request re-read the whole context at full price. Do not recommend a mid-task `/model` switch. Recommend one only at a task boundary, right after `/clear`. Put cheaper models in isolated contexts (subagents) instead, which start small and return short summaries.

## Route

Classify the task, then take the matching row.

| Task | Where | Model / effort |
|---|---|---|
| Find files, symbols, callers, usages | `scout` subagent | haiku / low |
| Fetch and digest a docs or web page | `scout` subagent | haiku / low |
| Run tests, builds or linters, or read a big log, and get the failures | `log-triage` subagent | haiku / low |
| Fresh-eyes review of a diff against a spec | `reviewer` subagent | sonnet / medium, no edits |
| Routine edit or well-specified feature | main session | sonnet is enough; suggest `/model sonnet` only after `/clear` |
| Architecture, hard debugging, ambiguous design | main session | strongest model, higher `/effort` |
| Small, and the needed files are already in context | main session, no delegation | a subagent would re-gather what you already have |

If the task spans rows, split it: delegate the noisy part, keep the judgment in the main session.

## Delegate

Use the subagent by name (these ship in this plugin's `agents/` folder) and give it a self-contained brief, because it has not seen the conversation:
- what to find or run, and where
- what to return: "paths and line numbers, no file contents, under 300 words"

If the named agent is not available (the plugin's agents may be namespaced, for example `context-manager:scout`, or not loaded at all), spawn the built-in `general-purpose` agent with `model: haiku` and the same brief instead. Do not fall back to doing the noisy search in the main session unless the task is genuinely small.

Several independent searches can run as parallel subagents. When results come back, use the summary; do not re-read the files it already covered unless something looks wrong.

## Recommend settings, never apply them silently

- To default all subagents to a cheap model, the setting is `CLAUDE_CODE_SUBAGENT_MODEL` (for example `haiku`) under `env` in `settings.json`; `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` makes it override each agent's own `model`. Forcing is blunt, since it also downgrades agents that need more, so mention that. Offer to add it, and use the `update-config` skill only after the user says yes.
- For lighter reasoning on simple tasks, `/effort low` (or `medium`) instead of the default.
- Custom agents in `.claude/agents/` should set `model:` explicitly, or they inherit the main model.

## Reply format

State the route in one line (where, which model, why), then act on it or give the exact command. If you decide not to delegate, say why in a sentence, so the user can see the trade-off was weighed.
