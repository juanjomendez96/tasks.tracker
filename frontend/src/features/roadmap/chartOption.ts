import type { Palette } from "@/features/analytics/Chart";
import type { ChartOption } from "@/features/analytics/echarts";
import type { Roadmap, RoadmapBar, Zoom } from "@/lib/types";
import { BAR_H, ROW, dayOf, flatten, layoutFor, ticksFor, type Layout, type Row } from "./model";

type BarItem = { t: "bar"; row: number; bar: RoadmapBar };

/** What the canvas draws, one entry per element: the chart's data index is an index here. */
export type Item =
  | { t: "band"; row: number }
  | { t: "tick"; day: number; major: boolean }
  | BarItem
  | { t: "dep"; from: BarItem; to: BarItem; conflict: boolean }
  | { t: "milestone"; day: number; id: number; late: boolean }
  | { t: "today"; day: number };

/** The preview of a bar while it is being dragged. Read by the chart each time it draws. */
export interface Ghost {
  row: number;
  start: number;
  end: number;
}

export interface Plan {
  rows: Row[];
  items: Item[];
  layout: Layout;
  /** The bar of each task on the roadmap. */
  bars: Map<number, BarItem>;
}

/** Everything that depends on the data and the zoom, and nothing on the theme. */
export function planFor(roadmap: Roadmap, zoom: Zoom): Plan {
  const rows = flatten(roadmap);
  const layout = layoutFor(roadmap, zoom);
  const bars = new Map<number, BarItem>();
  rows.forEach((r, row) => r.kind === "bar" && bars.set(r.bar.task.id, { t: "bar", row, bar: r.bar }));

  const items: Item[] = [];
  rows.forEach((r, row) => r.kind === "lane" && items.push({ t: "band", row }));
  for (const tick of ticksFor(zoom, layout.startDay, layout.endDay - 1))
    items.push({ t: "tick", day: tick.day, major: tick.major });
  for (const m of roadmap.milestones)
    items.push({ t: "milestone", day: dayOf(m.target_date), id: m.id, late: m.late });
  items.push({ t: "today", day: dayOf(roadmap.today) });
  for (const d of roadmap.dependencies) {
    const from = bars.get(d.from_id);
    const to = bars.get(d.to_id);
    if (from && to) items.push({ t: "dep", from, to, conflict: d.conflict });
  }
  items.push(...bars.values());
  return { rows, items, layout, bars };
}

export interface View {
  plan: Plan;
  today: number;
  /** Milestone whose tasks are highlighted; the others dim. */
  highlight: number | null;
  /** Task under the pointer or the keyboard focus in the rail. */
  focus: number | null;
}

interface CoordApi {
  coord: (value: [number, number]) => [number, number];
}

const FONT = "600 11px 'DM Sans', ui-sans-serif, system-ui, sans-serif";

