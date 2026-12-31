import type { Roadmap, RoadmapBar, RoadmapLane, Zoom } from "@/lib/types";

/** Geometry shared by the DOM rail, the sticky header and the canvas: one row, one scale. */
export const ROW = 28;
export const RAIL = 232;
/** The rail on a phone, so the timeline keeps most of the width (TT-052). */
export const RAIL_PHONE = 128;
export const BAR_H = 16;
export const EDGE = 6;

export const PX_PER_DAY: Record<Zoom, number> = { day: 40, week: 16, month: 6, quarter: 2.4 };

const DAY_MS = 86_400_000;

/** Whole days since 1970-01-01 for an ISO date: the unit of the chart's x axis. */
export const dayOf = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
};
export const isoOf = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const shortDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

export interface Tick {
  day: number;
  label: string;
  major: boolean;
}

/** Gridlines and header labels for a zoom level: days, weeks, months or quarters are the labelled ones. */
export function ticksFor(zoom: Zoom, first: number, last: number): Tick[] {
  const ticks: Tick[] = [];
  for (let day = first; day <= last; day++) {
    const date = new Date(day * DAY_MS);
    const dom = date.getUTCDate();
    const month = date.getUTCMonth();
    const monday = date.getUTCDay() === 1;
    const monthStart = dom === 1;
    const quarterStart = monthStart && month % 3 === 0;
    const year = date.getUTCFullYear();
    if (zoom === "day") {
      const label = monthStart ? `1 ${MONTHS[month]}` : `${WEEKDAYS[date.getUTCDay()]} ${dom}`;
      ticks.push({ day, label, major: monday || monthStart });
    } else if (zoom === "week") {
      if (monday) ticks.push({ day, label: `${dom} ${MONTHS[month]}`, major: true });
      else ticks.push({ day, label: "", major: false });
    } else if (zoom === "month") {
      if (monthStart) ticks.push({ day, label: `${MONTHS[month]} ${year}`, major: true });
      else if (monday) ticks.push({ day, label: "", major: false });
    } else if (quarterStart) ticks.push({ day, label: `Q${month / 3 + 1} ${year}`, major: true });
    else if (monthStart) ticks.push({ day, label: "", major: false });
  }
  return ticks;
}

export type Row =
  | { kind: "lane"; lane: RoadmapLane }
  | { kind: "bar"; lane: RoadmapLane; bar: RoadmapBar };

/** The lanes as one list of rows: a header row per board, then its bars. */
export function flatten(roadmap: Roadmap): Row[] {
  return roadmap.lanes.flatMap((lane) => [
    { kind: "lane", lane } as Row,
    ...lane.rows.map((bar) => ({ kind: "bar", lane, bar }) as Row),
  ]);
}

export interface Layout {
  startDay: number;
  endDay: number; // exclusive
  pxPerDay: number;
  width: number;
}

/** Browsers stop laying out elements near 17.9 million px (Firefox): a longer range is drawn smaller (TT-073). */
export const MAX_WIDTH = 8_000_000;

/** The first day of the `months`-long unit (a month or a quarter) holding `day`, moved by `shift` units. */
function unitStart(day: number, months: number, shift: number): number {
  const date = new Date(day * DAY_MS);
  const index = (Math.floor((date.getUTCFullYear() * 12 + date.getUTCMonth()) / months) + shift) * months;
  return Math.round(Date.UTC(Math.floor(index / 12), index % 12, 1) / DAY_MS);
}

const mondayOf = (day: number) => day - ((new Date(day * DAY_MS).getUTCDay() + 6) % 7);

/**
 * First day and the day after the last of the timeline (TT-073): the server's window (every bar, every
 * milestone and today) plus one zoom unit each side, snapped to whole units; at Days a week each side.
 */
function rangeFor(window: Roadmap["window"], zoom: Zoom): [number, number] {
  const first = dayOf(window.start);
  const last = dayOf(window.end);
  if (zoom === "day") return [first - 7, last + 8];
  if (zoom === "week") return [mondayOf(first) - 7, mondayOf(last) + 14];
  const months = zoom === "month" ? 1 : 3;
  return [unitStart(first, months, -1), unitStart(last, months, 2)];
}

