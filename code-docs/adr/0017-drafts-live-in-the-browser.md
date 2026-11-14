---
title: "ADR-0017: Drafts of tasks and ideas live in the browser, per person"
summary: "We keep drafts in guarded localStorage under tt.drafts.<username>, as a per-person view preference like collapsed columns and Home's folded groups: not on the server, not in the URL. One pure module (lib/drafts.ts) owns the."
type: "adr"
status: "Accepted"
tags: ["adr", "decision"]
aliases: ["ADR-0017", "TT-072"]
related: []
updated: 2026-11-13
---

# ADR-0017: Drafts of tasks and ideas live in the browser, per person

- **Status:** Accepted
- **Date:** 2026-11-13
- **Change:** TT-072
- **Requirements:** REQ-TT-072-01, REQ-TT-072-02, REQ-TT-072-08, REQ-TT-072-13
- **Risks:** RISK-TT-072-01, RISK-TT-072-02, RISK-TT-072-03, RISK-TT-072-04
- **Software items:** Frontend (class A)
- **Supersedes:** N/A

_Once Accepted, never edit this file except to set the status to `Superseded by ADR-NNNN` or `Deprecated`;
record a changed decision in a new ADR._

## Context
The task and idea dialogs edit each field in place and save it with one `PATCH`. Text typed but not saved was
lost when the dialog closed or the page reloaded, and nothing told a saved field from a typed one. The
maintainer decided (2026-11-13) that drafts are kept per person, in the browser first.

## Decision
We keep drafts in guarded `localStorage` under `tt.drafts.<username>`, as a per-person view preference like
collapsed columns and Home's folded groups: not on the server, not in the URL. One pure module
(`lib/drafts.ts`) owns the format and the limits (100,000 characters per draft, 50 drafts, 30 days). A draft
remembers the saved text it started from, so a change from elsewhere is announced and never overwritten.

## Alternatives considered
- Drafts on the server (follow the person across devices): a table, routes, MCP coverage and cleanup; deferred
  until someone asks.
- Saving every keystroke with `PATCH`: fills the task history with rows.
- A prompt when leaving: blocks the dialog and still loses work on a reload.

## Consequences
- Drafts do not follow the person to another browser or device.
- Drafts sit in plain text in the browser profile for up to 30 days (RISK-TT-072-04).
- Two tabs on the same draft: last write wins, never over a focused editor.
