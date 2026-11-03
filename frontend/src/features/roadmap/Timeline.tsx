import { Flag } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chart, type ChartInstance } from "@/features/analytics/Chart";
import type { Roadmap, RoadmapBar, Zoom } from "@/lib/types";
import { cn } from "@/lib/utils";
import { optionFor, planFor, type Ghost, type Plan } from "./chartOption";
import { EDGE, RAIL, ROW, chipRows, dayAt, dayOf, dragged, isoOf, pixelRatioFor, shortDate, ticksFor, xOf, type DragMode } from "./model";

export interface Reschedule {
  bar: RoadmapBar;
  start_date?: string;
  due_date?: string;
}

const CHIP_H = 22;
const HEADER_TOP = 40;

/**
 * Board lanes and bars on one ECharts canvas. The task names sit in a sticky rail made of buttons
 * (so the keyboard reaches every bar), the month labels and milestones in a sticky header; the
 * canvas draws the grid, today line, bars, arrows and milestone lines, and handles dragging.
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
  const plan = useMemo(() => planFor(roadmap, zoom), [roadmap, zoom]);
  const { layout, rows } = plan;
  const today = dayOf(roadmap.today);
  const [focus, setFocus] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dropping, setDropping] = useState(false);
  const chart = useRef<ChartInstance | null>(null);
  const ghost = useRef<Ghost | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const live = useRef({ plan, onOpen, onReschedule });
  live.current = { plan, onOpen, onReschedule };

  const build = useCallback(
    (palette: Parameters<typeof optionFor>[1]) => optionFor({ plan, today, highlight, focus }, palette, ghost),
    [plan, today, highlight, focus],
  );

  // Open with today in view: the past is a scroll to the left.
  const scrolledFor = useRef("");
  useEffect(() => {
    const key = `${zoom}|${roadmap.window.start}|${roadmap.window.end}`;
    if (scrolledFor.current === key || !scroller.current) return;
    scrolledFor.current = key;
    scroller.current.scrollLeft = Math.max(xOf(layout, today) - 120, 0);
  }, [zoom, roadmap.window.start, roadmap.window.end, layout, today]);

  const setGhost = (next: Ghost | null) => {
    ghost.current = next;
    chart.current?.setOption({ series: [{ id: "ghost", data: [[live.current.plan.layout.startDay, next?.row ?? 0]] }] });
  };

  /** Pointer handling lives here, not in React state: a drag redraws one rectangle per frame. */
  const attach = useCallback((instance: ChartInstance) => {
    chart.current = instance;
    instance.on("mousedown", (p: unknown) => {
      const point = p as { seriesId?: string; dataIndex: number; event: { offsetX: number; event: MouseEvent } };
      if (point.seriesId !== "plan") return;
      const { plan: current } = live.current;
      const item = current.items[point.dataIndex];
      if (item?.t !== "bar") return;
      const bar = item.bar;
      const x0 = xOf(current.layout, dayOf(bar.start));
      const x1 = xOf(current.layout, dayOf(bar.end) + 1);
      const edge = Math.min(EDGE, (x1 - x0) / 3);
      const where = point.event.offsetX;
      const mode: DragMode = where <= x0 + edge ? "start" : where >= x1 - edge ? "end" : "move";
      const from = point.event.event.clientX;
      let delta = 0;
      let moved = false;

      const onMove = (e: MouseEvent) => {
        const dx = e.clientX - from;
        if (Math.abs(dx) > 3) moved = true;
        const days = Math.round(dx / current.layout.pxPerDay);
        if (days === delta && ghost.current) return;
        delta = days;
        const next = dragged(bar, mode, delta);
        if (moved) setGhost({ row: item.row, start: next.start, end: next.end });
      };
      const onUp = async () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
        if (!moved || delta === 0) {
          setGhost(null);
          if (!moved) live.current.onOpen(bar);
          return;
        }
        const next = dragged(bar, mode, delta);
        const change: Reschedule = { bar };
        if (mode !== "end") change.start_date = isoOf(next.start);
        if (mode !== "start") change.due_date = isoOf(next.end);
        setError(null);
        try {
          await live.current.onReschedule(change);
        } catch (e) {
          setError(e instanceof Error ? e.message : String(e));
        }
        setGhost(null); // the refreshed bar is where the ghost was, or the change was refused
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // header: labels, milestone chips (stacked when close), a Today pill
  const labels = useMemo(() => ticksFor(zoom, layout.startDay, layout.endDay - 1).filter((t) => t.label), [zoom, layout]);
  const chips = roadmap.milestones
    .map((m) => ({ m, x: xOf(layout, dayOf(m.target_date) + 0.5), width: 40 + m.name.length * 6.6 + 34 }))
    .filter((c) => c.x >= 0 && c.x <= layout.width);
  const chipRow = chipRows(chips.map((c) => ({ id: c.m.id, x: c.x - 7, width: c.width })));
  const stacks = Math.max(1, ...[...chipRow.values()].map((r) => r + 1));
  const headerH = HEADER_TOP + stacks * (CHIP_H + 2) + 4;
  const height = Math.max(rows.length, 1) * ROW;
  // Very tall or very wide (Days over a long window) canvases are drawn at one pixel per CSS pixel.
  const pixelRatio = rows.length > 150 ? 1 : pixelRatioFor(layout.width, height, window.devicePixelRatio || 1);

  const nothing = roadmap.lanes.every((l) => l.rows.length === 0);
  const dependencies = roadmap.dependencies;

  return (
    <div className="flex min-h-0 flex-col gap-2">
      {error && (
        <p role="alert" className="rounded-chip border border-prio-urgent/40 bg-prio-urgent/10 px-3 py-1.5 text-prio-urgent">
          That change was not saved: {error}
        </p>
      )}
      <div
        ref={scroller}
        className="relative max-h-[min(68vh,60rem)] overflow-auto rounded-card border border-line bg-surface"
        aria-label="Scrollable roadmap"
      >
        <div style={{ width: RAIL + layout.width }}>
          <div className="sticky top-0 z-30 flex border-b border-line bg-surface" style={{ height: headerH }}>
            <div
              className="sticky left-0 z-40 shrink-0 border-r border-line bg-surface px-3 pt-1.5 text-[11px] font-semibold tracking-wide text-ink-soft uppercase"
              style={{ width: RAIL }}
            >
              Boards and tasks
            </div>
            <div className="relative shrink-0" style={{ width: layout.width }}>
              {labels.map((t) => (
                <span
                  key={t.day}
                  data-day-label={zoom === "day" ? t.day : undefined}
                  className="absolute top-1 pl-1.5 text-[11px] font-semibold whitespace-nowrap text-ink-soft"
                  style={{ left: xOf(layout, t.day) }}
                >
                  {t.label}
                </span>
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
            <ol
              aria-label="Tasks on the roadmap"
              className="sticky left-0 z-20 shrink-0 border-r border-line bg-surface"
              style={{ width: RAIL, height }}
            >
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
                      onClick={() => onOpen(r.bar)}
                      onMouseEnter={() => setFocus(r.bar.task.id)}
                      onMouseLeave={() => setFocus(null)}
                      onFocus={() => setFocus(r.bar.task.id)}
                      onBlur={() => setFocus(null)}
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
            <div
              className={cn("relative shrink-0", dropping && "outline-2 -outline-offset-2 outline-accent outline-dashed")}
              style={{ width: layout.width, height }}
              data-testid="timeline"
              data-px-per-day={layout.pxPerDay}
              data-start-day={layout.startDay}
              data-pixel-ratio={pixelRatio}
              data-today={roadmap.today}
              data-bars={plan.bars.size}
              data-dependencies={dependencies.length}
              data-conflicts={dependencies.filter((d) => d.conflict).length}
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
              <Chart label="Roadmap timeline" build={build} onInit={attach} height={height} width={layout.width} lowRes={pixelRatio === 1} />
            </div>
          </div>
        </div>
        {nothing && <p className="absolute top-16 left-[calc(232px+1rem)] z-10 text-ink-soft">Nothing is scheduled in this window.</p>}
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
