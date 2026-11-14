---
title: "Tasks: TT-026"
summary: "The ordered build tasks of TT-026, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-026"]
aliases: ["TT-026"]
related: []
updated: 2026-11-03
---

# Tasks: TT-026

1. Backend tests first for REQ-TT-026-01..05 and `GET /projects/access`; rewrite the old one-admin tests.
2. `get_project_for_access`, memberships use it; one-admin checks removed; `users._out` lists every project.
3. `GET /projects/access`; `create_project` and MCP without a first admin.
4. e2e tests first for REQ-TT-026-05..07 with evidence.
5. Users page (Access view, user panel), access confirmation warning, Settings → Members, New project dialog.
6. README, CLAUDE.md, docs/data-model.md, docs/mcp-tools.md; verification and traceability matrix.
