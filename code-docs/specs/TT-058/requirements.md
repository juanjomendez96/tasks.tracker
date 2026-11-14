---
title: "Requirements: TT-058"
summary: "Requirements of TT-058: Every idea shows its status as a badge; Badge colours are readable in every theme; The badge changes the status from the list and 9 more."
type: "spec"
status: "done"
tags: ["spec", "tt-058"]
aliases: ["TT-058"]
related: []
updated: 2026-11-07
---

# Requirements: TT-058

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 12 requirements._

### REQ-TT-058-01: Every idea shows its status as a badge
- **Statement:** The Ideas page shall show each idea's status as a coloured badge (New, Exploring, Turned into tasks, Discarded, or Done per REQ-TT-058-07) on every list row and board card, and the idea dialog shall show the same badge as its status picker.
- **Type:** functional
- **Source:** ticket "Status visible on every idea"
- **Acceptance criteria:** a new, an exploring, a promoted and a discarded idea each show their badge on the All tab; the dialog shows it.

### REQ-TT-058-02: Badge colours are readable in every theme
- **Statement:** The status badge shall use theme tokens only, and its text shall reach 4.5:1 (7:1 in High contrast) on its tinted background in all 8 presets, light and dark.
- **Type:** usability
- **Source:** ticket; D9
- **Acceptance criteria:** the unit test computes ink against each tint for every preset and mode.

### REQ-TT-058-03: The badge changes the status from the list
- **Statement:** WHEN a person picks a status from an idea's badge menu, the system shall save it with the same `PATCH` the dialog uses; WHEN the pick is Turned into tasks, it shall open the Make tasks dialog instead and change nothing if that is cancelled; WHEN the idea is turned into tasks and the pick is another status, it shall ask first and change nothing if that is cancelled.
- **Type:** functional
- **Source:** ticket; D7, D8
- **Acceptance criteria:** New → Exploring saves; Turned into tasks opens Make tasks, Cancel leaves New; leaving Turned into tasks asks, Cancel keeps it.

### REQ-TT-058-04: Counts per status come from the server, within access
- **Statement:** WHEN `GET /api/ideas/counts` is asked, the system shall return the number of ideas per status plus `open`, `all` and `done` (promoted ideas whose tasks are all in done columns) over the ideas the caller can see, for one project or all of them, with the same `tag` and `inventor` filters as the list; a project the caller cannot see shall be a 404.
- **Type:** functional, security
- **Source:** ticket "Notes for the build"; D5
- **Acceptance criteria:** an outsider gets 404 for the project and none of its ideas over all projects; a reader, editor and admin get the same counts; the filters narrow the counts like the list.

### REQ-TT-058-05: Tabs with counts, kept in the URL
- **Statement:** The Ideas page shall offer the tabs Open (default, new + exploring), New, Exploring, Turned into tasks, Discarded and All, each with its server count, and shall keep the chosen tab in the URL (`tab`).
- **Type:** functional
- **Source:** ticket "Tabs with counts"; D1
- **Acceptance criteria:** each tab shows its count and only its ideas; a reload keeps the tab.

### REQ-TT-058-06: The list carries each idea's task progress
- **Statement:** WHEN ideas are listed (REST and MCP `list_ideas`), the system shall return for each idea its tasks (id, key, title, board, column, done) and the number done, loaded for all listed ideas in a fixed number of queries.
- **Type:** functional, performance
- **Source:** ticket "Notes for the build"; D6
- **Acceptance criteria:** a promoted idea with two tasks, one in a done column, lists 2 tasks and 1 done; the number of queries does not grow with the number of ideas.

### REQ-TT-058-07: Promoted ideas show progress and Done
- **Statement:** WHILE an idea has tasks, its row and card shall show "N tasks · M done" with a link to each task; WHEN every task of a promoted idea is in a done column, its badge shall read Done while its stored status stays promoted.
- **Type:** functional
- **Source:** ticket "Ideas turned into tasks"; D3, D4
- **Acceptance criteria:** the line and links show; moving the last task to Done shows the Done badge; the API still says promoted.

### REQ-TT-058-08: A board of ideas by status
- **Statement:** WHERE the view is Board (`view=board` in the URL), the Ideas page shall show one column per status with the list's filters; WHEN a card is dropped on another column, the system shall change the status by the rules of REQ-TT-058-03 (Make tasks for Turned into tasks; a question before leaving it).
- **Type:** functional
- **Source:** ticket "Board view"; D2, D7, D8
- **Acceptance criteria:** dragging New → Exploring saves; dropping on Turned into tasks opens Make tasks and Cancel leaves the idea; dragging out of Turned into tasks asks first.

### REQ-TT-058-09: The board on a phone
- **Statement:** WHILE the screen is narrower than 768px, the ideas board shall show one column at a time with the column switcher, and each card shall offer a "Move to status" picker that follows REQ-TT-058-03; no page shall scroll sideways.
- **Type:** functional, usability
- **Source:** ticket; TT-052
- **Acceptance criteria:** the switcher lists the statuses with counts; the picker moves New → Exploring; the page frame check passes.

### REQ-TT-058-10: Empty states per tab and column
- **Statement:** WHEN a tab or a board column has no ideas, the page shall say so in words that fit it (e.g. "Nothing being explored yet").
- **Type:** usability
- **Source:** ticket "Smaller fixes"
- **Acceptance criteria:** an empty Exploring tab and an empty Discarded column show their own message.

### REQ-TT-058-11: Filter by inventor
- **Statement:** The Ideas page shall offer an inventor filter next to the tag filter, kept in the URL (`inventor`), that the list, the board and the counts all apply on the server.
- **Type:** functional
- **Source:** ticket "Smaller fixes"; D12
- **Acceptance criteria:** picking an inventor shows only their ideas and counts.

### REQ-TT-058-12: The problem preview is clean text
- **Statement:** A list row and a board card shall show the idea's problem as plain text without markdown syntax, list items on their own lines, clamped to three lines.
- **Type:** functional (bug fix)
- **Source:** maintainer's screenshot; D10
- **Acceptance criteria:** `**Rows:** a row\n- one\n- two` reads "Rows: a row", "• one", "• two" with no asterisks.
