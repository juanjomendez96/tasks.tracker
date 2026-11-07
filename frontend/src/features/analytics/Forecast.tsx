import { useParams, useSearchParams } from "react-router-dom";
import { useSetSearchParam } from "@/lib/searchParams";
import type { DrillQuery, Kpis } from "@/lib/types";
import { useForecast } from "./useAnalytics";

type Pick = DrillQuery & { label: string };
const field = "rounded-chip border border-line bg-surface px-2.5 py-1.5 outline-none focus:border-accent";

export const forecastDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric" });
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/**
 * When the open work is likely done (TT-021), from a Monte Carlo walk over the last 42 days of
 * throughput. Never one promised date: three dates with their confidence, or words when there is
 * no date to give. The target and the "how many by" date live in the URL (`forecast=`, `by=`).
 */
export function Forecast({ kpis, onPick }: { kpis: Kpis; onPick: (pick: Pick) => void }) {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const setParam = useSetSearchParam();
  const target = params.get("forecast") || undefined;
  const by = params.get("by") || undefined;
  const filters = { board: params.get("board") ?? undefined, tag: params.get("tag") ?? undefined };
  const { data: f, error } = useForecast(slug, filters, target, by);
  const label = target?.startsWith("milestone:")
    ? `Milestone ${kpis.milestones.find((m) => `milestone:${m.milestone_id}` === target)?.name ?? ""}`
    : "Open tasks";

  return (
    <section aria-labelledby="forecast-title" className="rounded-card border border-line bg-surface p-4">
      <div className="mb-2 flex flex-wrap items-center gap-3">
        <h3 id="forecast-title" className="mr-auto text-base font-semibold">
          Forecast
        </h3>
        <label className="flex max-w-full items-center gap-1.5 text-xs text-ink-soft">
          Forecast for
          <select value={target ?? ""} onChange={(e) => setParam("forecast", e.target.value)} className={`${field} min-w-0`}>
            <option value="">Open tasks (board and tag filters)</option>
            {kpis.milestones.map((m) => (
              <option key={m.milestone_id} value={`milestone:${m.milestone_id}`}>
                Milestone {m.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <p className="text-prio-urgent">Couldn't make the forecast: {String(error.message)}</p>}
      {!f && !error && <p className="text-ink-soft">Forecasting…</p>}
      {f && (
        <div className="flex flex-col gap-3 text-sm">
          <p className="text-ink-soft">
            <button
              onClick={() => onPick({ kpi: "forecast_remaining", target: f.target, label: `${label}: open tasks` })}
              className="font-medium text-ink hover:underline focus-visible:underline"
            >
              {plural(f.remaining, "open task")}
            </button>{" "}
            left. Based on{" "}
            <button
              onClick={() => onPick({ kpi: "forecast_history", target: f.target, label: `${label}: done in the last 42 days` })}
              className="font-medium text-ink hover:underline focus-visible:underline"
            >
              {plural(f.history_done, "task")} done
            </button>{" "}
            from {forecastDate(f.history_start)} to {forecastDate(f.history_end)}.
          </p>
          {f.remaining === 0 ? (
            <p>Nothing left: there are no open tasks here.</p>
          ) : !f.enough_history ? (
            <p>
              Too little history to forecast: at least 10 tasks done in the last 42 days are needed. Dates will appear
              once there are.
            </p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-3">
              {(
                [
                  ["50 %", f.p50],
                  ["85 %", f.p85],
                  ["95 %", f.p95],
                ] as const
              ).map(([percent, when]) => (
                <li key={percent} className="rounded-chip bg-surface-2 p-3">
                  <span className="block text-xs text-ink-soft">Likely done by ({percent} of {f.runs.toLocaleString()} runs)</span>
                  <strong className="text-base">{when ? forecastDate(when) : "not within two years"}</strong>
                </li>
              ))}
            </ul>
          )}
          {f.remaining > 0 && f.enough_history && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex max-w-full items-center gap-1.5 text-xs text-ink-soft">
                How many by
                <input type="date" value={by ?? ""} onChange={(e) => setParam("by", e.target.value)} className={field} />
              </label>
              {f.by && f.by_count !== null && (
                <span>
                  at least {f.by_count} of {f.remaining} done by {forecastDate(f.by)} (85 %)
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
