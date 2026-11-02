import { Flag, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { InlineText } from "@/features/board/Inline";
import { api } from "@/lib/api";
import { useInvalidating, useMilestones } from "@/lib/queries";
import type { Milestone } from "@/lib/types";
import { shortDate } from "./model";

const field = "rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";
const keys = ["milestones", "roadmap", "board"];

function MilestoneRow({ m }: { m: Milestone }) {
  const [deleting, setDeleting] = useState(false);
  const update = useInvalidating((data: { name?: string; target_date?: string }) => api.updateMilestone(m.id, data), keys);
  const remove = useInvalidating(() => api.deleteMilestone(m.id), keys);
  return (
    <li className="flex items-center gap-3 py-1.5">
      <Flag size={14} className="shrink-0 text-claude" />
      <div className="min-w-0 flex-1">
        <InlineText label={`Name of ${m.name}`} value={m.name} onSave={(name) => update.mutateAsync({ name })} />
      </div>
      <input
        type="date"
        aria-label={`Target date of ${m.name}`}
        value={m.target_date}
        onChange={(e) => e.target.value && update.mutate({ target_date: e.target.value })}
        className={field}
      />
      <Button variant="ghost" size="icon" aria-label={`Delete ${m.name}`} title="Delete milestone" onClick={() => setDeleting(true)}>
        <Trash2 size={14} />
      </Button>
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title={`Delete the milestone “${m.name}” (${shortDate(m.target_date)})?`}
        confirmLabel="Delete milestone"
        pending={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate(undefined, { onSuccess: () => setDeleting(false) })}
      >
        <p>Its tasks stay where they are and only lose the milestone.</p>
      </ConfirmDialog>
    </li>
  );
}

/** Create, rename, re-date and delete the project's milestones. */
export function Milestones({ projectId }: { projectId: number }) {
  const { data: milestones = [] } = useMilestones(projectId);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const create = useInvalidating((data: { name: string; target_date: string }) => api.createMilestone(projectId, data), keys);
  const submit = () =>
    name.trim() &&
    date &&
    create.mutate({ name: name.trim(), target_date: date }, { onSuccess: () => (setName(""), setDate("")) });
  return (
    <section aria-label="Milestones" className="rounded-card border border-line bg-surface p-4">
      <h3 className="mb-1 flex items-center gap-1.5 text-[13px] font-bold tracking-wide text-ink-soft uppercase">
        <Flag size={14} /> Milestones
      </h3>
      {milestones.length === 0 ? (
        <p className="py-1 text-ink-soft">No milestones yet. A milestone is a dated goal, such as a release.</p>
      ) : (
        <ul className="divide-y divide-line">
          {milestones.map((m) => (
            <MilestoneRow key={m.id} m={m} />
          ))}
        </ul>
      )}
      <form
        className="mt-2 flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-ink-soft">
          New milestone
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="v0.2.0" maxLength={120} className={field} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          Target date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} />
        </label>
        <Button type="submit" disabled={create.isPending || !name.trim() || !date}>
          <Plus size={14} /> Add milestone
        </Button>
      </form>
      {create.error && <p className="mt-2 text-prio-urgent">{String(create.error.message)}</p>}
    </section>
  );
}
