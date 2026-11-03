import { useQuery } from "@tanstack/react-query";
import { Pause, Pencil, Play, Plus, Trash2, Zap } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { useInvalidating } from "@/lib/queries";
import type { KpiFilters, ReportRun, ReportSchedule, ReportScheduleInput, ReportTab } from "@/lib/types";
import { cn } from "@/lib/utils";
import { browserTimeZone } from "./useAnalytics";

const field = "rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const TABS: { id: ReportTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "dates", label: "Dates" },
];
const KEYS = ["reports"];
const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
const hh = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

/** "Mondays at 09:00 (Europe/Madrid)" or "Day 1 of each month at 09:00 (UTC)". */
export function cadence(s: Pick<ReportSchedule, "frequency" | "weekday" | "day_of_month" | "hour" | "timezone">) {
  const day = s.frequency === "weekly" ? `${WEEKDAYS[(s.weekday ?? 1) - 1]}s` : `Day ${s.day_of_month} of each month`;
  return `${day} at ${hh(s.hour)} (${s.timezone})`;
}

const filtersText = (f: { period: number; board: string | null; tag: string | null }) =>
  [`last ${f.period} days`, f.board ? `board ${f.board}` : "all boards", f.tag ? `tag ${f.tag}` : "any tag"].join(" · ");

/**
 * Analytics → Reports (TT-023): schedules of a tab's report and the runs they made. A run keeps the
 * tab's numbers and CSV files as they were; "Open report" shows it as a printable page.
 */
export function ReportsTab({ filters }: { filters: KpiFilters }) {
  const { slug = "" } = useParams();
  const schedules = useQuery({ queryKey: ["reports", slug, "schedules"], queryFn: () => api.reportSchedules(slug) });
  // Runs are made by the server's own clock: look again every minute.
  const runs = useQuery({ queryKey: ["reports", slug, "runs"], queryFn: () => api.reportRuns(slug), refetchInterval: 60_000 });
  const [editing, setEditing] = useState<ReportSchedule | "new" | null>(null);
  const [removing, setRemoving] = useState<ReportSchedule | null>(null);
  const update = useInvalidating((d: { id: number; data: Partial<ReportScheduleInput> }) => api.updateReportSchedule(slug, d.id, d.data), KEYS);
  const runNow = useInvalidating((id: number) => api.runReportNow(slug, id), KEYS);
  const remove = useInvalidating((id: number) => api.deleteReportSchedule(slug, id), KEYS);
  const error = update.error ?? runNow.error;

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="mr-auto text-base font-semibold">Schedules</h3>
          <Button size="sm" onClick={() => setEditing("new")}>
            <Plus size={14} /> New schedule
          </Button>
        </div>
        <p className="text-sm text-ink-soft">
          A schedule makes a report of one tab at its time: the numbers as they were and every list as CSV. It runs with
          the rights of the person who made it.
        </p>
        {schedules.data?.length === 0 && <p className="text-ink-soft">No schedules yet.</p>}
        <ul className="flex flex-col divide-y divide-line/60">
          {schedules.data?.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
              <div className="min-w-60 flex-1">
                <p className="font-medium">
                  {s.name} <span className="text-xs font-normal text-ink-soft">· {TABS.find((t) => t.id === s.tab)?.label} tab</span>
                </p>
                <p className="text-xs text-ink-soft">
                  {cadence(s)} · {filtersText(s.filters)} · keeps {s.retention} runs
                  {s.webhook && ` · webhook ${s.webhook}`} · by {s.owner}
                </p>
                <p className={cn("text-xs", s.active ? "text-ink-soft" : "text-prio-urgent")}>
                  {s.active ? `Next: ${when(s.next_due_at)}` : `Paused${s.paused_reason ? `: ${s.paused_reason}` : ""}`}
                </p>
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" aria-label={`Run ${s.name} now`} onClick={() => runNow.mutate(s.id)} disabled={runNow.isPending}>
                  <Zap size={13} /> Run now
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`${s.active ? "Pause" : "Resume"} ${s.name}`}
                  onClick={() => update.mutate({ id: s.id, data: { active: !s.active } })}
                >
                  {s.active ? <Pause size={13} /> : <Play size={13} />} {s.active ? "Pause" : "Resume"}
                </Button>
                <Button size="sm" variant="ghost" aria-label={`Edit ${s.name}`} onClick={() => setEditing(s)}>
                  <Pencil size={13} /> Edit
                </Button>
                <Button size="sm" variant="ghost" aria-label={`Delete ${s.name}`} onClick={() => setRemoving(s)}>
                  <Trash2 size={13} />
                </Button>
              </div>
            </li>
          ))}
        </ul>
        {error && <p className="text-prio-urgent">{error.message}</p>}
      </section>

      <Runs project={slug} runs={runs.data ?? []} />

      <ScheduleForm project={slug} editing={editing} filters={filters} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={removing !== null}
        onClose={() => {
          setRemoving(null);
          remove.reset();
        }}
        title={`Delete the schedule ${removing?.name ?? ""}?`}
        confirmLabel="Delete schedule"
        pending={remove.isPending}
        error={remove.error}
        onConfirm={() => removing && remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })}
      >
        <p>Its runs and their files are deleted with it.</p>
      </ConfirmDialog>
    </div>
  );
}

