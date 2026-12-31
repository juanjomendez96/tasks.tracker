---
title: "TT-082 Risk"
summary: "Risk analysis for the phone roadmap sticky label correction."
type: "spec"
status: "approved"
tags: ["spec", "tt-082"]
aliases: []
related: ["[[specs/TT-082/scope]]"]
updated: 2026-12-30
---

# Risk analysis

| ID | Hazard or failure mode | Effect | Control | Residual risk |
|---|---|---|---|---|
| RISK-TT-082-01 | The active period label remains hidden behind the rail or overlaps its next label at a period boundary. | A user may misread the timeline's dates while planning tasks. | REQ-TT-082-01 requires deterministic phone boundary coverage, preserves the existing failing regression threshold, and checks adjacent label separation. | Low. The header is informational and task dates and details remain accessible. |
