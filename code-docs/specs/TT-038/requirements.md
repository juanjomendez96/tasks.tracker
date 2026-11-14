---
title: "Requirements: TT-038"
summary: "Requirements of TT-038: No ideas without the project's id; An unknown project is not found; All ideas stay all ideas."
type: "spec"
status: "done"
tags: ["spec", "tt-038"]
aliases: ["TT-038"]
related: []
updated: 2026-11-07
---

# Requirements: TT-038

_EARS wording. Status: approved at G2 (see log.md). Total: 3 requirements._

### REQ-TT-038-01: No ideas without the project's id
- **Statement:** WHILE a project's Ideas page (`/p/:slug/ideas`) does not yet know its project's id, the page shall neither request nor show any ideas.
- **Type:** functional
- **Source:** ticket, Scope 1
- **Acceptance criteria:**
  - With `GET /api/projects` held back 1.5 s, project B's idea never appears on `/p/<A>/ideas`; A's idea appears once the projects arrive.
  - Every `GET /api/ideas` request the page makes carries `project=<A's id>`.

### REQ-TT-038-02: An unknown project is not found
- **Statement:** IF the slug of a project's Ideas page names no project the person can see, THEN the page shall show the project not-found message of the project's other pages and request no ideas.
- **Type:** functional
- **Source:** ticket, Scope 2
- **Acceptance criteria:**
  - `/p/does-not-exist-tt-038/ideas` shows "There is no project called “does-not-exist-tt-038”", no idea titles, and makes no `GET /api/ideas` request.

### REQ-TT-038-03: All ideas stay all ideas
- **Statement:** The `/ideas` page shall keep listing the ideas of every project the person can see.
- **Type:** functional (regression)
- **Source:** ticket, Acceptance 2
- **Acceptance criteria:**
  - `/ideas` shows "All ideas" with the ideas of projects A and B.
