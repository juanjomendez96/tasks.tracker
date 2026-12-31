import { expect, test } from "@playwright/test";
import type { Roadmap, RoadmapBar, Zoom } from "../../frontend/src/lib/types";
import {
  MAX_WIDTH,
  ROW,
  barAt,
  dayOf,
  isoOf,
  labelDays,
  layoutFor,
  planFor,
  revealLeft,
  ticksFor,
  viewFor,
  visibleItems,
} from "../../frontend/src/features/roadmap/model";

// TT-073: the timeline's range and view maths at the extremes. Pure functions, no browser.

const ZOOMS: Zoom[] = ["day", "week", "month", "quarter"];

const bar = (id: number, start: string, end: string): RoadmapBar => ({
  task: { id, key: `T-${id}`, title: `Task ${id}`, column_name: "Todo", board_name: "Board", board_slug: "board", is_done: false },
  priority: "medium",
  start,
  end,
  row: id,
  done: false,
  overdue: false,
  conflict: false,
  parent_id: null,
  milestone_id: null,
  status_color: null,
  status_rank: 1,
});

const roadmapOf = (start: string, end: string, bars: RoadmapBar[] = []): Roadmap => ({
  today: "2026-11-13",
  window: { start, end },
  lanes: [{ board: { slug: "board", name: "Board", color: null }, rows: bars }],
  dependencies: [],
  unscheduled: [],
  later: [],
  milestones: [],
});

const range = (start: string, end: string, zoom: Zoom) => {
  const layout = layoutFor(roadmapOf(start, end), zoom);
  return [isoOf(layout.startDay), isoOf(layout.endDay - 1)];
};

test("the range is the window plus a zoom unit each side, snapped, and never less than a week", () => {
  // TEST-TT-073-03 verifies REQ-TT-073-03.
  // 2026-11-13 is a Friday
  expect(range("2026-11-13", "2026-11-13", "day")).toEqual(["2026-11-06", "2026-11-20"]);
  expect(range("2026-11-13", "2026-11-13", "week")).toEqual(["2026-11-02", "2026-11-22"]); // Monday to Sunday
  expect(range("2026-11-13", "2027-01-02", "month")).toEqual(["2026-10-01", "2027-02-28"]);
  expect(range("2026-11-13", "2027-01-02", "quarter")).toEqual(["2026-07-01", "2027-06-30"]);
  // over a year boundary
  expect(range("2027-01-15", "2027-12-05", "month")).toEqual(["2026-12-01", "2028-01-31"]);
  expect(range("2027-01-15", "2027-12-05", "quarter")).toEqual(["2026-10-01", "2028-03-31"]);
  expect(range("2026-12-30", "2027-01-02", "week")).toEqual(["2026-12-21", "2027-01-10"]);
  // years ago and years ahead
  expect(range("2021-03-01", "2029-11-21", "month")).toEqual(["2021-02-01", "2029-12-31"]);
  // whatever the dates, no margin is shorter than 7 days
  for (const zoom of ZOOMS)
    for (let offset = 0; offset < 400; offset += 3) {
      const start = isoOf(dayOf("2026-01-01") + offset);
      const end = isoOf(dayOf("2026-01-01") + offset * 2);
      const layout = layoutFor(roadmapOf(start, end), zoom);
      expect(dayOf(start) - layout.startDay, `${zoom} ${start}`).toBeGreaterThanOrEqual(7);
      expect(layout.endDay - 1 - dayOf(end), `${zoom} ${end}`).toBeGreaterThanOrEqual(7);
    }
});

test("the scale keeps its zoom, stretches a short range and shrinks only past the width ceiling", () => {
  // TEST-TT-073-04 verifies REQ-TT-073-04.
  const decade = layoutFor(roadmapOf("2020-01-01", "2029-12-31"), "day");
  expect(decade.pxPerDay).toBe(40);
  expect(decade.width).toBe((decade.endDay - decade.startDay) * 40);
  const millennium = layoutFor(roadmapOf("2026-01-01", "3026-01-01"), "day", 1200);
  expect(millennium.pxPerDay).toBeLessThan(40);
  expect(millennium.width).toBe(MAX_WIDTH);
  expect(layoutFor(roadmapOf("2026-01-01", "3026-01-01"), "quarter").pxPerDay).toBe(2.4);
  // every date the server accepts (1900 to 2199, REQ-TT-073-13) keeps Days at 40 px: the ceiling is a backstop
  const allowed = layoutFor(roadmapOf("1900-01-01", "2199-12-31"), "day");
  expect(allowed.pxPerDay).toBe(40);
  expect(allowed.width).toBeLessThan(MAX_WIDTH);
  // TT-037 still holds: a short range fills the box
  const short = layoutFor(roadmapOf("2026-11-13", "2026-11-13"), "day", 2000);
  expect(short.width).toBe(2000);
});

