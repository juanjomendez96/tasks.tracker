---
title: "TT-082 Requirements"
summary: "Restore full visibility of the active roadmap period label at phone boundaries."
type: "spec"
status: "approved"
tags: ["spec", "tt-082"]
aliases: []
related: ["[[specs/TT-082/scope]]"]
updated: 2026-12-30
---

# Requirements

### REQ-TT-082-01 — Keep the current period label beside the rail

- **Statement:** When a phone roadmap is scrolled so that a labelled period is at the left edge, the frontend shall keep that period's full label visible beside the task rail until the next labelled period reaches the left edge, without overlapping the next label.
- **Type:** Usability.
- **Source:** Scope and RISK-TT-082-01.
- **Acceptance criteria:**
  - The existing month-end regression assertion passes without changing its threshold.
  - Deterministic phone tests verify the label before and after a period boundary and verify that the neighboring label remains readable without overlap.
  - The behavior stays correct at desktop and phone layouts covered by the existing roadmap test suite.
