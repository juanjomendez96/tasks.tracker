---
title: "Requirements: TT-065"
summary: "Requirements of TT-065: Tasks I finished per week; My lead time; My ideas that became tasks and 6 more."
type: "spec"
status: "done"
tags: ["spec", "tt-065"]
aliases: ["TT-065"]
related: []
updated: 2026-11-07
---

# Requirements: TT-065

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 9 requirements._

### REQ-TT-065-01: Tasks I finished per week
- **Statement:** WHEN a person asks for `GET /api/me/home` with a time zone, the system shall return, for this week and each of the 4 weeks before it on that time zone, the tasks assigned to them, in projects they can see, whose first entry into a done column falls in that week, the count being the list's length.
- **Type:** functional, security
- **Source:** ticket "My numbers / Finished"; scope D17, D18, D20
- **Acceptance criteria:**
  - A task of mine first done this week counts this week; moved back and done again it still counts once, in its first week; one done 2 weeks ago counts in that week; one done 6 weeks ago in no week.
  - A task of someone else, and my task in a project I can no longer see, never count.

### REQ-TT-065-02: My lead time
- **Statement:** WHEN a person asks for `GET /api/me/home`, the system shall return the median and 85th percentile lead time, in days, of the tasks assigned to them whose first done entry falls in the last 30 days, computed as Analytics' lead time, with the tasks of the sample.
- **Type:** functional
- **Source:** ticket "My numbers / My lead time"; scope D19
- **Acceptance criteria:**
  - Tasks done 2 and 4 days after they were created give a median of 3.0 and Analytics' p85; with no sample both are null.

### REQ-TT-065-03: My ideas that became tasks
- **Statement:** WHEN a person asks for `GET /api/me/home`, the system shall return the ideas they invented, in projects they can see, that were promoted in the last 30 days and are still promoted, each with its number of tasks and of tasks done.
- **Type:** functional, security
- **Source:** ticket "My ideas that became tasks"; scope D21
- **Acceptance criteria:**
  - My idea promoted today into two tasks, one done, is listed with 1 of 2 done; an idea invented by someone else and my idea that is still open are not; after losing access to the project it is not.

### REQ-TT-065-04: My open ideas
- **Statement:** WHEN a person asks for `GET /api/me/home`, the system shall return at most 5 of the ideas they invented with status new or exploring, newest first, in projects they can see, and how many there are in all.
- **Type:** functional, security
- **Source:** ticket "My open ideas"; scope D22
- **Acceptance criteria:**
  - With 6 open ideas of mine, the 5 newest are listed and the total is 6; another person's idea, a discarded one and one in a project I cannot see are not.

### REQ-TT-065-05: What Claude is running for me
- **Statement:** WHEN a person asks for `GET /api/me/home`, the system shall return at most 5 of their own open Claude sessions without a parent, newest first, each with its project, branch, start time and its open background agents, and never a session owned by someone else.
- **Type:** functional, security
- **Source:** ticket "Claude"; scope D23
- **Acceptance criteria:**
  - My open session lists its open agent under it; my ended session is not listed; an application admin does not see another person's open session in the same project.

### REQ-TT-065-06: Claude reads the new blocks
- **Statement:** WHEN Claude calls `get_home`, the system shall return the same `numbers` and `ideas_and_claude` as `GET /api/me/home` for the token owner.
- **Type:** functional
- **Source:** ticket "API"
- **Acceptance criteria:**
  - The tool's `numbers` and `ideas_and_claude` equal the REST answer.

### REQ-TT-065-07: My numbers block
- **Statement:** WHILE Home is shown, the UI shall show a My numbers block with the tasks finished in each of the 5 weeks, the median and p85 lead time and the ideas that became tasks, and WHEN a number is clicked the UI shall show the list behind it (its length equal to the number), kept in the URL.
- **Type:** functional (UI)
- **Source:** ticket "My numbers"; scope D24, D25
- **Acceptance criteria:**
  - Clicking this week's count lists my task, which links to its board; the lead time and ideas lists open the same way; Back closes the list.

### REQ-TT-065-08: Ideas and Claude block
- **Statement:** WHILE Home is shown, the UI shall show an Ideas and Claude block with my open ideas (status badge, `#id`, a link that opens the idea's dialog) and a link to all of them filtered by me as inventor, and my running Claude sessions (project, branch, how long it has run, agents) with a link to the Sessions page, and IF either list is empty THEN the UI shall say so ("Claude isn't running anything for you.").
- **Type:** functional (UI)
- **Source:** ticket "Ideas and Claude"; scope D22, D23
- **Acceptance criteria:**
  - Clicking an idea opens its dialog on All ideas; "All my ideas" filters by inventor me; a session links to Sessions; a new account sees both empty states.

### REQ-TT-065-09: All five blocks on a phone
- **Statement:** WHILE the viewport is narrower than 768px, the UI shall show the five Home blocks in one column without scrolling the page sideways.
- **Type:** functional (UI)
- **Source:** ticket "Layout"; TT-052
- **Acceptance criteria:**
  - The phone page-frame check passes for `/`; My numbers and Ideas and Claude are under To do.
