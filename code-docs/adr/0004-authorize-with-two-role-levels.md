---
title: "ADR-0004: Authorize with two role levels enforced in services"
summary: "We will store the application role (admin, user or auditor) on the user. We will store project roles (admin, editor, reviewer, auditor) as memberships, and board roles (editor, reviewer, auditor) as optional overrides of the."
type: "adr"
status: "Proposed"
tags: ["adr", "decision"]
aliases: ["ADR-0004", "TT-007"]
related: []
updated: 2026-11-03
---

# ADR-0004: Authorize with two role levels enforced in services

- **Status:** Proposed
- **Date:** 2026-11-03
- **Change:** TT-007
- **Requirements:** REQ-TT-007-26, REQ-TT-007-28, REQ-TT-007-31, REQ-TT-007-32, REQ-TT-007-33, REQ-TT-007-34, REQ-TT-007-35, REQ-TT-007-36, REQ-TT-007-37, REQ-TT-007-38, REQ-TT-007-39, REQ-TT-007-40, REQ-TT-007-41, REQ-TT-007-49
- **Risks:** RISK-TT-007-08, RISK-TT-007-12, RISK-TT-007-13
- **Software items:** Backend API (class A), MCP server (class A), Frontend (class A, display only), Database (class A)
- **Supersedes:** N/A

_Save as `docs/adr/0004-authorize-with-two-role-levels.md`. Once Accepted, never edit this file except to set the status to
`Superseded by ADR-NNNN` or `Deprecated`; record a changed decision in a new ADR._

## Context
Every person who uses the app needs a role. The ticket asks for two levels: one application role for
the whole instance, and roles inside each project. A board may give someone a different role from the
project's, but it may not create a second administrative level. Before this change every caller could
do everything, so a missing check in one route was not visible to anyone.

Routers, MCP tools and the live-update stream all reach the same data. If each checked access on its
own, they could disagree.

## Decision
We will store the application role (`admin`, `user` or `auditor`) on the user. We will store project
roles (`admin`, `editor`, `reviewer`, `auditor`) as memberships, and board roles (`editor`, `reviewer`,
`auditor`) as optional overrides of the project role on one board.

Application auditors are project auditors everywhere, derived at request time with no rows. Application
admins have no project role of their own. A person who has no role on a project gets "not found" for
that project, so the project's existence is not revealed.

We will decide access in one module, `services/permissions.py`. Every service function takes the
principal as its second argument and calls `authorize` (or filters with `visible_clause`) before it
reads or writes. Routers and MCP tools do not check roles. The live-update stream asks `can_see` for
each event before it sends it.

## Alternatives considered
- One flat role per user: cannot express a different role on each project.
- A role table with one row per permission: more code than two levels need.
- Check in the routers: duplicated, and easy to miss on one route.
- Check in the UI: hides buttons but is not a control.
- Membership rows for every project for application auditors: stale rows when projects are created or roles removed.
- A permission cache: a removed member would keep access until the cache expired.
- A board admin role: a second administrative level that the ticket excludes.

## Consequences
- A change of role or membership applies on the next request, and the stream drops events the person
  may no longer see.
- Every new service function needs a principal argument and a permission call. A test lists the routes
  and fails when one lacks `current_principal`, which catches the common mistake (RISK-TT-007-08).
- The UI still shows some controls to people who may not use them (reviewers and auditors see edit
  controls on some screens). The server refuses those writes, so this is a usability gap, not an
  access gap. Hiding them is a follow-up, not part of this change.
- Project memberships and board overrides are two tables to query, not one. This is accepted for the
  simpler rule set.
- SOUP: none.
- Verification: see `specs/TT-007/verification.md`.

## Architecture view
Inline Graphviz in `specs/TT-007/design.md` (section "Permission flow") shows the order of the checks.
