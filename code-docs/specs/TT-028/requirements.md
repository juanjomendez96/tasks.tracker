---
title: "Requirements: TT-028"
summary: "Requirements of TT-028: Days zoom; Bars and drags follow the Days scale; The timeline is drawn whatever its size."
type: "spec"
status: "done"
tags: ["spec", "tt-028"]
aliases: ["TT-028"]
related: []
updated: 2026-11-13
---

# Requirements: TT-028

_EARS wording. Status: draft for gate G2. Total: 3 requirements._

### REQ-TT-028-01: Days zoom
- **Statement:** WHEN a project admin picks Days on the roadmap, the timeline shall draw 40 px per day, label every day in the header, and keep `zoom=day` in the URL.
- **Type:** functional
- **Source:** scope.md D1, D2, D3
- **Acceptance criteria:**
  - The Days button is pressed, the URL holds `zoom=day`, and the timeline reports 40 px per day; a reload keeps it.
  - Each day of the window has a header label; the 1st of a month names the month.
  - Two milestones one day apart have chips at least 40 px apart.

### REQ-TT-028-02: Bars and drags follow the Days scale
- **Statement:** WHILE the zoom is Days, bars, milestones, the today line and drags shall use the same 40 px per day, so dragging a bar by one day moves its dates by exactly one day.
- **Type:** functional
- **Source:** scope.md
- **Acceptance criteria:**
  - Dragging a bar by 40 px saves start and due dates one day later, as one PATCH recorded in the history.

### REQ-TT-028-03: The timeline is drawn whatever its size
- **Statement:** IF the timeline canvas would exceed the browser's canvas limits at the screen's pixel density, THEN the timeline shall draw at pixel ratio 1 instead of failing to draw.
- **Type:** reliability
- **Source:** RISK-TT-028-01 control
- **Acceptance criteria:**
  - A unit-level check: at Days over 24 months with pixel ratio 2, the chosen ratio is 1; at Months over 6 months it stays at the screen's ratio.
- **Superseded (2026-11-13):** by REQ-TT-073-05, approved by the maintainer at TT-073 G2+G3: the canvas is the size of the view, so it is always drawn, at the screen's pixel ratio. Its test is now TEST-TT-073-07, which checks the new rule.
