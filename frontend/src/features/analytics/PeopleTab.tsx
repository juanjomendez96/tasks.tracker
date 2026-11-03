import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { useSetSearchParam } from "@/lib/searchParams";
import type { DrillQuery, KpiFilters, PersonRow } from "@/lib/types";
import { usePeople } from "./useAnalytics";

type Pick = DrillQuery & { label: string };
const field = "rounded-chip border border-line bg-surface px-2.5 py-1.5 outline-none focus:border-accent";
const days = (d: number | null) => (d === null ? "—" : `${d} d`);

/**
 * The People tab (TT-024): per-person numbers, in username order with Claude last. On purpose there is no
 * sorting, no colour scale and no chart by any number (no rankings, TT-016 D8). Project admins see
 * everyone; every other member sees only their own row. Each number opens the tasks behind it.
 */
export default function PeopleTab({
  project,
  filters,
  onPick,
  drill,
}: {
  project: string;
  filters: KpiFilters;
  onPick: (pick: Pick) => void;
  drill: ReactNode;
}) {
  const [params] = useSearchParams();
  const setParam = useSetSearchParam();
  const review = Number(params.get("review")) || undefined;
  const { data, error } = usePeople(project, filters, review, true);
  if (error) return <p className="text-prio-urgent">Couldn't load the numbers: {String(error.message)}</p>;
  if (!data) return <p className="text-ink-soft">Loading…</p>;
  const last = `last ${filters.period} days`;

  const open = (r: PersonRow, kpi: string, label: string, count: number) =>
    count === 0 ? (
      <span className="text-ink-soft">0</span>
    ) : (
      <button
        type="button"
        aria-label={`${label} by ${r.username}: ${count}`}
        onClick={() => onPick({ kpi, person: r.person, review, label: `${label} by ${r.username}, ${last}` })}
        className="rounded-chip px-1.5 font-semibold hover:bg-surface-2 hover:underline focus-visible:underline"
      >
        {count}
      </button>
    );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="mr-auto text-sm text-ink-soft">
          Only project admins and each person can see these numbers. Work done through Claude counts on Claude's row.
        </p>
        <label className="flex items-center gap-1.5 text-xs text-ink-soft">
          Review column
          <select value={review ?? ""} onChange={(e) => setParam("review", e.target.value)} className={field}>
            <option value="">Columns named Review</option>
            {data.columns.map((c) => (
              <option key={c.column_id} value={c.column_id}>
                {c.name} ({c.board_name})
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="overflow-x-auto rounded-card border border-line bg-surface">
        <table aria-label="People" className="w-full text-left text-sm">
          <thead className="border-b border-line text-xs text-ink-soft uppercase">
            <tr>
              <th className="px-4 py-2.5">Person</th>
              <th className="px-3 py-2.5">Done</th>
              <th className="px-3 py-2.5">Created</th>
              <th className="px-3 py-2.5">Commented</th>
              <th className="px-3 py-2.5">Reviews (passed · sent back)</th>
              <th className="px-3 py-2.5">Lead time (median)</th>
              <th className="px-3 py-2.5">Cycle time (median)</th>
              <th className="px-3 py-2.5">Open, created by them</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.person} className="border-b border-line/60 last:border-0">
                <th scope="row" className="px-4 py-2.5 font-medium">
                  <span className="flex flex-wrap items-center gap-1.5">
                    {r.username}
                    {r.status !== "active" && <Badge>{r.status === "removed" ? "Removed" : "Disabled"}</Badge>}
                  </span>
                  {r.via_claude > 0 && (
                    <span className="block text-xs font-normal text-ink-soft">+{r.via_claude} via Claude</span>
                  )}
                </th>
                <td className="px-3 py-2.5">{open(r, "person_done", "Done", r.done)}</td>
                <td className="px-3 py-2.5">{open(r, "person_created", "Created", r.created)}</td>
                <td className="px-3 py-2.5">{open(r, "person_commented", "Commented", r.commented)}</td>
                <td className="px-3 py-2.5">
                  {r.reviews_passed === null || r.reviews_sent_back === null ? (
                    "—"
                  ) : (
                    <span className="flex items-center gap-1.5">
                      {open(r, "person_reviews", "Reviews", r.reviews_passed + r.reviews_sent_back)}
                      <span className="text-xs text-ink-soft">
                        {r.reviews_passed} · {r.reviews_sent_back}
                      </span>
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5">{days(r.lead_median_days)}</td>
                <td className="px-3 py-2.5">{days(r.cycle_median_days)}</td>
                <td className="px-3 py-2.5">{open(r, "person_open_created", "Open, created", r.open_created)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!data.has_review_column && (
        <p className="text-xs text-ink-soft">No column is named Review: pick one to count reviews.</p>
      )}
      {drill}
    </div>
  );
}
