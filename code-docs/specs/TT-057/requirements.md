---
title: "Requirements: TT-057"
summary: "Requirements of TT-057: The task dialog is in the URL; Ideas keep the dialog and the project picker; The Users page keeps its view, search and panel and 4 more."
type: "spec"
status: "done"
tags: ["spec", "tt-057"]
aliases: ["TT-057"]
related: []
updated: 2026-11-07
---

# Requirements: TT-057

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 7 requirements._

### REQ-TT-057-01: The task dialog is in the URL
- **Statement:** WHEN a task dialog is opened on a board, on My work or on the roadmap (from a card, a bar, an unscheduled task, a linked task or a subtask on the same board), the system shall put `task=<id>` in the URL, reopen that dialog after a reload, and remove the parameter when the dialog is closed.
- **Type:** functional (UI)
- **Source:** ticket "Board"; audit (roadmap)
- **Acceptance criteria:**
  - Card click, reload: the same dialog is open. A subtask opened from the dialog, reload: the subtask's dialog is open.
  - Close: no `task` in the URL.

### REQ-TT-057-02: Ideas keep the dialog and the project picker
- **Statement:** WHEN an idea dialog is opened from the list (or after "New idea"), the system shall put `idea=<id>` in the URL, and the all-ideas project picker shall be kept as `project=<id>`; both shall survive a reload.
- **Type:** functional (UI)
- **Source:** ticket "Ideas"; audit (project picker)
- **Acceptance criteria:**
  - Idea click, reload: the same idea dialog is open; on `/ideas` a picked project is still picked after a reload.

### REQ-TT-057-03: The Users page keeps its view, search and panel
- **Statement:** The Users page shall keep the People/Access view (`view`), the search text (`q`), "Show removed" (`removed`) and the open user panel (`user=<id>`) in the URL, so they survive a reload.
- **Type:** functional (UI)
- **Source:** ticket "Users"
- **Acceptance criteria:**
  - Search, Show removed and a user panel open, reload: the same; Access view, reload: Access view.

### REQ-TT-057-04: The canvas keeps its position, selection and thread
- **Statement:** The canvas shall keep its pan and zoom per project in this browser's storage (every access guarded, so blocked storage only loses the position), and the selected note (`note=<id>`) and an open comment thread (`thread=<id>`) in the URL.
- **Type:** functional (UI)
- **Source:** ticket "Canvas"
- **Acceptance criteria:**
  - Zoom in and pan, reload: the same zoom level and position; a note selected and a thread open, reload: the same.

### REQ-TT-057-05: The analytics drill-down list is in the URL
- **Statement:** WHEN a number on the Analytics page opens its list of tasks, the system shall keep that list in the URL (`drill`) and a task dialog opened from one of its rows as `task=<id>`, so both are open again after a reload, and shall remove them when the list is closed or a page filter or tab changes.
- **Type:** functional (UI)
- **Source:** audit ("any other page")
- **Acceptance criteria:**
  - A tile opened, reload: the same list is open; a row's task opened, reload: the same dialog over the list; Back closes the dialog.

### REQ-TT-057-06: A missing item opens nothing
- **Statement:** IF a dialog or selection parameter (`task`, `idea`, `user`, `note`, `thread`) names something the viewer cannot see or that does not exist, THEN the system shall open nothing, show no error, and drop the parameter from the URL.
- **Type:** functional (UI), security
- **Source:** ticket "Acceptance"
- **Acceptance criteria:**
  - A board with `?task=<deleted id>` and the ideas page with `?idea=<id of another project's idea the viewer cannot see>` show no dialog and no error, and the URL loses the parameter.

### REQ-TT-057-07: Back closes a dialog
- **Statement:** WHEN a person opens a dialog in a page and then presses Back, the system shall close the dialog and stay on the page; closing the dialog shall not leave an extra history entry behind.
- **Type:** functional (UI)
- **Source:** ticket "Expected outcome"
- **Acceptance criteria:**
  - Card click then Back: the dialog is closed and the board is still shown.
  - Card click, Close, then Back: the page before the board, not the board again.
