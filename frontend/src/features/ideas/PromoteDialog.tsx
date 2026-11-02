import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { useAllBoards, useBoardView, useInvalidating, useProjects } from "@/lib/queries";
import type { Idea, Task } from "@/lib/types";
import { cn } from "@/lib/utils";

const input = "w-full rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";

/** Turn an idea into one task, or split it into several, on a chosen board and column. */
export function PromoteDialog({ idea, onClose }: { idea: Idea | null; onClose: () => void }) {
  const { data: projects = [] } = useProjects();
  const { data: allBoards = [] } = useAllBoards();
  const project = projects.find((p) => p.id === idea?.project_id);
  const boards = allBoards.filter((b) => b.project_id === idea?.project_id);
  const [boardSlug, setBoardSlug] = useState("");
  const [columnId, setColumnId] = useState(0);
  const [split, setSplit] = useState(false);
  const [titles, setTitles] = useState("");
  const [created, setCreated] = useState<Task[] | null>(null);

  useEffect(() => {
    if (!idea) return;
    setBoardSlug("");
    setColumnId(0);
    setSplit(false);
    setTitles(idea.title);
    setCreated(null);
  }, [idea?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const chosenSlug = boards.some((b) => b.slug === boardSlug) ? boardSlug : (boards[0]?.slug ?? "");
  const view = useBoardView(project?.slug ?? "", chosenSlug).data;
  const columns = view?.columns ?? [];
  const chosenColumn = columns.some((c) => c.id === columnId) ? columnId : (columns[0]?.id ?? 0);
  const lines = titles.split("\n").map((t) => t.trim()).filter(Boolean);

  const promote = useInvalidating(
    () =>
      api.promoteIdea(idea!.id, {
        board_id: view?.board.id,
        column_id: chosenColumn || undefined,
        titles: split ? lines : undefined,
      }),
    ["ideas", "idea", "board"],
  );
  const ready = !!view && chosenColumn > 0 && (!split || lines.length > 0);
  let createLabel = "Create task";
  if (split) createLabel = lines.length > 0 ? `Create ${lines.length} task${lines.length === 1 ? "" : "s"}` : "Create tasks";

  return (
    <Dialog open={idea !== null} onOpenChange={(o) => !o && onClose()} title="Make tasks from idea">
      {idea && (
        <div className="flex flex-col gap-3">
          <h2 className="mr-8 text-xl font-bold">Make tasks from “{idea.title}”</h2>
          {created ? (
            <>
              <p>
                Created {created.length} task{created.length === 1 ? "" : "s"} on{" "}
                <strong>{view?.board.name}</strong>:
              </p>
              <ul className="list-disc pl-5">
                {created.map((t) => (
                  <li key={t.id}>{t.title}</li>
                ))}
              </ul>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={onClose}>
                  Done
                </Button>
                <Button asChild>
                  <Link to={`/p/${project?.slug}/b/${view?.board.slug}`} onClick={onClose}>
                    Open board
                  </Link>
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
                <label className="flex flex-col gap-1 text-xs text-ink-soft">
                  Board in {project?.name}
                  <select value={chosenSlug} onChange={(e) => setBoardSlug(e.target.value)} className={input}>
                    {boards.map((b) => (
                      <option key={b.id} value={b.slug}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs text-ink-soft">
                  Column
                  <select value={chosenColumn} onChange={(e) => setColumnId(Number(e.target.value))} className={input}>
                    {columns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex gap-1" role="group" aria-label="How many tasks">
                {[false, true].map((on) => (
                  <button
                    key={String(on)}
                    type="button"
                    aria-pressed={split === on}
                    onClick={() => setSplit(on)}
                    className={cn(
                      "rounded-chip border px-3 py-1.5",
                      split === on ? "border-accent bg-accent text-accent-ink" : "border-line text-ink-soft hover:bg-surface-2",
                    )}
                  >
                    {on ? "Split into several tasks" : "One task"}
                  </button>
                ))}
              </div>
              {split ? (
                <label className="flex flex-col gap-1 text-xs text-ink-soft">
                  One task title per line
                  <textarea rows={6} value={titles} onChange={(e) => setTitles(e.target.value)} className={input} />
                </label>
              ) : (
                <p className="text-ink-soft">
                  One task titled “{idea.title}” with the problem, outcome, notes and links in its description.
                </p>
              )}
              {promote.error && <p className="text-prio-urgent">{promote.error.message}</p>}
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={onClose}>
                  Cancel
                </Button>
                <Button disabled={!ready || promote.isPending} onClick={() => promote.mutate(undefined, { onSuccess: setCreated })}>
                  {createLabel}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </Dialog>
  );
}
