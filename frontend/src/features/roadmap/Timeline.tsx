import { Flag } from "lucide-react";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Chart, type ChartInstance, type Palette } from "@/features/analytics/Chart";
import type { Roadmap, RoadmapBar, Zoom } from "@/lib/types";
import { usePhone } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { optionFor, type Frame, type Ghost, type Plan } from "./chartOption";
import {
  EDGE,
  RAIL,
  RAIL_PHONE,
  ROW,
  barAt,
  chipRows,
  dayAt,
  dayOf,
  dragged,
  isoOf,
  labelDays,
  planFor,
  revealLeft,
  shortDate,
  statusColor,
  ticksFor,
  viewFor,
  visibleItems,
  xOf,
  type DragMode,
  type Layout,
  type Row,
  type View,
} from "./model";

export interface Reschedule {
  bar: RoadmapBar;
  start_date?: string;
  due_date?: string;
}

const CHIP_H = 22;
const HEADER_TOP = 40;
const CARD_W = 264;
const CARD_H = 116;
/** The DOM draws with the theme's variables, so the legend and the canvas agree in every theme. */
const CSS_PALETTE = { ok: "var(--ok)", soft: "var(--ink-soft)" };

/** Where the timeline opens: today 120 px from the left edge (TT-073). */
const todayLeft = (layout: Layout, today: number) => Math.max(xOf(layout, today) - 120, 0);

/** What the canvas draws for the box's scroll position (TT-073). */
interface Live {
  plan: Plan;
  zoom: Zoom;
  box: { width: number; height: number };
  today: number;
  highlight: number | null;
  focus: number | null;
}
const frameOf = (s: Live, scroll: { left: number; top: number }): Frame => {
  const view = viewFor(s.plan.layout, s.plan.rows.length, scroll, s.box);
  return { view, items: visibleItems(s.plan, view, s.zoom), today: s.today, highlight: s.highlight, focus: s.focus };
};

/** The hover box: everything about one bar, beside it, flipped left near the view's right edge. */
function BarCard({ bar, row, layout, view, milestone }: { bar: RoadmapBar; row: number; layout: Layout; view: View; milestone: string | null }) {
  const right = xOf(layout, dayOf(bar.end) + 1) + 8;
  const left = right + CARD_W > view.left + view.width ? Math.max(xOf(layout, dayOf(bar.start)) - 8 - CARD_W, view.left) : right;
  const top = Math.max(view.top, Math.min(row * ROW, view.top + view.height - CARD_H));
  const flags = [bar.overdue && "Overdue", bar.conflict && "Starts before a blocker is finished", bar.done && "Done"].filter(Boolean);
  return (
    <div
      role="tooltip"
      className="animate-fade-in pointer-events-none absolute z-10 flex flex-col gap-0.5 rounded-card border border-line bg-surface p-2.5 text-xs shadow-lg"
      style={{ left, top, width: CARD_W }}
    >
      <p className="flex gap-1.5 font-semibold">
        <span className="shrink-0 font-mono text-ink-soft">{bar.task.key}</span>
        <span className="truncate">{bar.task.title}</span>
      </p>
      <p className="flex items-center gap-1.5">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: statusColor(bar, CSS_PALETTE) }} />
        {bar.task.column_name}
        <span className="text-ink-soft">· {bar.priority} priority</span>
      </p>
      <p>
        {shortDate(bar.start)} → {shortDate(bar.end)}
      </p>
      <p className="truncate text-ink-soft">
        {milestone ?? "No milestone"} · {bar.task.board_name}
      </p>
      {flags.length > 0 && <p className="font-semibold text-prio-urgent">{flags.join(" · ")}</p>}
    </div>
  );
}

/**
 * The task names: buttons, so the keyboard reaches every bar. Kept apart and memoised, so a scroll that
 * reaches new header labels does not render hundreds of rows again.
 */