function Runs({ project, runs }: { project: string; runs: ReportRun[] }) {
  return (
    <section className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
      <h3 className="text-base font-semibold">Runs</h3>
      {runs.length === 0 ? (
        <p className="text-ink-soft">No runs yet. A schedule runs at its time, or now with Run now.</p>
      ) : (
        <div className="overflow-x-auto">
          <table aria-label="Report runs" className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs text-ink-soft uppercase">
              <tr>
                <th className="py-2 pr-3">Schedule</th>
                <th className="py-2 pr-3">Made</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Webhook</th>
                <th className="py-2 pr-3">Files</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.id} className="border-b border-line/60 align-top last:border-0">
                  <td className="py-2 pr-3 font-medium">{r.schedule_name}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{when(r.made_at)}</td>
                  <td className={cn("py-2 pr-3", r.status === "failed" && "text-prio-urgent")}>
                    {r.status}
                    {r.reason && <span className="block text-xs">{r.reason}</span>}
                  </td>
                  <td className="py-2 pr-3 text-xs text-ink-soft">{r.webhook_status ?? "–"}</td>
                  <td className="py-2 pr-3">
                    <details className="text-xs">
                      <summary className="cursor-pointer text-ink-soft">{r.files.length} CSV files</summary>
                      <ul className="mt-1 flex flex-col gap-0.5">
                        {r.files.map((name) => (
                          <li key={name}>
                            <a
                              href={`/api/projects/${encodeURIComponent(project)}/reports/runs/${r.id}/files/${encodeURIComponent(name)}`}
                              download
                              className="underline-offset-2 hover:underline"
                            >
                              {name}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </details>
                  </td>
                  <td className="py-2 whitespace-nowrap">
                    {r.status !== "failed" && (
                      <Link to={`/p/${project}/analytics/reports/${r.id}`} className="text-accent underline-offset-2 hover:underline">
                        Open report
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ScheduleForm({
  project,
  editing,
  filters,
  onClose,
}: {
  project: string;
  editing: ReportSchedule | "new" | null;
  filters: KpiFilters;
  onClose: () => void;
}) {
  const open = editing !== null;
  const current = editing === "new" ? null : editing;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={current ? "Edit report schedule" : "New report schedule"}>
      {open && <FormBody key={current?.id ?? "new"} project={project} current={current} filters={filters} onClose={onClose} />}
    </Dialog>
  );
}

function FormBody({ project, current, filters, onClose }: { project: string; current: ReportSchedule | null; filters: KpiFilters; onClose: () => void }) {
  const [name, setName] = useState(current?.name ?? "");
  const [frequency, setFrequency] = useState<"weekly" | "monthly">(current?.frequency ?? "weekly");
  const [weekday, setWeekday] = useState(current?.weekday ?? 1);
  const [day, setDay] = useState(current?.day_of_month ?? 1);
  const [hour, setHour] = useState(current?.hour ?? 9);
  const [timezone, setTimezone] = useState(current?.timezone ?? browserTimeZone());
  const [tab, setTab] = useState<ReportTab>(current?.tab ?? "overview");
  const [retention, setRetention] = useState(current?.retention ?? 12);
  const [webhook, setWebhook] = useState("");
  const [clearWebhook, setClearWebhook] = useState(false);
  const scheduleFilters = current?.filters ?? { period: filters.period, board: filters.board ?? null, tag: filters.tag ?? null };
  const save = useInvalidating(
    (data: ReportScheduleInput) => (current ? api.updateReportSchedule(project, current.id, data) : api.createReportSchedule(project, data)),
    KEYS,
  );
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const data: ReportScheduleInput = {
      name: name.trim(),
      frequency,
      weekday: frequency === "weekly" ? weekday : null,
      day_of_month: frequency === "monthly" ? day : null,
      hour,
      timezone: timezone.trim(),
      tab,
      filters: scheduleFilters,
      retention,
    };
    if (webhook.trim()) data.webhook_url = webhook.trim();
    else if (clearWebhook) data.webhook_url = null;
    save.mutate(data, { onSuccess: onClose });
  };
  const label = "flex flex-col gap-1 text-xs text-ink-soft";
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <h2 className="mr-8 text-xl font-bold">{current ? "Edit report schedule" : "New report schedule"}</h2>
      <p className="text-sm text-ink-soft">Filters: {filtersText(scheduleFilters)} (from the page when the schedule was made).</p>
      <label className={label}>
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} className={field} required maxLength={120} />
      </label>
      <div className="flex flex-wrap gap-3">
        <label className={label}>
          Frequency
          <select value={frequency} onChange={(e) => setFrequency(e.target.value as "weekly" | "monthly")} className={field}>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </label>
        {frequency === "weekly" ? (
          <label className={label}>
            Weekday
            <select value={weekday} onChange={(e) => setWeekday(Number(e.target.value))} className={field}>
              {WEEKDAYS.map((d, i) => (
                <option key={d} value={i + 1}>
                  {d}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className={label}>
            Day of the month
            <select value={day} onChange={(e) => setDay(Number(e.target.value))} className={field}>
              {Array.from({ length: 28 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className={label}>
          Hour
          <select value={hour} onChange={(e) => setHour(Number(e.target.value))} className={field}>
            {Array.from({ length: 24 }, (_, i) => (
              <option key={i} value={i}>
                {hh(i)}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Time zone
          <input value={timezone} onChange={(e) => setTimezone(e.target.value)} className={field} required />
        </label>
      </div>
      <div className="flex flex-wrap gap-3">
        <label className={label}>
          Tab
          <select value={tab} onChange={(e) => setTab(e.target.value as ReportTab)} className={field}>
            {TABS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Keep the last runs
          <input type="number" min={1} max={52} value={retention} onChange={(e) => setRetention(Number(e.target.value))} className={`${field} w-24`} />
        </label>
      </div>
      <label className={label}>
        Webhook URL (optional, https)
        <input
          value={webhook}
          onChange={(e) => setWebhook(e.target.value)}
          placeholder={current?.webhook ? `Saved: ${current.webhook} (type to replace)` : "https://hooks.example.com/…"}
          className={field}
          autoComplete="off"
        />
        <span>Receives a short summary and a link, never task titles or names.</span>
      </label>
      {current?.webhook && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={clearWebhook} onChange={(e) => setClearWebhook(e.target.checked)} /> Remove the webhook
        </label>
      )}
      {save.error && <p className="text-prio-urgent">{save.error.message}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={!name.trim() || save.isPending}>
          {save.isPending ? "Saving…" : "Save schedule"}
        </Button>
      </div>
    </form>
  );
}
