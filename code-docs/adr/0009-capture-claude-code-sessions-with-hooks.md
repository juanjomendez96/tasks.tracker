---
title: "ADR-0009: Capture Claude Code sessions with hooks"
summary: "We will add a stdlib-only script, scripts/claudesessionhook.py, run by Claude Code hooks (SessionStart, SessionEnd, Stop) configured in the checked-in .claude/settings.json. It calls the tracker's REST API with the person's."
type: "adr"
status: "Accepted"
tags: ["adr", "decision"]
aliases: ["ADR-0009", "TT-025"]
related: []
updated: 2026-11-03
---

# ADR-0009: Capture Claude Code sessions with hooks

- **Status:** Accepted
- **Date:** 2026-11-03
- **Change:** TT-025
- **Requirements:** REQ-TT-025-01, REQ-TT-025-08, REQ-TT-025-09, REQ-TT-025-10, REQ-TT-025-12
- **Risks:** RISK-TT-025-01, RISK-TT-025-02
- **Software items:** new Claude Code hook script (`scripts/claude_session_hook.py`, run by Claude Code on the developer's machine), backend API (`backend/app/api`, `backend/app/services`), class A (Tasks Tracker is not a medical device; see `docs/samd/config.md`)
- **Supersedes:** N/A

_Save as `docs/adr/<NNNN>-<slug>.md`. Once Accepted, never edit this file except to set the status to
`Superseded by ADR-NNNN` or `Deprecated`; record a changed decision in a new ADR._

## Context
Claude sessions were recorded only when the model called the MCP tools `start_session` and `end_session`.
Since TT-007 the MCP connection was rejected (token not set), so nothing was recorded; when it worked, the
model passed the claude.ai web session id instead of the Claude Code session UUID, and sessions that ended
abruptly were never closed. A record must not depend on the model remembering to make it.

## Decision
We will add a stdlib-only script, `scripts/claude_session_hook.py`, run by Claude Code hooks (SessionStart,
SessionEnd, Stop) configured in the checked-in `.claude/settings.json`. It calls the tracker's REST API with the
person's personal token from `TRACKER_API_TOKEN`, using the session id, paths and source that Claude Code gives
the hook. It has a 2 second budget, always exits 0, never reads transcript content, and never writes the token.
The model keeps using the MCP tools for notes, the summary and explicit links, with the id the hook hands it.

## Consequences
- Every session is recorded with its real id, even when the model does not call the tools.
- A new software item runs on the developer's machine; it must stay small, dependency-free and tested.
- The tracker being down never blocks Claude Code; such sessions are simply missing (logged locally).
- Other tools than Claude Code are not covered.

## Alternatives considered
- MCP tools only: depends on the model and on the MCP connection; the reason this change exists.
- An MCP client inside the hook: slower to start and needs a dependency.
- Reading transcripts afterwards to rebuild sessions: stores more than needed (D4) and is not live.