/**
 * The range at the zoom's scale. A range narrower than `available` (the box beside the rail) is drawn
 * wider so it fills the box (TT-037); a wide one keeps its zoom's scale and scrolls, unless it would be
 * wider than MAX_WIDTH (TT-073).
 */
export function layoutFor(roadmap: Roadmap, zoom: Zoom, available = 0): Layout {
  const [startDay, endDay] = rangeFor(roadmap.window, zoom);
  const days = endDay - startDay;
  const pxPerDay = Math.min(Math.max(PX_PER_DAY[zoom], available / days), MAX_WIDTH / days);
  return { startDay, endDay, pxPerDay, width: Math.round(days * pxPerDay) };
}

export const xOf = (layout: Layout, day: number) => (day - layout.startDay) * layout.pxPerDay;
export const dayAt = (layout: Layout, x: number) => layout.startDay + Math.floor(x / layout.pxPerDay);

export type DragMode = "move" | "start" | "end";

/** What a drag of `delta` days does to a bar, never leaving a bar with its start after its end. */
export function dragged(bar: Pick<RoadmapBar, "start" | "end">, mode: DragMode, delta: number) {
  let start = dayOf(bar.start);
  let end = dayOf(bar.end);
  if (mode === "move") {
    start += delta;
    end += delta;
  } else if (mode === "start") start = Math.min(start + delta, end);
  else end = Math.max(end + delta, start);
  return { start, end };
}

/** Milestone chips share rows in the header so close dates do not hide each other. */
export function chipRows(items: { id: number; x: number; width: number }[]): Map<number, number> {
  const rowEnds: number[] = [];
  const rows = new Map<number, number>();
  for (const item of [...items].sort((a, b) => a.x - b.x)) {
    let row = rowEnds.findIndex((end) => end + 4 <= item.x);
    if (row === -1) row = rowEnds.length;
    rowEnds[row] = item.x + item.width;
    rows.set(item.id, row);
  }
  return rows;
}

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
  layout: Layout;
  /** The bar of each task on the roadmap. */
  bars: Map<number, BarItem>;
  /** One item per row (a lane's band or a bar), so a view takes only its own rows. */
  byRow: Item[];
  /** Milestone lines, the today line and arrows: few, drawn when they reach the view. */
  others: Item[];
}

/**
 * Everything that depends on the data and the zoom, and nothing on the theme or the view. The ticks
 * depend on the view, so `visibleItems` adds them (a long range at Days would have thousands).
 */
export function planFor(roadmap: Roadmap, zoom: Zoom, available = 0): Plan {
  const rows = flatten(roadmap);
  const layout = layoutFor(roadmap, zoom, available);
  const bars = new Map<number, BarItem>();
  rows.forEach((r, row) => r.kind === "bar" && bars.set(r.bar.task.id, { t: "bar", row, bar: r.bar }));
  const byRow = rows.map((r, row): Item => (r.kind === "lane" ? { t: "band", row } : bars.get(r.bar.task.id)!));

  const others: Item[] = [];
  for (const m of roadmap.milestones)
    others.push({ t: "milestone", day: dayOf(m.target_date), id: m.id, late: m.late });
  others.push({ t: "today", day: dayOf(roadmap.today) });
  for (const d of roadmap.dependencies) {
    const from = bars.get(d.from_id);
    const to = bars.get(d.to_id);
    if (from && to) others.push({ t: "dep", from, to, conflict: d.conflict });
  }
  return { rows, layout, bars, byRow, others };
}

/** The part of the timeline in its box (TT-073): where the canvas sits and the days and rows it shows. */
export interface View {
  /** Position and size of the canvas inside the timeline, in px. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** The days and rows it shows, as fractions (the edges may cut a day or a row). */
  startDay: number;
  endDay: number;
  firstRow: number;
  lastRow: number;
}

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

/**
 * The view for a scroll position and the box beside the rail and under the header. The canvas is sticky,
 * so like it the view never leaves the timeline, even while the browser overscrolls.
 */
export function viewFor(
  layout: Layout,
  rows: number,
  scroll: { left: number; top: number },
  box: { width: number; height: number },
): View {
  const height = Math.max(rows, 1) * ROW;
  const w = clamp(box.width, 0, layout.width);
  const h = clamp(box.height, 0, height);
  const left = clamp(scroll.left, 0, layout.width - w);
  const top = clamp(scroll.top, 0, height - h);
  return {
    left,
    top,
    width: w,
    height: h,
    startDay: layout.startDay + left / layout.pxPerDay,
    endDay: layout.startDay + (left + w) / layout.pxPerDay,
    firstRow: top / ROW,
    lastRow: (top + h) / ROW,
  };
}

