import { Badge } from "@/components/ui/badge";
import { useProjectActivity } from "@/lib/queries";
import type { Project } from "@/lib/types";

const when = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

/** Everything that happened in the project, with who did it. Readable by every role. */
export function ProjectActivity({ project }: { project: Project }) {
  const { data: entries = [], isLoading } = useProjectActivity(project.id);
  return (
    <section id="activity" className="rounded-card border border-line bg-surface p-5">
      <h2 className="text-lg font-bold">Activity</h2>
      <p className="mb-3 text-ink-soft">
        Who changed what, newest first. Entries made before accounts existed show no author. Nobody can edit or delete them.
      </p>
      <ol aria-label="Project activity" className="flex flex-col divide-y divide-line/60">
        {isLoading && <li className="py-2 text-ink-soft">Loading…</li>}
        {entries.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center gap-3 py-2">
            <span className="min-w-52 flex-1">
              {e.summary} <span className="text-ink-soft">#{e.entity_id}</span>
            </span>
            <span className="text-xs text-ink-soft">{e.actor_name ?? "before accounts"}</span>
            {e.actor === "claude" && <Badge tone="claude">via Claude</Badge>}
            <time dateTime={e.created_at} className="text-xs text-ink-soft">
              {when(e.created_at)}
            </time>
          </li>
        ))}
        {!isLoading && entries.length === 0 && <li className="py-2 text-ink-soft">Nothing yet.</li>}
      </ol>
    </section>
  );
}
