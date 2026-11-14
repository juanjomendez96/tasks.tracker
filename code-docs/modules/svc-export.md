---
title: "services/export.py"
summary: "Analytics lists as CSV (TT-022)"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-export", "export service"]
related: ["[[features/analytics]]", "[[svc-analytics]]", "[[svc-audit]]", "[[svc-errors]]", "[[svc-principal]]"]
source: ["backend/app/services/export.py"]
updated: 2026-11-14
---

# services/export.py

[Source](../../backend/app/services/export.py) · 145 lines

## Responsibility

Analytics lists as CSV (TT-022): one writer, and the same item lists as the drill-downs.

A file is UTF-8 with a byte order mark (so spreadsheets read accents), comma separated, CRLF line ends
and RFC 4180 quoting (the standard `csv` module), with ISO 8601 dates. Text that a spreadsheet would run
as a formula is prefixed with a quote; numbers the system writes itself are left alone.

## Key functions

| Name | What it does |
|---|---|
| `to_csv` | Takes `header`, `rows`. |
| `file_name` | Takes `key`, `kind`, `period`, `board`, `tag`, `day`, `extra`. |
| `build_csv` | (file name, CSV text, project id) of one drill-down list, without recording anything. |
| `analytics_csv` | (file name, CSV text) of one drill-down list; same access and rows as the page. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- REST routers: `api/analytics.py`
- MCP tools in `mcp_server.py`
- services: [reports](svc-reports.md)

## Uses

[analytics](svc-analytics.md), [audit](svc-audit.md), [errors](svc-errors.md), [principal](svc-principal.md), [projects](svc-projects.md)

## Tests

- [`backend/tests/test_export.py`](../../backend/tests/test_export.py)

## See also

- Feature guide: [analytics](../features/analytics.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