const Rail = memo(function Rail({
  rows,
  plan,
  width,
  height,
  onOpen,
  onFocus,
  reveal,
}: {
  rows: Row[];
  plan: Plan;
  width: number;
  height: number;
  onOpen: (bar: RoadmapBar) => void;
  onFocus: (id: number | null) => void;
  reveal: (bar: RoadmapBar) => void;
}) {
  return (
    <ol aria-label="Tasks on the roadmap" className="sticky left-0 z-20 shrink-0 border-r border-line bg-surface" style={{ width, height }}>
      {rows.map((r, i) =>
        r.kind === "lane" ? (
          <li
            key={`lane-${r.lane.board.slug}`}
            className="flex items-center gap-1.5 bg-surface-2 px-3 text-xs font-bold tracking-wide uppercase"
            style={{ height: ROW }}
          >
            <span className="h-2 w-2 rounded-full bg-ink-soft" style={r.lane.board.color ? { background: r.lane.board.color } : undefined} />
            <span className="truncate">{r.lane.board.name}</span>
            {r.lane.rows.length === 0 && <span className="font-normal text-ink-soft normal-case">nothing dated</span>}
          </li>
        ) : (
          <li key={r.bar.task.id} style={{ height: ROW }}>
            <button
              type="button"
              data-task-id={r.bar.task.id}
              data-start={r.bar.start}
              data-end={r.bar.end}
              data-row={i}
              aria-label={`${r.bar.task.key} ${r.bar.task.title}, ${shortDate(r.bar.start)} to ${shortDate(r.bar.end)}${r.bar.conflict ? ", starts before a blocker is finished" : ""}${r.bar.overdue ? ", overdue" : ""}`}
              onClick={() => {
                reveal(r.bar);
                onOpen(r.bar);
              }}
              onMouseEnter={() => onFocus(r.bar.task.id)}
              onMouseLeave={() => onFocus(null)}
              onFocus={() => {
                reveal(r.bar);
                onFocus(r.bar.task.id);
              }}
              onBlur={() => onFocus(null)}
              className={cn(
                "flex w-full items-center gap-1.5 truncate px-3 text-left text-xs hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
                r.bar.parent_id !== null && plan.bars.has(r.bar.parent_id) && "pl-7",
                r.bar.done && "text-ink-soft",
              )}
              style={{ height: ROW }}
            >
              <span className="shrink-0 font-mono text-[11px] text-ink-soft">{r.bar.task.key}</span>
              <span className={cn("truncate", r.bar.done && "line-through")}>{r.bar.task.title}</span>
            </button>
          </li>
        ),
      )}
    </ol>
  );
});

/**
 * Board lanes and bars. The task names sit in a sticky rail, the labels and milestones in a sticky header,
 * and the timeline element is as wide as the whole range, so the browser scrolls it natively. The canvas is
 * only the size of the visible box (TT-073): it sticks beside the rail and under the header, and each
 * scroll redraws the days and rows in view (grid, today line, bars, arrows, milestone lines), so no range
 * is too long to draw. It also handles dragging bars, and panning on empty space.
 */