test("a view is the part of the timeline in the box, at both ends and in between", () => {
  // TEST-TT-073-05 verifies REQ-TT-073-05.
  const layout = layoutFor(roadmapOf("2020-01-01", "2029-12-31"), "day");
  const box = { width: 1000, height: 600 };
  const start = viewFor(layout, 500, { left: 0, top: 0 }, box);
  expect(start).toMatchObject({ left: 0, top: 0, width: 1000, height: 600, startDay: layout.startDay, firstRow: 0 });
  expect(start.endDay).toBe(layout.startDay + 25);
  expect(start.lastRow).toBeCloseTo(600 / ROW);
  // scrolled past either end (a rubber-band overscroll), the view stays inside the timeline
  const end = viewFor(layout, 500, { left: layout.width + 500, top: 99_999 }, box);
  expect(end.left).toBe(layout.width - 1000);
  expect(end.endDay).toBe(layout.endDay);
  expect(end.lastRow).toBe(500);
  expect(viewFor(layout, 500, { left: -40, top: -10 }, box)).toMatchObject({ left: 0, top: 0 });
  // a box larger than the timeline: the view is the whole timeline
  const small = layoutFor(roadmapOf("2026-11-13", "2026-11-13"), "month");
  expect(viewFor(small, 3, { left: 0, top: 0 }, { width: 99_999, height: 99_999 })).toMatchObject({
    width: small.width,
    height: 3 * ROW,
  });
});

test("a view draws only its own days and rows, however long the range", () => {
  // TEST-TT-073-05 verifies REQ-TT-073-05 and REQ-TT-073-06.
  const box = { width: 1000, height: 600 };
  const counts = (years: number) => {
    const end = isoOf(dayOf("2020-01-01") + years * 365);
    // one bar a week over the whole range, one row each
    const bars = Array.from({ length: Math.floor((years * 365) / 7) }, (_, i) =>
      bar(i, isoOf(dayOf("2020-01-01") + i * 7), isoOf(dayOf("2020-01-01") + i * 7 + 20)),
    );
    const plan = planFor(roadmapOf("2020-01-01", end, bars), "day");
    const view = viewFor(plan.layout, plan.rows.length, { left: plan.layout.width / 2, top: (plan.rows.length * ROW) / 2 }, box);
    const items = visibleItems(plan, view, "day");
    const rows = items.filter((i) => i.t === "bar").map((i) => (i as { row: number }).row);
    for (const row of rows) expect(row + 1).toBeGreaterThan(view.firstRow), expect(row).toBeLessThan(view.lastRow);
    // every bar whose row is in view is drawn
    const wanted = plan.rows.map((_, row) => row).filter((row) => plan.rows[row].kind === "bar" && row + 1 > view.firstRow && row < view.lastRow);
    expect(rows.sort((a, b) => a - b)).toEqual(wanted);
    return { items: items.length, ticks: items.filter((i) => i.t === "tick").length };
  };
  const one = counts(1);
  const forty = counts(40);
  expect(forty.ticks).toBeLessThanOrEqual(1000 / 40 + 2);
  expect(forty.items).toBeLessThanOrEqual(one.items + 2);

  // header labels: the view's days and one box width either side, in steady chunks
  const layout = layoutFor(roadmapOf("2020-01-01", "2059-12-31"), "day");
  for (const left of [0, 12_345, layout.width / 2, layout.width - 1000]) {
    const view = viewFor(layout, 10, { left, top: 0 }, box);
    const [first, last] = labelDays(layout, view.left, box.width, "day");
    expect(first).toBeLessThanOrEqual(Math.floor(view.startDay));
    expect(last).toBeGreaterThanOrEqual(Math.ceil(view.endDay) - 1);
    expect((last - first + 1) * layout.pxPerDay).toBeLessThanOrEqual(3 * box.width + 2 * layout.pxPerDay);
  }
  expect(labelDays(layout, 12_010, 1000, "day")).toEqual(labelDays(layout, 12_900, 1000, "day"));
});

