---
title: "Requirements: TT-063"
summary: "Requirements of TT-063: Every idea shows its number; A task made from an idea names it; The ⌘K search finds an idea by its number."
type: "spec"
status: "done"
tags: ["spec", "tt-063"]
aliases: ["TT-063"]
related: []
updated: 2026-11-07
---

# Requirements: TT-063

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 3 requirements._

### REQ-TT-063-01: Every idea shows its number
- **Statement:** Wherever an idea is listed or opened (ideas list row, ideas board card, idea dialog, ⌘K idea row), the UI shall show its number as `#<id>`, and the idea dialog shall let the person copy it.
- **Type:** functional
- **Source:** ticket items 1-3 and 6; D1-D3, D7
- **Acceptance criteria:** a row, a card and the dialog show `#<id>`; the dialog's copy button copies `#<id>`; `?idea=<id>` opens that idea.

### REQ-TT-063-02: A task made from an idea names it
- **Statement:** When a task was made from an idea, the task dialog shall show "idea #<id>" as a link to that idea.
- **Type:** functional
- **Source:** ticket item 4; D4
- **Acceptance criteria:** the task dialog of a promoted idea's task shows a link "idea #<id>" that opens the idea.

### REQ-TT-063-03: The ⌘K search finds an idea by its number
- **Statement:** When the search text is `#<id>`, the search shall return that idea first; when it is a bare number and a project hint is given, the search shall also return the hinted project's idea with that id; in both cases only ideas in projects the caller can see (`permissions.visible_clause`, archived excluded) shall be returned.
- **Type:** functional, security
- **Source:** ticket item 5; D5, D6
- **Acceptance criteria:** backend tests for `#<id>`, the bare number with and without a hint, and an idea in a project the caller cannot see; a Playwright test opens the idea from ⌘K by `#<id>`.