export function Timeline({
  roadmap,
  zoom,
  highlight,
  onHighlight,
  onOpen,
  onReschedule,
  onDropTask,
}: {
  roadmap: Roadmap;
  zoom: Zoom;
  highlight: number | null;
  onHighlight: (id: number | null) => void;
  onOpen: (bar: RoadmapBar) => void;
  /** Resolves when the server has taken the change; a refusal rejects and the bar snaps back. */
  onReschedule: (change: Reschedule) => Promise<unknown>;
  onDropTask: (taskId: number, dueDate: string) => Promise<unknown>;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const rail = usePhone() ? RAIL_PHONE : RAIL;
  // The scrolling box's inner size: a short range stretches to fill it (TT-037), the canvas is at most it.
  const [client, setClient] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const measure = () =>
      setClient((c) => (c.width === box.clientWidth && c.height === box.clientHeight ? c : { width: box.clientWidth, height: box.clientHeight }));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  const available = Math.max(0, Math.floor(client.width - rail));
  const plan = useMemo(() => planFor(roadmap, zoom, available), [roadmap, zoom, available]);
  const { layout, rows } = plan;
  const today = dayOf(roadmap.today);
  const [focus, setFocus] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dropping, setDropping] = useState(false);
  const chart = useRef<ChartInstance | null>(null);
  const ghost = useRef<Ghost | null>(null);

  // header: milestone chips (stacked when close) and a Today pill; labels follow the view
  const chips = roadmap.milestones
    .map((m) => ({ m, x: xOf(layout, dayOf(m.target_date) + 0.5), width: 40 + m.name.length * 6.6 + 34 }))
    .filter((c) => c.x >= 0 && c.x <= layout.width);
  const chipRow = chipRows(chips.map((c) => ({ id: c.m.id, x: c.x - 7, width: c.width })));
  const stacks = Math.max(1, ...[...chipRow.values()].map((r) => r + 1));
  const headerH = HEADER_TOP + stacks * (CHIP_H + 2) + 4;
  const height = Math.max(rows.length, 1) * ROW;
  const boxHeight = Math.max(0, client.height - headerH);
  const box = useMemo(() => ({ width: available, height: boxHeight }), [available, boxHeight]);
  // the canvas's size: the view's, wherever it is scrolled
  const size = viewFor(layout, rows.length, { left: 0, top: 0 }, box);

  // What the pointer handlers and the scroll handler need, without re-rendering.
  const live = useRef({
    plan,
    zoom,
    box,
    today,
    highlight,
    focus,
    onOpen,
    onReschedule,
    frame: null as Frame | null,
    palette: null as Palette | null,
    placed: null as { zoom: Zoom; day: number } | null,
    /** The pointer over the canvas (offsets from its top left), and the bar it shows the box of. */
    pointer: null as { x: number; y: number } | null,
    hovered: null as number | null,
    pending: 0,
  });
  Object.assign(live.current, { plan, zoom, box, today, highlight, focus, onOpen, onReschedule });

  const build = useCallback(
    (palette: Palette) => {
      const el = scroller.current;
      const frame = frameOf({ plan, zoom, box, today, highlight, focus }, { left: el?.scrollLeft ?? 0, top: el?.scrollTop ?? 0 });
      live.current.frame = frame;
      live.current.palette = palette;
      return optionFor(frame, palette, ghost);
    },
    [plan, zoom, box, today, highlight, focus],
  );

  // The header labels the days around the view, in chunks of one box width.
  const [labelSpan, setLabelSpan] = useState<[number, number]>([0, -1]);
  const labels = useMemo(() => ticksFor(zoom, labelSpan[0], labelSpan[1]).filter((t) => t.label), [zoom, labelSpan]);
  const labelContainers = useRef(new Map<number, HTMLDivElement>());
  const labelSpans = useRef(new Map<number, HTMLSpanElement>());
  const labelWidths = useRef(new Map<number, number>());
  const positionLabelsRef = useRef<(scrollLeft: number) => void>(() => {});
  const positionLabels = useCallback(
    (scrollLeft: number) => {
      const visibleLeft = layout.startDay + scrollLeft / layout.pxPerDay;
      let active = -1;
      labels.forEach((label, index) => {
        if (label.day <= visibleLeft) active = index;
      });
      let previousRight = scrollLeft;
      labels.forEach((label, index) => {
        const container = labelContainers.current.get(label.day);
        if (!container) return;
        if (index < active) {
          container.style.visibility = "hidden";
          return;
        }
        container.style.visibility = "visible";
        const natural = xOf(layout, label.day);
        const left = index === active ? Math.max(natural, scrollLeft) : Math.max(natural, previousRight + 4);
        container.style.left = `${left}px`;
        container.style.zIndex = index === active ? "20" : "10";
        previousRight = left + (labelWidths.current.get(label.day) ?? 0);
      });
    },
    [labels, layout],
  );

  useLayoutEffect(() => {
    positionLabelsRef.current = positionLabels;
    const visibleLabels = new Set(labels.map((label) => label.day));
    for (const day of labelWidths.current.keys()) {
      if (!visibleLabels.has(day)) labelWidths.current.delete(day);
    }
    labels.forEach((label) => {
      labelWidths.current.set(label.day, labelSpans.current.get(label.day)?.getBoundingClientRect().width ?? 0);
    });
    positionLabels(scroller.current?.scrollLeft ?? 0);
    const observer = new ResizeObserver((entries) => {
      let changed = false;
      for (const entry of entries) {
        const label = labels.find((candidate) => labelSpans.current.get(candidate.day) === entry.target);
        if (!label) continue;
        const width = (entry.target as HTMLSpanElement).getBoundingClientRect().width;
        if (Math.abs((labelWidths.current.get(label.day) ?? -1) - width) >= 0.25) {
          labelWidths.current.set(label.day, width);
          changed = true;
        }
      }
      if (changed) positionLabels(scroller.current?.scrollLeft ?? 0);
    });
    labels.forEach((label) => {
      const span = labelSpans.current.get(label.day);
      if (span) observer.observe(span);
    });
    return () => observer.disconnect();
  }, [labels, layout.width, positionLabels]);

  /** The view the box is scrolled to now: what the pointer is over, even before the next redraw. */
  const liveView = useCallback(() => {
    const s = live.current;
    const el = scroller.current;
    return viewFor(s.plan.layout, s.plan.rows.length, { left: el?.scrollLeft ?? 0, top: el?.scrollTop ?? 0 }, s.box);
  }, []);

  /** The hover box shows the bar under the pointer, also after a redraw moved the bars under a still pointer. */
  const hoverFromPointer = useCallback(() => {
    const s = live.current;
    if (!s.pointer) return;
    const id = barAt(s.plan, liveView(), s.pointer.x, s.pointer.y)?.bar.task.id ?? null;
    if (id === s.hovered) return;
    s.hovered = id;
    setFocus(id);
  }, [liveView]);

  /** Draws the canvas for the box's scroll position, outside React, and moves the header's labels. */
  const redraw = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const s = live.current;
    const frame = frameOf(s, { left: el.scrollLeft, top: el.scrollTop });
    s.frame = frame;
    if (chart.current && s.palette) chart.current.setOption({ ...optionFor(frame, s.palette, ghost), animation: false }, true);
    const [first, last] = labelDays(s.plan.layout, frame.view.left, s.box.width, s.zoom);
    setLabelSpan((span) => (span[0] === first && span[1] === last ? span : [first, last]));
    positionLabelsRef.current(el.scrollLeft);
    hoverFromPointer();
  }, [hoverFromPointer]);

  /** A scroll keeps the left-edge date at once and redraws at most once a frame. */
  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const s = live.current;
    s.placed = { zoom: s.zoom, day: s.plan.layout.startDay + el.scrollLeft / s.plan.layout.pxPerDay };
    if (s.pending) return;
    s.pending = requestAnimationFrame(() => {
      s.pending = 0;
      redraw();
    });
  }, [redraw]);
  useEffect(() => () => cancelAnimationFrame(live.current.pending), []);

  // Open with today in view, and again on a zoom change; new data or a resize keeps the date at the left edge.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || available === 0) return;
    const s = live.current;
    el.scrollLeft = s.placed?.zoom === zoom ? xOf(layout, s.placed.day) : todayLeft(layout, today);
    s.placed = { zoom, day: layout.startDay + el.scrollLeft / layout.pxPerDay };
    redraw(); // at once, also when the position did not change: then no scroll event comes
  }, [layout, zoom, today, available, redraw]);

  /** A rail row brings its bar into view (TT-073). */
  const reveal = useCallback(
    (bar: RoadmapBar) => {
      const el = scroller.current;
      if (!el || live.current.box.width === 0) return;
      const left = revealLeft(live.current.plan.layout, liveView(), bar);
      if (left !== null) el.scrollLeft = left;
    },
    [liveView],
  );

  const setGhost = (next: Ghost | null) => {
    ghost.current = next;
    const start = live.current.frame?.view.startDay ?? 0;
    chart.current?.setOption({ series: [{ id: "ghost", data: [[start, next?.row ?? 0]] }] });
  };

  /**
   * Pointer handling lives here, not in React state: a drag redraws one rectangle per frame. What is under
   * the pointer comes from `barAt` on the box's scroll position now, not from the frame drawn last (TT-073).
   * Only a mouse drags a bar or pans; a touch scrolls natively, and a tap opens the bar.
   */
  const attach = useCallback((instance: ChartInstance) => {
    chart.current = instance;
    const zr = instance.getZr();
    const isMouse = (e: unknown): e is MouseEvent => e instanceof MouseEvent;
    zr.on("mousemove", (e) => {
      if (!isMouse(e.event)) return; // no hover box for a touch
      live.current.pointer = { x: e.offsetX, y: e.offsetY };
      hoverFromPointer();
    });
    zr.on("globalout", () => {
      const s = live.current;
      s.pointer = null;
      if (s.hovered === null) return;
      s.hovered = null;
      setFocus(null);
    });
    zr.on("click", (e) => {
      if (isMouse(e.event)) return; // a mouse opens on mouseup, below
      const item = barAt(live.current.plan, liveView(), e.offsetX, e.offsetY);
      if (item) live.current.onOpen(item.bar);
    });
    zr.on("mousedown", (e) => {
      const down = e.event as unknown;
      const el = scroller.current;
      if (!el || !isMouse(down) || down.button !== 0) return;
      const item = barAt(live.current.plan, liveView(), e.offsetX, e.offsetY);
      if (item) dragBar(el, item, down.clientX, e.offsetX);
      else pan(el, down);
    });

    /** A bar drag: the pointer's movement plus any scroll since it began, in whole days. */
    const dragBar = (el: HTMLDivElement, item: { row: number; bar: RoadmapBar }, clientX: number, offsetX: number) => {
      const s = live.current;
      const layout = s.plan.layout;
      const bar = item.bar;
      const x0 = xOf(layout, dayOf(bar.start));
      const x1 = xOf(layout, dayOf(bar.end) + 1);
      const edge = Math.min(EDGE, (x1 - x0) / 3);
      const where = liveView().left + offsetX;
      const mode: DragMode = where <= x0 + edge ? "start" : where >= x1 - edge ? "end" : "move";
      const from = { x: clientX, left: el.scrollLeft };
      let x = clientX;
      let delta = 0;
      let moved = false;
      // new data or a resize changed the scale or the range: the preview no longer means a date
      const changed = () => s.plan.layout.startDay !== layout.startDay || s.plan.layout.pxPerDay !== layout.pxPerDay;
      const days = () => {
        const dx = x - from.x + (el.scrollLeft - from.left);
        if (Math.abs(dx) > 3) moved = true;
        return Math.round(dx / layout.pxPerDay);
      };
      const stop = () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
        el.removeEventListener("scroll", follow);
      };
      const follow = () => {
        if (changed()) {
          stop();
          setGhost(null);
          return;
        }
        const next = days();
        if (next === delta && ghost.current) return;
        delta = next;
        const span = dragged(bar, mode, delta);
        if (moved) setGhost({ row: item.row, start: span.start, end: span.end });
      };
      const onMove = (e: MouseEvent) => {
        x = e.clientX;
        follow();
      };
      const onUp = async () => {
        stop();
        if (changed()) return setGhost(null);
        delta = days();
        if (!moved || delta === 0) {
          setGhost(null);
          if (!moved) s.onOpen(bar);
          return;
        }
        const span = dragged(bar, mode, delta);
        const change: Reschedule = { bar };
        if (mode !== "end") change.start_date = isoOf(span.start);
        if (mode !== "start") change.due_date = isoOf(span.end);
        setError(null);
        try {
          await s.onReschedule(change);
        } catch (e) {
          setError(e instanceof Error ? e.message : String(e));
        }
        setGhost(null); // the refreshed bar is where the ghost was, or the change was refused
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
      el.addEventListener("scroll", follow);
    };

    /** Dragging empty space with the mouse pans the timeline. */
    const pan = (el: HTMLDivElement, down: MouseEvent) => {
      const from = { x: down.clientX, y: down.clientY, left: el.scrollLeft, top: el.scrollTop };
      const onMove = (m: MouseEvent) => {
        el.scrollLeft = from.left - (m.clientX - from.x);
        el.scrollTop = from.top - (m.clientY - from.y);
      };
      const onUp = () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nothing = roadmap.lanes.every((l) => l.rows.length === 0);
  const dependencies = roadmap.dependencies;
  const drawn = [...plan.bars.values()];
  const colors = Object.fromEntries(drawn.map(({ bar }) => [bar.task.id, statusColor(bar, CSS_PALETTE)]));
  // one legend chip per status drawn, in board column order
  const statuses = new Map<string, { name: string; color: string }>();
  for (const { bar } of [...drawn].sort((a, b) => a.bar.status_rank - b.bar.status_rank)) {
    const color = colors[bar.task.id];
    statuses.set(`${bar.task.column_name}|${color}`, { name: bar.task.column_name, color });
  }
  const focused = focus === null ? undefined : plan.bars.get(focus);
  const shownView = live.current.frame?.view;

  return (
    <div className="flex min-h-0 flex-col gap-2">
      {error && (
        <p role="alert" className="rounded-chip border border-prio-urgent/40 bg-prio-urgent/10 px-3 py-1.5 text-prio-urgent">
          That change was not saved: {error}
        </p>
      )}
      <div className="flex items-center gap-2">
        {statuses.size > 0 && (
          <ul role="list" aria-label="Statuses" className="flex flex-wrap items-center gap-1.5">
            {[...statuses.values()].map((s) => (
              <li
                key={`${s.name}|${s.color}`}
                data-color={s.color}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-0.5 text-xs"
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                {s.name}
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          onClick={() => {
            if (scroller.current) scroller.current.scrollLeft = todayLeft(layout, today);
          }}
          className="ml-auto shrink-0 rounded-chip border border-line bg-surface px-2.5 py-1 text-xs hover:bg-surface-2 max-md:min-h-11"
        >
          Today
        </button>
      </div>
      <div
        ref={scroller}
        onScroll={onScroll}
        className="relative max-h-[min(68vh,60rem)] overflow-auto rounded-card border border-line bg-surface"
        aria-label="Scrollable roadmap"
      >
        <div style={{ width: rail + layout.width }}>
          <div className="sticky top-0 z-30 flex border-b border-line bg-surface" style={{ height: headerH }}>
            <div
              className="sticky left-0 z-40 shrink-0 border-r border-line bg-surface px-3 pt-1.5 text-[11px] font-semibold tracking-wide text-ink-soft uppercase"
              style={{ width: rail }}
            >
              Boards and tasks
            </div>
            <div className="relative shrink-0" style={{ width: layout.width }}>
              {/* Keep the current period label beside the rail and space later labels to avoid collisions. */}
              {labels.map((t) => (
                <div
                  key={t.day}
                  ref={(element) => {
                    if (element) labelContainers.current.set(t.day, element);
                    else labelContainers.current.delete(t.day);
                  }}
                  className="pointer-events-none absolute top-1"
                  style={{ left: xOf(layout, t.day), zIndex: 10 }}
                >
                  <span
                    ref={(element) => {
                      if (element) labelSpans.current.set(t.day, element);
                      else labelSpans.current.delete(t.day);
                    }}
                    data-day-label={zoom === "day" ? t.day : undefined}
                    className="block w-max pl-1.5 text-[11px] font-semibold whitespace-nowrap text-ink-soft"
                  >
                    {t.label}
                  </span>
                </div>
              ))}
              <span
                data-testid="today-pill"
                data-today={roadmap.today}
                className="absolute z-10 -translate-x-1/2 rounded-full bg-accent px-1.5 text-[10px] font-bold text-accent-ink"
                style={{ left: xOf(layout, today + 0.5), top: 21 }}
              >
                Today
              </span>
              {chips.map(({ m, x }) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={highlight === m.id}
                  data-milestone={m.id}
                  data-day={m.target_date}
                  aria-label={`${m.name}, ${m.done} of ${m.total} done${m.late ? ", late" : ""}`}
                  title={`${m.name}, ${shortDate(m.target_date)}${m.late ? " (late)" : ""}. Click to highlight its tasks`}
                  onClick={() => onHighlight(highlight === m.id ? null : m.id)}
                  className={cn(
                    "absolute inline-flex -translate-x-[7px] items-center gap-1 rounded-full border px-2 text-[11px] font-semibold whitespace-nowrap",
                    m.late ? "border-prio-urgent/50 bg-prio-urgent/10 text-prio-urgent" : "border-claude/40 bg-claude-soft text-claude",
                    highlight === m.id && "ring-2 ring-ink",
                  )}
                  style={{ left: x, top: HEADER_TOP + (chipRow.get(m.id) ?? 0) * (CHIP_H + 2), height: CHIP_H }}
                >
                  <Flag size={11} />
                  {m.name}
                  <span className="font-mono">
                    {m.done}/{m.total}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex">
            <Rail rows={rows} plan={plan} width={rail} height={height} onOpen={onOpen} onFocus={setFocus} reveal={reveal} />
            <div
              className={cn("relative shrink-0", dropping && "outline-2 -outline-offset-2 outline-accent outline-dashed")}
              style={{ width: layout.width, height }}
              data-testid="timeline"
              data-px-per-day={layout.pxPerDay}
              data-start-day={layout.startDay}
              data-today={roadmap.today}
              data-bars={plan.bars.size}
              data-dependencies={dependencies.length}
              data-conflicts={dependencies.filter((d) => d.conflict).length}
              data-colors={JSON.stringify(colors)}
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes("application/x-roadmap-task")) return;
                e.preventDefault();
                setDropping(true);
              }}
              onDragLeave={() => setDropping(false)}
              onDrop={async (e) => {
                setDropping(false);
                const id = Number(e.dataTransfer.getData("application/x-roadmap-task"));
                if (!id) return;
                e.preventDefault();
                const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
                setError(null);
                try {
                  await onDropTask(id, isoOf(dayAt(layout, x)));
                } catch (err) {
                  setError(err instanceof Error ? err.message : String(err));
                }
              }}
            >
              {size.width > 0 && size.height > 0 && (
                <div className="sticky" style={{ left: rail, top: headerH, width: size.width, height: size.height }}>
                  <Chart label="Roadmap timeline" build={build} onInit={attach} height={size.height} width={size.width} />
                  {/* in the sticky box, so it stays beside the rail (the phone's too) wherever the box is scrolled */}
                  {nothing && <p className="absolute top-1 left-4 z-10 whitespace-nowrap text-ink-soft">Nothing is scheduled yet.</p>}
                </div>
              )}
              {focused && shownView && (
                <BarCard
                  bar={focused.bar}
                  row={focused.row}
                  layout={layout}
                  view={shownView}
                  milestone={roadmap.milestones.find((m) => m.id === focused.bar.milestone_id)?.name ?? null}
                />
              )}
            </div>
          </div>
        </div>
      </div>
      <ul className="sr-only" aria-label="Dependencies">
        {dependencies.map((d) => {
          const from = plan.bars.get(d.from_id)?.bar.task;
          const to = plan.bars.get(d.to_id)?.bar.task;
          return (
            <li key={`${d.from_id}-${d.to_id}`} data-conflict={d.conflict}>
              {from?.key} blocks {to?.key}
              {d.conflict ? " (scheduling conflict)" : ""}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export type { Plan };
