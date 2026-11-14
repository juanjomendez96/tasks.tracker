---
title: "Design: TT-022"
summary: "Design of TT-022."
type: "spec"
status: "done"
tags: ["spec", "tt-022"]
aliases: ["TT-022"]
related: []
updated: 2026-11-03
---

# Design: TT-022

## Approach
Backend: `services/export.py` holds a small CSV writer (`to_csv(header, rows)`: BOM, CRLF, RFC 4180 via the
standard `csv` module, formula-safe cells) and `analytics_csv(db, principal, project_ref, kind, **query)`, which
calls the same functions as the page (`tasks_for` for drill-down kinds; the table builders of other slices as they
arrive), records the security event and returns `(filename, text)`. Route:
`GET /api/projects/{ref}/analytics/export.csv?kind=…&period=…&board=…&tag=…&tz=…&week=…&column=…&actor=…`
answers `text/csv; charset=utf-8` with `Content-Disposition: attachment`.
Frontend: `features/analytics/ExportMenu.tsx` takes the tab's exportable items (`{label, query}`) and renders a
small menu: one "Download CSV" link per item (plain `<a href download>` to the route, so the cookie is sent and
no blob handling is needed) and "Print / Save as PDF" (`window.print()`). `print.css` rules live in `theme.css`
under `@media print`, with `print:hidden` / `print:block` utilities on the layout pieces.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| CSV built by the API | One code path with the drill-down (REQ-01); TT-023 needs a server-side builder anyway. | CSV in the browser from the loaded list: a second code path, and impossible for scheduled reports. | |
| Standard `csv` module | No dependency. | pandas: heavy for this. | |
| Plain download links | The session cookie goes with them; no blob URLs. | `fetch` + blob: more code, same result. | |
| Print via `window.print()` + `@media print` | D6 (a); no dependency. | Server-side PDF: rejected in D6. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `services/export.py` | new | `to_csv(header, rows) -> str`; `analytics_csv(...) -> (filename, text)` | REQ-TT-022-01, 03, 04, 05, 08 |
| `api/analytics.py` | new route | `GET /projects/{ref}/analytics/export.csv` | REQ-TT-022-01, 02 |
| `features/analytics/ExportMenu.tsx` | new | `<ExportMenu items={[{label, query}]} />` | REQ-TT-022-06 |
| `theme.css`, `AnalyticsPage.tsx`, app layout | print rules, print header | | REQ-TT-022-07 |

## SOUP changes
N/A.
