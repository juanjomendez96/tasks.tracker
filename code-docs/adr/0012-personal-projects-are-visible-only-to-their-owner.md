---
title: "ADR-0012: Personal projects are visible only to their owner"
summary: "A project with personalownerid set is that person's personal project (at most one each, a unique column). permissions.projectrole checks it first: the owner is its project admin, and nobody else has any role there, whatever."
type: "adr"
status: "Accepted"
tags: ["adr", "decision"]
aliases: ["ADR-0012", "TT-041"]
related: []
updated: 2026-11-07
---

# ADR-0012: Personal projects are visible only to their owner

- **Status:** Accepted
- **Date:** 2026-11-07
- **Change:** TT-041
- **Requirements:** REQ-TT-041-08, REQ-TT-041-09, REQ-TT-041-10, REQ-TT-041-11, REQ-TT-041-12
- **Risks:** RISK-TT-041-01, RISK-TT-041-02, RISK-TT-041-03, RISK-TT-041-05, RISK-TT-041-06
- **Software items:** Backend API (`services/permissions.py`, `services/projects.py`, `services/memberships.py`), MCP server, Database (class A)
- **Supersedes:** N/A (refines ADR-0004 and the TT-026 access rule; neither is changed for normal projects)

_Once Accepted, never edit this file except to set the status to `Superseded by ADR-NNNN` or `Deprecated`;
record a changed decision in a new ADR._

## Context
TT-041 gives each person a private place for their own to-dos. ADR-0004 makes application auditors
auditors of every project with no stored row, and TT-026 lets application admins manage the access of every
project. Both would expose private to-dos. The maintainer decided (2026-11-06) that personal tasks live in
an ordinary project, one per person, so that boards, columns, the task dialog and the MCP tools are reused.

## Decision
A project with `personal_owner_id` set is that person's personal project (at most one each, a unique column).
`permissions.project_role` checks it first: the owner is its project admin, and **nobody else has any role
there, whatever memberships exist and whatever their application role** (admin, auditor, user).
`visible_clause` excludes other people's personal projects for everyone, application auditors included.
`can_see` (the SSE filter), `authorize` and `role_for` build on `project_role`, so every service, route,
MCP tool and the live stream follow the rule without their own checks. The owner holds no membership row.

The paths that hand out access refuse personal projects: the members API and board roles (also for
application admins under TT-026), the first admin's grant to every project, and the Users page's project list.
A personal project cannot be deleted or archived. It is created on first use, with the slug
`personal-<username>`, and the word `personal` as a project reference means the caller's own.

## Alternatives considered
- A membership row for the owner: member lists, the Users page and People would show the project, and an application admin could change it from the Access view.
- Filtering personal projects in each service: many places to forget (RISK-TT-041-03).
- A separate entity for personal tasks: duplicates boards, the dialog and the MCP tools (rejected by the maintainer).
- Letting application admins or auditors read personal projects for audit: breaks the feature's promise; the security trail keeps action names and ids instead (RISK-TT-041-06).

## Consequences
- Application admins and auditors cannot see, audit, manage or delete personal projects. Data in a removed
  person's personal project stays in the database, readable by nobody through the application.
- `project_role` reads the project's owner on every check (one joined query instead of one membership query).
- Security events made in a personal project (exports, report schedules) still appear in the security trail,
  with ids and action names only.
- A project created earlier with the slug `personal` is reachable only by id (RISK-TT-041-07).
- SOUP: none.
- Verification: see `specs/TT-041/verification.md`.

## Architecture view
Inline Graphviz in `specs/TT-041/design.md` ("Access rule") shows the order of the checks.
