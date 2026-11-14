---
title: "Requirements: TT-068"
summary: "Requirements of TT-068: Three cards under My tasks, My projects beside them; One column below 1100px; An empty weekly chart is one line and 3 more."
type: "spec"
status: "done"
tags: ["spec", "tt-068"]
aliases: ["TT-068"]
related: []
updated: 2026-11-07
---

# Requirements: TT-068

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 6 requirements._

### REQ-TT-068-01: Three cards under My tasks, My projects beside them
- **Statement:** WHEN a signed-in person opens `/` on a screen at least 1100px wide, the UI shall show My tasks and, under it in the main column, the cards My numbers, Ideas and Claude and Recent activity in that reading order, each a bordered card like My tasks, and a side column of at most 360px, narrower than the main column, holding only My projects.
- **Type:** functional (UI)
- **Source:** ticket "Main column", "Right column"; scope D1-D3
- **Acceptance criteria:**
  - The regions in reading order are Needs attention, My tasks, My numbers, Ideas and Claude, Recent activity, My projects; the three cards start below My tasks' bottom edge and left of the side column; the side column holds only My projects and sits right of My tasks, at most 360px and narrower than it; drill-downs, `numbers=`, `attention=`, links and Show more still work.

### REQ-TT-068-02: One column below 1100px
- **Statement:** WHILE the viewport is narrower than 1100px, the UI shall show Home in one column in the order strip, My tasks, My numbers, Ideas and Claude, Recent activity, My projects, and on a phone without the page scrolling sideways.
- **Type:** functional (UI)
- **Source:** ticket "Small screens"; scope D4; TT-052
- **Acceptance criteria:**
  - On a phone each block is under the previous one at the same left edge; the page's scroll width is not wider than the screen; the phone page-frame test passes.

### REQ-TT-068-03: An empty weekly chart is one line
- **Statement:** IF every week in My numbers has 0 finished tasks, THEN the UI shall show the single line "Nothing finished in the last N weeks" (N the number of weeks) instead of the chart.
- **Type:** functional (UI)
- **Source:** ticket "Follow-up from TT-066"; scope D5
- **Acceptance criteria:**
  - A new account sees the line and no week buttons; an account with a finished task still sees the chart.

### REQ-TT-068-04: My tasks groups fold, all at once too, and stay folded
- **Statement:** WHEN the person clicks a My tasks group heading, or Collapse all / Expand all in the My tasks toolbar, the UI shall fold or open that group (or every group shown), keep the heading with the group's task count, and keep the choice for that person in this browser after a reload.
- **Type:** functional (UI)
- **Source:** ticket "Collapse each group", "Collapse all / Expand all", "Remembered"; scope D6, D7, D10
- **Acceptance criteria:**
  - The heading button has `aria-expanded` and `aria-controls` naming the group's list; folded, the rows are gone and the heading reads "<group> · n"; Collapse all folds every group, Expand all opens them; a reload keeps a folded group folded; on a phone the heading is at least 44px tall.

### REQ-TT-068-05: Long groups and long lists stay short
- **Statement:** WHILE a group has more than 5 shown tasks, the UI shall show its first 5 and a "Show N more" row that shows the rest; and WHILE grouping by due date with more than 15 tasks shown, the UI shall start Later and No due date folded and Overdue and Today open, unless the person chose otherwise for that group.
- **Type:** functional (UI)
- **Source:** ticket "Long groups"; scope D8, D9
- **Acceptance criteria:**
  - A group of 8 shows 5 rows and "Show 3 more", then 8 rows and "Show fewer"; by due date with a long list, Later and No due date are folded and Overdue is open.

### REQ-TT-068-06: A strip tile opens its groups
- **Statement:** WHILE a Needs attention tile narrows My tasks, the UI shall show every group that holds its tasks open, without changing the folds the person stored.
- **Type:** functional (UI)
- **Source:** ticket "Highlights still work"; scope D11
- **Acceptance criteria:**
  - A folded group with an overdue task opens when Overdue is on and shows the task; turning the tile off folds it again.
