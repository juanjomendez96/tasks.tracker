---
title: "Design: TT-063"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: no runtime component, storage or architecture change."
type: "spec"
status: "done"
tags: ["spec", "tt-063"]
aliases: ["TT-063"]
related: []
updated: 2026-11-07
---

# Design: TT-063

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: no
runtime component, storage or architecture change._

- `services/search.py`: `_idea_id(q, hint)` returns the id condition: `#\s*<n>` gives `Idea.id == n`; a bare
  number with a hint gives `(Idea.id == n) & (Idea.project_id == hint)`; anything else none. `_ideas` adds it
  to the `OR` of matches and ranks it first, inside the existing `visible_clause` and archived filter.
- `IdeaNumber` (`features/ideas/IdeaParts.tsx`): `<span title="Idea number" className="font-mono text-[11px]
  text-ink-soft">#{id}</span>`, used by the list row, the board card and the ⌘K idea row.
- `IdeaDialog.tsx`: `Fact label="Number"` with `CopyButton plain value="#<id>"`, the task key's classes.
- `TaskDialog.tsx`: the "From" link text becomes `idea #<id>`.

## Rejected alternatives
- A per-project idea counter like task keys: needs a migration; the ticket says use the id.
