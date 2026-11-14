---
title: "Design: TT-073"
summary: "No ADR: no software item, SOUP component or stored data changes; the change is easy to reverse."
type: "spec"
status: "done"
tags: ["spec", "tt-073"]
aliases: ["TT-073"]
related: []
updated: 2026-11-13
---

# Design: TT-073

## Approach
The server stops cutting: every dated task matching the filters is a bar, and `window` is the data's range
(bars, milestones, today). The browser pads it by one zoom unit and lays the timeline out as now (one full-size
element inside the scrolling box, with the sticky rail and header), but the canvas is no longer that size: it
is a box-sized element, `position: sticky` at the rail's right and the header's bottom, so it stays in view
while the full-size element scrolls under it. On every scroll event the canvas is redrawn for the view: the
axes are set to the visible days and rows, and only the bands, ticks and bars of those days and rows are
drawn. Scrolling itself stays native, so wheel, trackpad, scrollbar, keyboard and touch work as before, and
the DOM rail and header move with the content exactly as they do now.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Window = data range on the server, `months` removed | The root cause; a length means nothing once the range is the data's (D2, D3) | Keep `months` and widen it: still cuts, and the select would mean nothing; free scrolling beyond the data: a range with no end has no scroll size (D2) | |
| Margin per zoom in the browser (`layoutFor`): one unit snapped to its first or last day, 7 days at Days | Only the browser knows the zoom; snapping keeps the first label at the edge; a week at Days (G2+G3) | Margin on the server: the API would need the zoom | |
| Sticky box-sized canvas, redrawn on scroll (D1) | No canvas-size limit at any range or row count, always the screen's ratio; native scroll keeps alignment for free | Keep one canvas and fall back to ratio 1 (TT-028): blank past 2^28 px, blurry before; tiles of canvases: more state for the same result; ECharts `dataZoom` panning: replaces native scroll and breaks the rail's alignment | |
| Redraw imperatively in the scroll handler, not through React state | The canvas follows the scroll in the same frame; the 100s of rail buttons are not re-rendered per frame | React state per scroll: a frame or two of lag between bars and rail, and a full Timeline render per frame | |
| Header labels in chunks of one box width, one chunk either side | The page holds a bounded number of labels at Days over decades; React renders only when the view enters a new chunk | Every label of the range: tens of thousands at Days over a long range | |
| Width ceiling 8,000,000 px (D4) | Under Firefox's 17.9 M px layout limit with room; reached only past about 550 years at Days | No ceiling: a typed year 2999 breaks the page | |
| Today button, rail row reveals its bar, mouse pan (D5) | In the task's expected outcome; small (a pure `revealLeft`, a zrender `mousedown` on empty space) | Click a bar in the rail only scrolls (no dialog): changes what a click did | |
| Keep the left-edge date when the range changes (D6) | The range now moves with the data, also by others' changes | Jump to today on every change (today's behaviour for a window change): loses the place | |
| Model checks run in the Playwright runner (`e2e/tests/roadmap-model.spec.ts` imports `model.ts`) | The frontend has no unit runner; the Playwright runner transpiles TypeScript and needs no browser for a pure check; `e2e/tsconfig.json` maps `@/*` for `tsc` | Add Vitest: a new SOUP component for a few pure functions | |

No ADR: no software item, SOUP component or stored data changes; the change is easy to reverse.

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `services/roadmap.py` | `window_for` replaced by the data's range; the overlap filter goes; `months`, `DEFAULT_MONTHS`, `MAX_MONTHS` go | `build_roadmap(db, principal, project, board, tag, milestone)` | REQ-01, REQ-02 |
| `api/roadmap.py`, `mcp_server.py` | `months` removed; docstring says what the window is | `GET /projects/{ref}/roadmap`, `get_roadmap` | REQ-02 |
| `features/roadmap/model.ts` | `layoutFor` pads and snaps by zoom unit and applies the ceiling; new `viewFor` (scroll and box to visible days and rows), `visibleItems` (what a view draws), `revealLeft`; `pixelRatioFor` goes | pure functions | REQ-03, 04, 05, 06, 09 |
| `features/roadmap/chartOption.ts` | `planFor` no longer holds ticks; `optionFor` takes the view: axes on the visible days and rows, only `visibleItems` | `optionFor(view, palette, ghost)` | REQ-05 |
| `features/roadmap/Timeline.tsx` | Sticky canvas sized to the view; scroll handler redraws; label chunks; Today button; reveal on rail focus or click; mouse pan on empty space; pointer offsets read against the view; hover card flips at the view's edge; left-edge date kept | component | REQ-05 to 12 |
| `RoadmapPage.tsx`, `useRoadmap.ts`, `lib/types.ts` | Window select and `months` removed | URL params | REQ-02 |
| `features/analytics/Chart.tsx` | `lowRes` removed (its only user was the roadmap) | props | REQ-05 |

## Architecture view
```dot
digraph change {
  rankdir=LR;
  node [shape=box];
  svc [label="services/roadmap.py\nclass A"];
  page [label="RoadmapPage\nclass A"];
  tl [label="Timeline (scroll box,\nrail, header)\nclass A"];
  cv [label="sticky canvas\n(ECharts custom series)\nclass A"];
  svc -> page [label="GET /roadmap\nwindow = data range"];
  page -> tl [label="roadmap, zoom"];
  tl -> cv [label="scroll -> viewFor -> optionFor"];
}
```

## SOUP changes
N/A.
