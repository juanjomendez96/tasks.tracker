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

/**
 * The window at the zoom's scale. A window narrower than `available` (the box beside the rail) is drawn
 * wider so it fills the box (TT-037); a wide one keeps its zoom's scale and scrolls.
 */
export function layoutFor(roadmap: Roadmap, zoom: Zoom, available = 0): Layout {
  const startDay = dayOf(roadmap.window.start);
  const endDay = dayOf(roadmap.window.end) + 1;
  const days = endDay - startDay;
  const pxPerDay = Math.max(PX_PER_DAY[zoom], available / days);
  return { startDay, endDay, pxPerDay, width: Math.round(days * pxPerDay) };
}

/** Browsers refuse a canvas wider than 32,767 px or larger than 2^28 px: draw at ratio 1 rather than blank. */
export function pixelRatioFor(width: number, height: number, dpr: number): number {
  const fits = width * dpr <= 32_767 && width * height * dpr * dpr <= 2 ** 28;
  return fits ? dpr : 1;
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