/** The ECharts option: one custom series for the plan, one for the ghost shown while dragging. */
export function optionFor(view: View, palette: Palette, ghost: { current: Ghost | null }): ChartOption {
  const { items, layout, rows } = view.plan;
  const total = Math.max(rows.length, 1);

  const draw = (params: { dataIndex: number }, api: CoordApi) => {
    const item = items[params.dataIndex];
    const x = (day: number) => api.coord([day, 0])[0];
    const cy = (row: number) => api.coord([layout.startDay, row + 0.5])[1];
    const top = api.coord([layout.startDay, 0])[1];
    const bottom = api.coord([layout.startDay, total])[1];
    const line = (day: number, style: Record<string, unknown>, z2: number) => ({
      type: "line",
      silent: true,
      z2,
      shape: { x1: x(day), y1: top, x2: x(day), y2: bottom },
      style,
    });
    switch (item.t) {
      case "band":
        return {
          type: "rect",
          silent: true,
          z2: 0,
          shape: { x: x(layout.startDay), y: cy(item.row) - ROW / 2, width: x(layout.endDay) - x(layout.startDay), height: ROW },
          style: { fill: palette.surface2 },
        };
      case "tick":
        return line(item.day, { stroke: palette.line, lineWidth: 1, opacity: item.major ? 0.9 : 0.35 }, 1);
      case "milestone": {
        const dim = view.highlight !== null && view.highlight !== item.id;
        return line(
          item.day + 0.5,
          {
            stroke: item.late ? palette.danger : palette.claude,
            lineWidth: view.highlight === item.id ? 2.5 : 1.5,
            lineDash: [5, 4],
            opacity: dim ? 0.2 : 0.85,
          },
          2,
        );
      }
      case "today":
        return line(item.day + 0.5, { stroke: palette.accent, lineWidth: 2 }, 3);
      case "dep": {
        const x1 = x(dayOf(item.from.bar.end) + 1);
        const x2 = x(dayOf(item.to.bar.start));
        const y1 = cy(item.from.row);
        const y2 = cy(item.to.row);
        const mid = (y1 + y2) / 2;
        const points = [[x1, y1], [x1 + 8, y1], [x1 + 8, mid], [x2 - 8, mid], [x2 - 8, y2], [x2 - 1, y2]]; // fmt: skip
        const color = item.conflict ? palette.danger : palette.soft;
        return {
          type: "group",
          silent: true,
          z2: 6,
          children: [
            {
              type: "polyline",
              shape: { points },
              style: { stroke: color, lineWidth: item.conflict ? 2 : 1.25, fill: "none", lineDash: item.conflict ? [4, 3] : undefined },
            },
            { type: "polygon", shape: { points: [[x2, cy(item.to.row)], [x2 - 6, y2 - 4], [x2 - 6, y2 + 4]] }, style: { fill: color } }, // fmt: skip
          ],
        };
      }
      case "bar": {
        const bar = item.bar;
        const x0 = x(dayOf(bar.start));
        const x1 = x(dayOf(bar.end) + 1);
        const y = cy(item.row);
        const fade = view.highlight !== null && bar.milestone_id !== view.highlight ? 0.2 : 1;
        const color = bar.done ? palette.ok : (palette.prio[bar.priority] ?? palette.accent);
        const focused = view.focus === bar.task.id;
        const children: unknown[] = [];
        if (bar.overdue) {
          children.push({
            type: "rect",
            shape: { x: x1, y: y - BAR_H / 2 + 3, width: Math.max(x(view.today + 1) - x1, 0), height: BAR_H - 6 },
            style: { fill: palette.danger, opacity: 0.35 * fade },
          });
        }
        children.push({
          type: "rect",
          cursor: "grab",
          shape: { x: x0, y: y - BAR_H / 2, width: Math.max(x1 - x0, 3), height: BAR_H, r: 4 },
          style: {
            fill: color,
            opacity: (bar.done ? 0.4 : 0.92) * fade,
            stroke: focused ? palette.ink : bar.conflict ? palette.danger : "transparent",
            lineWidth: focused || bar.conflict ? 2.5 : 0,
          },
        });
        if (x1 - x0 >= 64)
          children.push({
            type: "text",
            silent: true,
            style: { text: bar.task.key, x: x0 + 6, y, fill: bar.done ? palette.ink : "#fff", font: FONT, verticalAlign: "middle", opacity: fade },
          });
        return { type: "group", z2: 10, children };
      }
    }
  };

  const drawGhost = (_: unknown, api: CoordApi) => {
    const g = ghost.current;
    if (!g) return null;
    const x0 = api.coord([g.start, 0])[0];
    const x1 = api.coord([g.end + 1, 0])[0];
    const y = api.coord([layout.startDay, g.row + 0.5])[1];
    return {
      type: "rect",
      silent: true,
      z2: 20,
      shape: { x: x0, y: y - BAR_H / 2 - 1, width: Math.max(x1 - x0, 3), height: BAR_H + 2, r: 4 },
      style: { fill: palette.accent, opacity: 0.6, stroke: palette.ink, lineWidth: 1.5, lineDash: [4, 3] },
    };
  };

  return {
    grid: { left: 0, right: 0, top: 0, bottom: 0 },
    xAxis: { type: "value", min: layout.startDay, max: layout.endDay, show: false },
    yAxis: { type: "value", min: 0, max: total, inverse: true, show: false },
    tooltip: { show: false },
    series: [
      {
        id: "plan",
        type: "custom",
        renderItem: draw,
        data: items.map((it) => [layout.startDay, "row" in it ? it.row : 0]),
        encode: { x: 0, y: 1 },
        clip: true,
      },
      {
        id: "ghost",
        type: "custom",
        renderItem: drawGhost,
        data: [[layout.startDay, 0]],
        encode: { x: 0, y: 1 },
        silent: true,
        clip: true,
      },
    ],
  } as ChartOption;
}
