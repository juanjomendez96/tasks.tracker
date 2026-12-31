---
title: "TT-082 Design"
summary: "Keep the current roadmap period label whole at the rail edge."
type: "spec"
status: "approved"
tags: ["spec", "tt-082"]
aliases: []
related: ["[[specs/TT-082/scope]]"]
updated: 2026-12-30
---

# Design

## Decision

Keep the active period label in a rail-adjacent sticky layer that can extend to the period boundary. Place following labels at their date positions with only the minimum horizontal offset needed to clear the active label. Determine the active period from the existing timeline scroll geometry. Preserve label order and suppress duplicated active-label rendering.

This fixes the existing label's sticky containing block, which currently ends at the period wrapper and can pull a long label behind the rail near month-end. No new dependency or interface is needed.

Rejected alternatives:

- Increasing every period wrapper width independently can create collisions and moves labels without tracking the active period.
- Shortening or clipping month names fails REQ-TT-073-17.
- Changing the existing failing assertion would hide the defect.

## Tasks

1. Add deterministic phone coverage for the existing month-end repro and the other side of a month boundary. Keep the existing threshold unchanged and verify adjacent labels do not overlap.
2. Run the new tests and confirm they fail against current behavior, then implement the active-label sticky layer and minimal adjacent offset.
3. Run focused browser checks, full make check, trace check, and inspect screenshot evidence.
4. Update the roadmap feature guide, UI module guide, CLAUDE.md, and project traceability matrix.