test("the header range includes the active prior month label in a narrow view", () => {
  // TEST-TT-082-02 verifies REQ-TT-082-01.
  const layout = layoutFor(roadmapOf("2024-12-01", "2025-03-31"), "month", 70);
  const left = (dayOf("2024-12-30") - layout.startDay) * layout.pxPerDay;
  const [first, last] = labelDays(layout, left, 70, "month");
  expect(ticksFor("month", first, last).some((tick) => tick.day === dayOf("2024-12-01"))).toBe(true);

  const quarter = layoutFor(roadmapOf("2024-01-01", "2025-06-30"), "quarter", 160);
  const quarterLeft = (dayOf("2024-06-28") - quarter.startDay) * quarter.pxPerDay;
  const [quarterFirst, quarterLast] = labelDays(quarter, quarterLeft, 160, "quarter");
  expect(ticksFor("quarter", quarterFirst, quarterLast).some((tick) => tick.day === dayOf("2024-04-01"))).toBe(true);
});

test("the bar under a point of the canvas is read against the view, at both ends of a long range", () => {
  // TEST-TT-073-16 verifies REQ-TT-073-16.
  const bars = [bar(1, "2021-03-01", "2021-04-15"), bar(2, "2029-11-01", "2029-11-21")];
  const plan = planFor(roadmapOf("2021-03-01", "2029-11-21", bars), "day");
  const box = { width: 1000, height: 600 };
  // rows: 0 is the lane, 1 and 2 the bars; a bar is 16 px tall in its 28 px row
  const start = viewFor(plan.layout, plan.rows.length, { left: 0, top: 0 }, box);
  const x1 = (dayOf("2021-03-01") - plan.layout.startDay) * 40 + 10;
  expect(barAt(plan, start, x1, 1.5 * ROW)?.bar.task.id).toBe(1);
  expect(barAt(plan, start, x1, 1.5 * ROW + 9)).toBeUndefined(); // the gap between bars
  expect(barAt(plan, start, x1, 2.5 * ROW)).toBeUndefined(); // bar 2 is years away
  expect(barAt(plan, start, x1, 0.5 * ROW)).toBeUndefined(); // the lane's row
  const end = viewFor(plan.layout, plan.rows.length, { left: plan.layout.width, top: 0 }, box);
  const x2 = (dayOf("2029-11-21") - plan.layout.startDay) * 40 + 20 - end.left;
  expect(barAt(plan, end, x2, 2.5 * ROW)?.bar.task.id).toBe(2);
  expect(barAt(plan, end, x2 + 40, 2.5 * ROW)).toBeUndefined(); // the day after its due date
});

test("a rail row scrolls its bar into view only when it is not already", () => {
  // TEST-TT-073-05 verifies REQ-TT-073-09.
  const layout = layoutFor(roadmapOf("2020-01-01", "2029-12-31"), "day");
  const x = (iso: string) => (dayOf(iso) - layout.startDay) * 40;
  const view = { left: x("2026-11-01"), width: 1000 };
  expect(revealLeft(layout, view, { start: "2026-11-03", end: "2026-11-10" })).toBeNull();
  expect(revealLeft(layout, view, { start: "2021-03-01", end: "2021-04-15" })).toBe(x("2021-03-01") - 24);
  expect(revealLeft(layout, view, { start: "2029-11-01", end: "2029-11-21" })).toBe(x("2029-11-01") - 24);
  // half in view counts as out of view; the oldest bar cannot go left of the range
  expect(revealLeft(layout, view, { start: "2026-10-25", end: "2026-11-05" })).toBe(x("2026-10-25") - 24);
  expect(revealLeft(layout, { left: 99_999, width: 1000 }, { start: "2019-12-25", end: "2020-01-02" })).toBe(0);
});
