---
title: "Scope: TT-075"
summary: "python -c \"from app.services import users\" fails with a circular import (users imports auth, auth imports normalizeusername from users). Expected: every service module imports on its own. Reproduce: that command."
type: "spec"
status: "done"
tags: ["spec", "tt-075"]
aliases: ["TT-075"]
related: []
updated: 2026-11-13
---

# Scope: TT-075

Problem report: `python -c "from app.services import users"` fails with a circular import (`users` imports `auth`, `auth` imports `normalize_username` from `users`). Expected: every service module imports on its own. Reproduce: that command in the api container.

- In scope: move `normalize_username` to `services/usernames.py`; update callers; a test importing each service module alone.
- Out of scope: any other refactor of `users`/`auth`, behaviour changes, new validation.
- Software items: backend services `users`, `auth`. Class A. No regulatory impact.
