---
title: "ADR-0001: Record architecture decisions"
summary: "We will record each architecturally significant decision as an ADR in docs/adr/, numbered in order and named NNNN-<slug>.md, using the template in .agents/skills/sdd/assets/templates/adr.md. An ADR states the context, the."
type: "adr"
status: "Accepted"
tags: ["adr", "decision"]
aliases: ["ADR-0001", "TT-005"]
related: []
updated: 2026-11-02
---

# ADR-0001: Record architecture decisions

- **Status:** Accepted
- **Date:** 2026-11-02
- **Change:** TT-005
- **Requirements:** N/A (documentation decision; no software requirement)
- **Risks:** N/A
- **Software items:** Tasks Tracker, all items (Backend API, MCP server, Frontend, Database), all Class A
- **Supersedes:** N/A

_Save as `docs/adr/<NNNN>-<slug>.md`. Once Accepted, never edit this file except to set the status to
`Superseded by ADR-NNNN` or `Deprecated`; record a changed decision in a new ADR._

## Context
Some decisions shape the whole project: the stack, how the MCP server talks to the services, how
keys and boards work, how releases are versioned. The reasons behind them are easy to lose. They are
spread across commit messages, pull requests and the head of one person, and a later change can undo
a decision without anyone noticing that it was one.

## Decision
We will record each architecturally significant decision as an ADR in `docs/adr/`, numbered in order
and named `NNNN-<slug>.md`, using the template in `.agents/skills/sdd/assets/templates/adr.md`. An ADR
states the context, the decision, the alternatives considered and the consequences. A new ADR starts
as `Proposed` and the maintainer sets it to `Accepted`. An accepted ADR is never edited; a changed
decision gets a new ADR that supersedes it.

## Alternatives considered
- Keep decisions only in commit messages and pull requests: hard to find and not reviewed as a unit.
- A wiki outside the repository: drifts from the code and is not versioned with it.
- Decision notes in `CLAUDE.md`: useful for rules that Claude must follow every session, but too
  long and too unstructured for the reasons behind a decision.

## Consequences
- Decisions are versioned and reviewed with the code that implements them.
- Each ADR costs a short write-up, so only significant decisions get one. Other decisions stay a row
  in the design of the change that made them.
- The `sdd` trace check reads ADRs cited by a spec and reports one that is missing, numbered twice,
  or still `Proposed` after G3.
- No effect on safety, security, privacy, data integrity or SOUP. This is a documentation practice.

## Architecture view
Not needed: the decision is a practice, and the text above is enough.
