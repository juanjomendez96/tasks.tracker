---
title: "Requirements: TT-060"
summary: "Requirements of TT-060: Rows go by the start the bar is drawn from; Ties go to the due date, then the board order; Subtasks stay under their parent and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-060"]
aliases: ["TT-060"]
related: []
updated: 2026-11-07
---

# Requirements: TT-060

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 4 requirements._

### REQ-TT-060-01: Rows go by the start the bar is drawn from
- **Statement:** WHEN the roadmap is built, the system shall order the bars inside each board lane by the start each bar is drawn from (the start date, else the creation day), earliest first.
- **Type:** functional
- **Source:** ticket "Ordering rules"; D1
- **Acceptance criteria:** a task without a start date created early sits above a task that starts later, whatever their board order.

### REQ-TT-060-02: Ties go to the due date, then the board order
- **Statement:** WHEN two bars in a lane start on the same day, the system shall put the earlier due date first, and on the same due date shall keep the board order (column, position, id).
- **Type:** functional
- **Source:** ticket; D2
- **Acceptance criteria:** same start: due date decides; same start and due: column then position.

### REQ-TT-060-03: Subtasks stay under their parent
- **Statement:** WHILE a subtask's parent is in the same lane, the system shall place the subtask directly under its parent, its parent's subtasks ordered by start among themselves; a subtask whose parent has no bar shall take its own place by start.
- **Type:** functional
- **Source:** ticket; D3
- **Acceptance criteria:** a subtask starting before the tasks above its parent stays under the parent.

### REQ-TT-060-04: The page shows the earliest bar on the first row
- **Statement:** The roadmap page shall show the rows in the order the server gives, so the first row of a lane is the bar that starts earliest.
- **Type:** functional
- **Source:** ticket "Tests first"
- **Acceptance criteria:** on a seeded project whose board order is the reverse of the start dates, the first row is the earliest.
