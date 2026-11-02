import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { useInvalidating } from "@/lib/queries";
import type { Idea, Project } from "@/lib/types";

const input = "w-full rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";

/** Just enough to start an idea (a title, and its project); everything else is filled in place afterwards. */
export function NewIdeaDialog({
  open,
  projects,
  defaultProjectId,
  onClose,
  onCreated,
}: {
  open: boolean;
  projects: Project[];
  defaultProjectId?: number;
  onClose: () => void;
  onCreated: (idea: Idea) => void;
}) {
  const [title, setTitle] = useState("");
  const [picked, setPicked] = useState<number | undefined>();
  const projectId = picked ?? defaultProjectId ?? projects[0]?.id ?? 0;
  const create = useInvalidating(
    () => api.createIdea({ project_id: projectId, title: title.trim() }),
    ["ideas", "idea"],
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="New idea">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim() || !projectId) return;
          create.mutate(undefined, {
            onSuccess: (idea) => {
              setTitle("");
              onCreated(idea);
            },
          });
        }}
      >
        <h2 className="mr-8 text-xl font-bold">New idea</h2>
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          Title
          <input
            autoFocus
            aria-label="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What is the idea, in one line?"
            className={input}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          Project
          <select value={projectId} onChange={(e) => setPicked(Number(e.target.value))} className={input}>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-ink-soft">You add the problem, outcome, scores and links next, right in the idea.</p>
        {create.error && <p className="text-prio-urgent">{create.error.message}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!title.trim() || !projectId || create.isPending}>
            Create idea
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
