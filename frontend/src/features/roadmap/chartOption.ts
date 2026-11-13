import type { Palette } from "@/features/analytics/Chart";
import type { ChartOption } from "@/features/analytics/echarts";
import { BAR_H, ROW, dayOf, statusColor, type Ghost, type Item, type Plan, type View } from "./model";

export type { Ghost, Plan };

export interface Frame {
  /** The part of the timeline the canvas shows, and what it draws there (TT-073). */
  view: View;
  items: Item[];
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

/**
 * The ECharts option for one view: the axes span only the view's days and rows (the canvas is the size
 * of the view), one custom series draws its items, another the ghost shown while dragging.
 */
export function optionFor(view: Frame, palette: Palette, ghost: { current: Ghost | null }): ChartOption {
  const { items } = view;
  const { startDay, endDay, firstRow, lastRow } = view.view;

  const draw = (params: { dataIndex: number }, api: CoordApi) => {
    const item = items[params.dataIndex];
    const x = (day: number) => api.coord([day, 0])[0];
    const cy = (row: number) => api.coord([startDay, row + 0.5])[1];
    const top = api.coord([startDay, firstRow])[1];
    const bottom = api.coord([startDay, lastRow])[1];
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
          shape: { x: x(startDay), y: cy(item.row) - ROW / 2, width: x(endDay) - x(startDay), height: ROW },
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
        const color = statusColor(bar, palette);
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
    const y = api.coord([startDay, g.row + 0.5])[1];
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
    xAxis: { type: "value", min: startDay, max: endDay, show: false },
    yAxis: { type: "value", min: firstRow, max: lastRow, inverse: true, show: false },
    tooltip: { show: false },
    series: [
      {
        id: "plan",
        type: "custom",
        renderItem: draw,
        data: items.map((it) => [startDay, "row" in it ? it.row : 0]),
        encode: { x: 0, y: 1 },
        clip: true,
      },
      {
        id: "ghost",
        type: "custom",
        renderItem: drawGhost,
        data: [[startDay, 0]],
        encode: { x: 0, y: 1 },
        silent: true,
        clip: true,
      },
    ],
  } as ChartOption;
}
