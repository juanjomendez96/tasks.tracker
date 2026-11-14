---
title: "Risk analysis: TT-057"
summary: "Risk of TT-057: A link tells about something the viewer cannot see; Back and Forward stop doing what people expect; Blocked storage breaks the canvas."
type: "spec"
status: "done"
tags: ["spec", "tt-057"]
aliases: ["TT-057"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-057

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-057-01: A link tells about something the viewer cannot see
- **Category:** security
- **Hazard / threat:** a shared link with `?task=`, `?idea=` or `?user=` shows an error, a title or a different message for an item that exists but is hidden, so the viewer learns it exists.
- **Sequence of events:** the page fetches the id directly and shows the 404, or treats "hidden" differently from "deleted".
- **Harm:** existence of a hidden item disclosed.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-057-06 (the id is only looked up in data the server already sent to this viewer; hidden and deleted look the same: nothing opens, no error, the parameter is dropped)
- **Residual risk:** acceptable.

### RISK-TT-057-02: Back and Forward stop doing what people expect
- **Category:** usability
- **Hazard / threat:** every dialog adds a history entry that Close leaves behind, so Back seems to do nothing, or Back leaves the page while a dialog is open.
- **Sequence of events:** dialogs pushed on open and replaced on close.
- **Harm:** confusion; extra clicks.
- **Severity:** negligible  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-057-07 (open pushes one entry; Close goes back over it; switching tasks inside the dialog replaces)
- **Residual risk:** acceptable.

### RISK-TT-057-03: Blocked storage breaks the canvas
- **Category:** usability
- **Hazard / threat:** private windows or blocked site data make `localStorage` throw, and the canvas fails to render.
- **Sequence of events:** an unguarded read or write.
- **Harm:** the canvas cannot be used.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-057-04 (every access guarded; a bad or missing value means the start position)
- **Residual risk:** acceptable.
