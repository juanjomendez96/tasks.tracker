---
title: "Risk analysis: TT-052"
summary: "Risk of TT-052: The desktop layout or drag changes by accident; A swipe moves a card by mistake; The phone tests slow every push."
type: "spec"
status: "done"
tags: ["spec", "tt-052"]
aliases: ["TT-052"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-052

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-052-01: The desktop layout or drag changes by accident
- **Category:** usability (regression)
- **Hazard / threat:** a phone rule leaks to desktop widths, or the new sensors change mouse drags.
- **Sequence of events:** a class without the `max-md:` prefix; `MouseSensor` behaving differently from `PointerSensor` for a mouse.
- **Harm:** the daily desktop board breaks; drags stop working.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-052-10 (a desktop test that the phone controls are absent, plus the whole existing desktop suite, including the drag tests, unchanged)
- **Residual risk:** acceptable.

### RISK-TT-052-02: A swipe moves a card by mistake
- **Category:** data integrity (unintended change)
- **Hazard / threat:** on a touch screen a scroll gesture is read as a drag and drops a card in another column.
- **Sequence of events:** cards with `touch-action: none` and a distance-only activation constraint.
- **Harm:** a task changes column without the person noticing (it is in the history, but wrong).
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-052-03 (touch drags need a 250ms hold; a swipe scrolls), REQ-TT-052-04 (a deliberate picker for moves)
- **Residual risk:** acceptable.

### RISK-TT-052-03: The phone tests slow every push
- **Category:** process
- **Hazard / threat:** the phone project reruns the whole suite or adds minutes to the pre-push hook.
- **Sequence of events:** a project without `testMatch`, or many slow phone tests.
- **Harm:** pushes get slower; people skip the hook.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-052-09 (only the core flows run on the phone, from `tests/phone/` only; the desktop projects ignore that folder)
- **Residual risk:** acceptable.
