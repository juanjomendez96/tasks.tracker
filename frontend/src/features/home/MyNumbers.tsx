import { X } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useDialogParam } from "@/lib/searchParams";
import type { HomeDone, HomeNumbers } from "@/lib/types";
import { cn } from "@/lib/utils";
import { IdeaNumber } from "../ideas/IdeaParts";
import { Block } from "./Block";

const day = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const weekLabel = (week: string, last: boolean) => (last ? "This week" : `Week of ${day(week)}`);
const days = (n: number | null) => (n === null ? "–" : `${n} d`);

function Tasks({ rows }: { rows: HomeDone[] }) {
  return (
    <ul className="flex flex-col">
      {rows.map(({ task: t, at }) => (
        <li key={t.id}>
          <Link
            to={`/p/${t.project_slug}/b/${t.board_slug}?task=${t.id}`}
            className="-mx-2 flex items-baseline gap-2 rounded-chip px-2 py-1 text-sm hover:bg-surface-2/70"
          >
            <span className="font-mono text-[11px] text-ink-soft">{t.key}</span>
            <span className="min-w-0 flex-1 truncate">{t.title}</span>
            <span className="shrink-0 text-[11px] text-ink-soft">done {day(at)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A figure that opens its list: the number is always that list's length (TT-065, D24). */
function Figure({ label, value, detail, on, onClick }: { label: string; value: ReactNode; detail: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-expanded={on}
      onClick={onClick}
      className={cn(
        "flex min-w-0 flex-1 flex-col rounded-chip border px-2.5 py-1.5 text-left transition-colors",
        on ? "border-ink bg-surface" : "border-line hover:border-ink-soft",
      )}
    >
      <span className="text-[11px] text-ink-soft">{label}</span>
      <span className="font-display text-base leading-tight font-bold tabular-nums">{value}</span>
      <span className="truncate text-[11px] text-ink-soft">{detail}</span>
    </button>
  );
}

/** My numbers (TT-065): tasks I finished per week, my lead time and my ideas that became tasks. Only
 * my own numbers, never compared with anyone's (TT-024). The open list is `numbers` in the URL. */
export function MyNumbers({ numbers }: { numbers: HomeNumbers | undefined }) {
  const [params] = useSearchParams();
  const list = useDialogParam("numbers");
  const open = params.get("numbers") ?? "";
  const toggle = (value: string) => (open === value ? list.close() : list.open(value));
  if (!numbers) return <Block id="home-numbers" title="My numbers">{null}</Block>;

  const max = Math.max(1, ...numbers.weeks.map((w) => w.tasks.length));
  const none = numbers.weeks.every((w) => !w.tasks.length);
  const last = numbers.weeks.length - 1;
  const week = numbers.weeks.find((w) => `week:${w.week}` === open);
  const done = numbers.ideas.reduce((n, i) => n + i.tasks_done, 0);
  const made = numbers.ideas.reduce((n, i) => n + i.task_count, 0);

  let shown: { title: string; body: ReactNode } | null = null;
  if (week) {
    const label = weekLabel(week.week, week === numbers.weeks[last]);
    shown = { title: `Finished, ${label.toLowerCase()}`, body: <Tasks rows={week.tasks} /> };
  } else if (open === "lead") {
    shown = { title: `Lead time sample, last ${numbers.period} days`, body: <Tasks rows={numbers.lead.tasks} /> };
  } else if (open === "ideas") {
    shown = {
      title: `Ideas turned into tasks, last ${numbers.period} days`,
      body: (
        <ul className="flex flex-col">
          {numbers.ideas.map((i) => (
            <li key={i.id}>
              <Link to={`/ideas?idea=${i.id}`} className="-mx-2 flex items-baseline gap-2 rounded-chip px-2 py-1 text-sm hover:bg-surface-2/70">
                <IdeaNumber id={i.id} />
                <span className="min-w-0 flex-1 truncate">{i.title}</span>
                <span className="shrink-0 text-[11px] text-ink-soft">
                  {i.tasks_done} of {i.task_count} done
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ),
    };
  }

  return (
    <Block id="home-numbers" title="My numbers">
      {/* Every week at 0: one line, not an empty chart (TT-068, D5). */}
      {none ? (
        <p className="text-sm text-ink-soft">Nothing finished in the last {numbers.weeks.length} weeks</p>
      ) : (
        <div className="flex flex-col gap-1">
          <span className="text-[11px] text-ink-soft">Tasks I finished, per week</span>
          <ul aria-label="Finished per week" className="flex h-16 items-end gap-1.5">
            {numbers.weeks.map((w, n) => {
              const count = w.tasks.length;
              const on = open === `week:${w.week}`;
              return (
                <li key={w.week} className="flex h-full flex-1 flex-col">
                  <button
                    type="button"
                    aria-expanded={on}
                    aria-label={`${weekLabel(w.week, n === last)}: ${count} finished`}
                    title={`${weekLabel(w.week, n === last)}: ${count} finished`}
                    onClick={() => toggle(`week:${w.week}`)}
                    className="group flex h-full w-full flex-col items-center justify-end gap-0.5"
                  >
                    <span className={cn("text-[11px] tabular-nums", n === last ? "font-bold text-ink" : "text-ink-soft")}>{count}</span>
                    <span
                      className={cn(
                        "w-full rounded-t-[4px] transition-colors",
                        n === last ? "bg-accent" : "bg-ink-soft/40 group-hover:bg-ink-soft/70",
                        on && "ring-2 ring-ink ring-offset-1 ring-offset-bg",
                      )}
                      style={{ height: count ? `${Math.max(8, (count / max) * 100) * 0.7}%` : "2px" }}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
          <div aria-hidden className="flex justify-between text-[10px] text-ink-soft">
            <span>{day(numbers.weeks[0].week)}</span>
            <span>This week</span>
          </div>
        </div>
      )}
      <div className="flex gap-2">
        <Figure
          label="My lead time"
          value={`${days(numbers.lead.median_days)} median`}
          detail={`p85 ${days(numbers.lead.p85_days)} · ${numbers.lead.tasks.length} ${numbers.lead.tasks.length === 1 ? "task" : "tasks"}`}
          on={open === "lead"}
          onClick={() => toggle("lead")}
        />
        <Figure
          label="Ideas turned into tasks"
          value={numbers.ideas.length}
          detail={made ? `${done} of ${made} tasks done` : `last ${numbers.period} days`}
          on={open === "ideas"}
          onClick={() => toggle("ideas")}
        />
      </div>
      {shown && (
        <div role="region" aria-label={shown.title} className="flex animate-fade-in flex-col gap-1 rounded-chip bg-surface-2/50 p-2">
          <div className="flex items-center gap-2">
            <h3 className="mr-auto text-xs font-semibold text-ink-soft">{shown.title}</h3>
            <button type="button" aria-label="Close the list" className="rounded p-0.5 text-ink-soft hover:text-ink" onClick={list.close}>
              <X size={13} />
            </button>
          </div>
          {shown.body}
          {/* An empty list says so: the number above it is zero. */}
          {((week && !week.tasks.length) ||
            (open === "lead" && !numbers.lead.tasks.length) ||
            (open === "ideas" && !numbers.ideas.length)) && <p className="text-sm text-ink-soft">Nothing here yet.</p>}
        </div>
      )}
    </Block>
  );
}
