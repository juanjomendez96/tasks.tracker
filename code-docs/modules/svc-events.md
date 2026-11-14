---
title: "services/events.py"
summary: "In-process pub/sub feeding the SSE endpoint, and the activity log."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-events", "events service"]
related: ["[[architecture]]", "[[svc-principal]]"]
source: ["backend/app/services/events.py"]
updated: 2026-11-14
---

# services/events.py

[Source](../../backend/app/services/events.py) · 63 lines

## Responsibility

In-process pub/sub feeding the SSE endpoint, and the activity log. Single API process.

## Key functions

| Name | What it does |
|---|---|
| `publish` | Tell every open stream. `project_id` says who may hear it (None: everyone signed in); `user_id` makes it one person's own event (TT-059), he |
| `subscribe` | Batches of events in publish order: it waits for one, then takes whatever else is queued, so a burst is handled (and its access checked) onc |
| `record` | Add an activity row to the current transaction (caller commits). |

## Events and history

Publishes no SSE event of its own.

How one write travels from a request to every open screen:

```dot
digraph change_flow {
  graph [fontname="Helvetica,Arial,sans-serif" fontsize=12 bgcolor="transparent" pad=0.3 nodesep=0.5 ranksep=0.6 rankdir=LR];
  node  [fontname="Helvetica,Arial,sans-serif" fontsize=11 shape=box style="rounded,filled" fillcolor="#F5F7FA" color="#94A3B8" fontcolor="#1F2937" penwidth=1.2 margin="0.2,0.1"];
  edge  [fontname="Helvetica,Arial,sans-serif" fontsize=10 color="#64748B" fontcolor="#475569" arrowsize=0.7 penwidth=1.1];

  caller [label="UI request\nor Claude tool" shape=oval];
  entry  [label="Router or MCP tool\n(thin)"];
  svc    [label="Service\ncheck role, change rows" color="#4F46E5" fillcolor="#E0E7FF" penwidth=1.6];
  commit [label="commit\n+ ActivityLog row"];
  pub    [label="events.publish\nqueue per subscriber"];
  sse    [label="GET /api/events\nper-project check"];
  ui     [label="sse.ts invalidates\nTanStack queries, UI redraws"];

  caller -> entry -> svc -> commit -> pub -> sse -> ui;
}
```

The queue of a subscriber holds 100 events and drops its oldest rather than block a writer; it lives in one API process. Details in [architecture](../architecture.md#how-a-change-reaches-the-screen).

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- REST routers: `api/events.py`
- services: [analytics](svc-analytics.md), [boards](svc-boards.md), [canvas](svc-canvas.md), [column_rules](svc-column_rules.md), [comments](svc-comments.md), [fields](svc-fields.md), [ideas](svc-ideas.md), [images](svc-images.md), [links](svc-links.md), [memberships](svc-memberships.md), [milestones](svc-milestones.md), [notifications](svc-notifications.md) and more

## Uses

[principal](svc-principal.md)

## Tests

- [`backend/tests/test_api.py`](../../backend/tests/test_api.py)
- [`backend/tests/test_canvas.py`](../../backend/tests/test_canvas.py)
- [`backend/tests/test_notifications.py`](../../backend/tests/test_notifications.py)
- [`backend/tests/test_permissions.py`](../../backend/tests/test_permissions.py)
- [`backend/tests/test_personal_project.py`](../../backend/tests/test_personal_project.py)
- [`backend/tests/test_roadmap.py`](../../backend/tests/test_roadmap.py)

## See also

- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
