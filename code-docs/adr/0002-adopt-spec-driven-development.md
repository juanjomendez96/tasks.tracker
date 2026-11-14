---
title: "ADR-0002: Adopt spec-driven development for changes"
summary: "We will run each change through the spec-driven flow in docs/samd/sdlc.md. Each task with a key (for example TT-004) gets a folder specs/TT-004/ with scope, requirements, risk, design, tasks, verification and a log. Requirement,."
type: "adr"
status: "Accepted"
tags: ["adr", "decision"]
aliases: ["ADR-0002", "TT-005"]
related: []
updated: 2026-11-02
---

# ADR-0002: Adopt spec-driven development for changes

- **Status:** Accepted
- **Date:** 2026-11-02
- **Change:** TT-005
- **Requirements:** N/A (process decision; it sets how changes are documented, not a software requirement)
- **Risks:** N/A
- **Software items:** Tasks Tracker, all items (Backend API, MCP server, Frontend, Database), all Class A
- **Supersedes:** N/A

_Save as `docs/adr/<NNNN>-<slug>.md`. Once Accepted, never edit this file except to set the status to
`Superseded by ADR-NNNN` or `Deprecated`; record a changed decision in a new ADR._

## Context
Changes so far were built from a ticket, a branch and a pull request. The reasons for a change, what
it was meant to do and how it was checked had to be read back from the diff and the conversation.
The project is a personal Kanban and is not a medical device. It still benefits from the same
discipline: a change should be able to answer what was asked, what was decided, what was built and
how it was proven. The `sdd` skill in `.agents/skills/sdd/` provides that layout.

## Decision
We will run each change through the spec-driven flow in [docs/samd/sdlc.md](../samd/sdlc.md). Each
task with a key (for example `TT-004`) gets a folder `specs/TT-004/` with scope, requirements, risk,
design, tasks, verification and a log. Requirement, risk and test ids derive from the key. Gates G1
to G4 are approved by the maintainer; for Class A changes G2 and G3 can be one approval. The traceability check
(`trace_check.py --key <KEY>`) must be clean before the PR is created. All software items are IEC 62304
Class A, and the regulated sections are marked not applicable.

## Alternatives considered
- Keep the ad-hoc flow of ticket, branch and PR: cheap, but the record of a change depends on memory.
- Apply the full medical-device QMS (hazard files, signed approvals, DHF): not applicable, because
  the project is not a medical device and has no regulatory obligation.
- Write specs only for large changes: the reason for a small change is as hard to recover later,
  and the check is cheap once the folder exists.

## Consequences
- Each change has a folder and a log, so its history can be read without the conversation.
- Test names carry requirement ids, so the trace check can find gaps mechanically.
- Extra writing per change, kept short for Class A. The gates add a pause before the build.
- Safety, security, privacy and data integrity are screened in `risk.md`, and the screen is the
  place to record a "yes" when a change touches them.
- SOUP: no third-party component is added by this decision.
- Verification: the trace check and the test suite are the evidence; the trace check is not part of
  CI today.

## Architecture view
Not needed: the decision is a process, and the text above is enough.
