import { AlertTriangle, Ban, CalendarClock, CalendarDays, Loader } from "lucide-react";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { useSetSearchParam } from "@/lib/searchParams";
import type { HighlightKind, HomeData } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The strip's tiles (TT-066): which highlight, its label, its icon, and whether it warns. */
export const ATTENTION: [HighlightKind, string, ReactNode, boolean][] = [
  ["overdue", "Overdue", <AlertTriangle size={14} />, true],
  ["due_today", "Due today", <CalendarClock size={14} />, false],
  ["due_week", "Due this week", <CalendarDays size={14} />, false],
  ["in_progress", "In progress", <Loader size={14} />, false],
  ["blocked", "Blocked", <Ban size={14} />, true],
];

/** The tile picked in the URL (`attention`), if it names one. */
export const attentionOf = (params: URLSearchParams): HighlightKind | null => {
  const wanted = params.get("attention");
  return ATTENTION.some(([kind]) => kind === wanted) ? (wanted as HighlightKind) : null;
};

/** "Needs attention" (TT-066): one row of small tiles over Home; a tile narrows My tasks to its tasks,
 * kept in the URL (TT-057). Zero tiles are muted; overdue and blocked warn when they are not zero. */
export function Attention({ highlights }: { highlights: HomeData["highlights"] | undefined }) {
  const [params] = useSearchParams();
  const setParam = useSetSearchParam();
  const picked = attentionOf(params);
  return (
    <section aria-label="Needs attention" className="min-w-0">
      <ul className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
        {ATTENTION.map(([kind, label, icon, warns]) => {
          const count = highlights?.[kind].length ?? 0;
          const on = picked === kind;
          const warning = warns && count > 0;
          return (
            <li key={kind} className="min-w-[8.5rem] flex-1">
              <button
                type="button"
                aria-pressed={on}
                aria-label={`${label}: ${count}`}
                disabled={!highlights}
                onClick={() => setParam("attention", on ? "" : kind)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-card border px-3 py-2 text-left transition-colors",
                  warning ? "border-prio-urgent/40 bg-prio-urgent/10" : "border-line bg-surface",
                  count === 0 && "opacity-60",
                  on ? "ring-2 ring-ink ring-offset-1 ring-offset-bg" : "hover:border-ink-soft",
                )}
              >
                <span className={cn("shrink-0", warning ? "text-prio-urgent" : "text-ink-soft")} aria-hidden>
                  {icon}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="font-display text-xl leading-none font-bold tabular-nums">{count}</span>
                  <span className="truncate text-xs text-ink-soft">{label}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
