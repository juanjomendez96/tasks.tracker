---
title: "Design: TT-078"
summary: "Status: G3 approved by the maintainer in advance (2026-11-23). No ADR: labels only."
type: "spec"
status: "done"
tags: ["spec", "tt-078"]
aliases: ["TT-078"]
related: []
updated: 2026-11-23
---

# Design: TT-078

_Status: G3 approved by the maintainer in advance ("go full automatic, it is a small change", 2026-11-23). No ADR: labels only, no runtime component, storage or
architecture change._

- `UserMenu.tsx`: the `ADMINISTRATION` entry for `/admin/users` gets `label: "Administration"`. The trigger's
  page name and title are derived from the label, so they follow.
- `CommandPalette.tsx`: the `page-users` row gets `label: "Administration"` (the `value` stays).
- `Users.tsx`: the `h1`, the label of the `"people"` view button ("Users") and the search box's `aria-label`
  ("Search users"). The view id, `view=access` and the `People` / `Access` components keep their names.
- `access.tsx` (`NoAdminWarning`) and `NewProjectDialog.tsx`: "the Users page" becomes "the Administration page".

## Rejected alternatives
- Renaming the route to `/admin` and the view id to `users`: breaks links and bookmarks for a wording change.
- Keeping a hidden "users" keyword on the ⌘K row: the palette matches on the label only; not asked for.
