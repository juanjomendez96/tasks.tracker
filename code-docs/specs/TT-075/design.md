---
title: "Design: TT-075"
summary: "normalizeusername moves unchanged to a new module services/usernames.py that imports nothing from the app. auth.py and users.py import it from there; users no longer defines it. Rejected: moving it into auth.py (users would then."
type: "spec"
status: "done"
tags: ["spec", "tt-075"]
aliases: ["TT-075"]
related: []
updated: 2026-11-13
---

# Design: TT-075

`normalize_username` moves unchanged to a new module `services/usernames.py` that imports nothing from the app. `auth.py` and `users.py` import it from there; `users` no longer defines it. Rejected: moving it into `auth.py` (users would then reach into auth for a string helper).

## Tasks
1. Test: import every service module alone (red on `users`). 2. Move the function. 3. `make test`, ruff, `make check`.