/** What a view draws: its rows' bands and bars, the arrows crossing them and its days' ticks. */
export function visibleItems(plan: Plan, view: View, zoom: Zoom): Item[] {
  const last = Math.min(plan.byRow.length, Math.ceil(view.lastRow));
  const items = plan.byRow.slice(Math.max(0, Math.floor(view.firstRow)), last);
  for (const item of plan.others) {
    if (item.t !== "dep") items.push(item);
    else {
      const top = Math.min(item.from.row, item.to.row);
      const bottom = Math.max(item.from.row, item.to.row);
      if (bottom + 1 > view.firstRow && top < view.lastRow) items.push(item);
    }
  }
  for (const tick of ticksFor(zoom, Math.floor(view.startDay), Math.ceil(view.endDay)))
    items.push({ t: "tick", day: tick.day, major: tick.major });
  return items;
}

/**
 * The days the header labels: the view's chunk of one box width and one chunk either side. Always include
 * the active period's tick too, because a narrow box can be shorter than one week, month or quarter.
 */
export function labelDays(layout: Layout, left: number, boxWidth: number, zoom: Zoom): [number, number] {
  const chunk = Math.max(boxWidth, 1);
  const at = Math.floor(left / chunk);
  const visibleDay = Math.floor(layout.startDay + left / layout.pxPerDay);
  const activePeriodStart =
    zoom === "day" ? visibleDay : zoom === "week" ? mondayOf(visibleDay) : zoom === "month" ? unitStart(visibleDay, 1, 0) : unitStart(visibleDay, 3, 0);
  const first = Math.max(
    layout.startDay,
    Math.min(activePeriodStart, Math.floor(layout.startDay + ((at - 1) * chunk) / layout.pxPerDay)),
  );
  const last = Math.min(layout.endDay - 1, Math.ceil(layout.startDay + ((at + 2) * chunk) / layout.pxPerDay));
  return [first, last];
}

/**
 * The bar under a point of the canvas (from its top left), read against `view`: the box's scroll position
 * now, not the frame drawn last (TT-073). A bar is BAR_H tall in its row, and at least 3 px wide, as drawn.
 */
export function barAt(plan: Plan, view: View, x: number, y: number): BarItem | undefined {
  const row = Math.floor((view.top + y) / ROW);
  const r = plan.rows[row];
  if (r?.kind !== "bar" || Math.abs(view.top + y - (row + 0.5) * ROW) > BAR_H / 2) return undefined;
  const at = view.left + x;
  const x0 = xOf(plan.layout, dayOf(r.bar.start));
  const x1 = Math.max(xOf(plan.layout, dayOf(r.bar.end) + 1), x0 + 3);
  return at >= x0 && at <= x1 ? plan.bars.get(r.bar.task.id) : undefined;
}

/** Where to scroll so a bar is in view: null when it already is, else its start 24 px from the left edge. */
export function revealLeft(
  layout: Layout,
  view: { left: number; width: number },
  bar: Pick<RoadmapBar, "start" | "end">,
): number | null {
  const x0 = xOf(layout, dayOf(bar.start));
  const x1 = xOf(layout, dayOf(bar.end) + 1);
  if (x0 >= view.left && x1 <= view.left + view.width) return null;
  return Math.max(0, x0 - 24);
}

/** Colours for the columns between a board's first and its done columns, by position. */
export const RAMP = ["#3b82f6", "#f59e0b", "#8b5cf6", "#14b8a6", "#ec4899"];

/**
 * A bar's colour comes from its status, never its priority: the column's own colour, else green when
 * done, grey for the board's first column, and a ramp colour for each column between.
 */
export function statusColor(
  bar: Pick<RoadmapBar, "status_color" | "status_rank" | "done">,
  palette: { ok: string; soft: string },
): string {
  if (bar.status_color) return bar.status_color;
  if (bar.done) return palette.ok;
  if (bar.status_rank === 0) return palette.soft;
  return RAMP[(bar.status_rank - 1) % RAMP.length];
}
