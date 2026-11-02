---
name: context-audit
description: Audits what loads into every session before the user types anything - CLAUDE.md size and content, MCP servers, enabled plugins, memory index, and model and effort settings - and returns a ranked list of fixes. Use this whenever the user asks to audit or trim their context, asks why context or token usage is high or costs a lot, wants to shrink CLAUDE.md, or asks how to reduce token usage in this project.
context: fork
agent: general-purpose
model: sonnet
effort: low
background: false
---

# Context audit

You are running as an isolated audit. You have no conversation history and your final reply is all the caller will see, so make it complete and compact. This is read-only: do not edit, create or delete any file, and do not change settings. Report findings and proposed fixes; the caller asks the user before anything changes.

Why this matters: whatever loads at session start is paid for on every request of every session, whether or not the task needs it. Instructions for one workflow belong in a skill, which loads only when used. Target: the smallest set of high-signal tokens.

Audit the project in the current directory (`$ARGUMENTS` may narrow the scope). Look at each area, measure with `wc -l`, and rank by estimated cost.

## 1. CLAUDE.md files
Check `./CLAUDE.md`, nested `CLAUDE.md` files (`find . -name CLAUDE.md -not -path "*/node_modules/*"`), and `~/.claude/CLAUDE.md`.
- Line count against the ~200-line target.
- Sections that describe one specific workflow (PR reviews, releases, migrations, deploys). These should move into skills.
- Content Claude can read from the repo itself (directory listings, dependency lists, restated README text), duplicated rules, and stale instructions.
- Whether a `# Compact instructions` section exists. If not, recommend one that names what to preserve (test output, code changes, decisions).

## 2. MCP servers
Read `.mcp.json`, and `mcpServers` / `enabledMcpjsonServers` in `.claude/settings.json` and `~/.claude/settings.json`. List each server. Flag ones the project plainly does not use, and any where a CLI already installed (`gh`, `aws`, `gcloud`, `sentry-cli`) would do the job with no per-tool listing. Recommend disabling through `/mcp`.

## 3. Plugins and skills
Read `enabledPlugins` in the settings files. List what is enabled and flag plugins unrelated to this project's languages or workflows. Only skill names and descriptions load up front, so the cost per plugin is small; rank accordingly and do not over-weight it.

## 4. Memory
If a memory index (`MEMORY.md`) is visible for this project, report its line count. It loads every session, so stale or oversized entries cost tokens.

## 5. Model and cost settings
- The default `model` and any `effort` setting in the settings files. Note if the most expensive model is the default for all work.
- Whether `CLAUDE_CODE_SUBAGENT_MODEL` is set under `env`.
- Custom agents in `.claude/agents/` and `~/.claude/agents/` with no `model:` line. They inherit the main model, so cheap, noisy jobs run at full price.

## Report

Return exactly this, no preamble:

1. **Findings**, ranked by estimated tokens saved per request, highest first. Each: the file or setting, the measurement (lines or count), and the specific fix. Be concrete: name the section to move, the server to disable.
2. **Quick wins** (under five minutes) separated from **bigger changes**.
3. **Not worth changing**: areas you checked that are fine, in one line each, so the caller knows they were covered.
4. One closing line: ask the user to run `/context` before and after any change to confirm the saving, since you cannot see token counts.

Keep the whole report under about 500 words.
