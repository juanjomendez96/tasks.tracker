---
title: "Risk analysis: TT-054"
summary: "Risk of TT-054: The desktop sidebar changes by accident; Navigation unreachable on a phone."
type: "spec"
status: "done"
tags: ["spec", "tt-054"]
aliases: ["TT-054"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-054

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-054-01: The desktop sidebar changes by accident
- **Category:** usability (regression)
- **Hazard / threat:** the phone branch leaks to desktop widths, or the restructured sidebar loses its rail, peek or remembered state.
- **Sequence of events:** a class without `max-md:`; the phone check reading the wrong width.
- **Harm:** the daily desktop navigation breaks.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-054-03 (a desktop guard plus the existing sidebar, user menu and search tests unchanged)
- **Residual risk:** acceptable.

### RISK-TT-054-02: Navigation unreachable on a phone
- **Category:** usability
- **Hazard / threat:** with no rail, a page is reached only through a menu that does not open, stays open over the page or lacks an entry.
- **Sequence of events:** the drawer not closing after navigation; the account menu or search missing from the top bar.
- **Harm:** the person cannot move between pages or sign out on a phone.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-054-01, REQ-TT-054-02
- **Residual risk:** acceptable.
