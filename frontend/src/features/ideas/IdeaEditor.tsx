import { ArrowUpRight, Eye, Pencil, Plus, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import Markdown from "react-markdown";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { useIdea, useInvalidating } from "@/lib/queries";
import type { Idea, IdeaStatus, Project } from "@/lib/types";
import { cn } from "@/lib/utils";

const input = "w-full rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";
const STATUSES: IdeaStatus[] = ["new", "exploring", "promoted", "discarded"];

/** 1–5 segmented control; clicking the selected value clears it. */
function Score({ label, value, onChange, hint }: { label: string; value: number | null; onChange: (v: number | null) => void; hint: string }) {
  return (
    <div className="flex flex-col gap-1 text-xs text-ink-soft">
      <span>
        {label} <span className="opacity-70">({hint})</span>
      </span>
      <div className="flex gap-1" role="group" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            onClick={() => onChange(value === n ? null : n)}
            className={cn(
              "h-8 w-9 rounded-chip border text-sm transition-colors",
              value === n ? "border-accent bg-accent text-accent-ink" : "border-line text-ink hover:bg-surface-2",
            )}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

export function IdeaEditor({
  open,
  idea,
  projects,
  defaultProjectId,
  onClose,
  onPromote,
}: {
  open: boolean;
  idea: Idea | null;
  projects: Project[];
  defaultProjectId?: number;
  onClose: () => void;
  onPromote: (idea: Idea) => void;
}) {
  const detail = useIdea(idea?.id ?? null).data;
  const [projectId, setProjectId] = useState(0);
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState("");
  const [outcome, setOutcome] = useState("");
  const [body, setBody] = useState("");
  const [impact, setImpact] = useState<number | null>(null);
  const [effort, setEffort] = useState<number | null>(null);
  const [tags, setTags] = useState("");
  const [links, setLinks] = useState<string[]>([]);
  const [newLink, setNewLink] = useState("");
  const [status, setStatus] = useState<IdeaStatus>("new");
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    if (!open) return;
    setProjectId(idea?.project_id ?? defaultProjectId ?? projects[0]?.id ?? 0);
    setTitle(idea?.title ?? "");
    setProblem(idea?.problem ?? "");
    setOutcome(idea?.outcome ?? "");
    setBody(idea?.body ?? "");
    setImpact(idea?.impact ?? null);
    setEffort(idea?.effort ?? null);
    setTags(idea?.tags.join(", ") ?? "");
    setLinks(idea?.links ?? []);
    setNewLink("");
    setStatus(idea?.status ?? "new");
    setPreview(false);
    // Reset when the editor opens for a different idea, not on every refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, idea?.id]);

  const projectSlug = projects.find((p) => p.id === (idea?.project_id ?? projectId))?.slug;
  const save = useInvalidating(
    async () => {
      const payload = {
        title: title.trim(),
        problem,
        outcome,
        body,
        impact,
        effort,
        links: newLink.trim() ? [...links, newLink.trim()] : links,
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
      };
      return idea ? api.updateIdea(idea.id, { ...payload, status }) : api.createIdea({ ...payload, project_id: projectId });
    },
    ["ideas", "idea"],
  );
  const remove = useInvalidating(() => api.deleteIdea(idea!.id), ["ideas", "idea"]);
  const addLink = () => {
    setLinks([...links, newLink.trim()]);
    setNewLink("");
  };
  const canSave = title.trim() && projectId;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={idea ? "Edit idea" : "New idea"}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSave) save.mutate(undefined, { onSuccess: onClose });
        }}
      >
        <h2 className="mr-8 text-xl font-bold">{idea ? "Edit idea" : "New idea"}</h2>
        <div className="grid grid-cols-[1fr_12rem] gap-3 max-sm:grid-cols-1">
          <label className="flex flex-col gap-1 text-xs text-ink-soft">
            Title
            <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} className={input} placeholder="What is the idea, in one line?" />
          </label>
          <label className="flex flex-col gap-1 text-xs text-ink-soft">
            Project
            <select value={projectId} onChange={(e) => setProjectId(Number(e.target.value))} disabled={!!idea} className={input}>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          Problem: why does this matter?
          <textarea rows={3} value={problem} onChange={(e) => setProblem(e.target.value)} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          Expected outcome: how will you know it worked?
          <textarea rows={3} value={outcome} onChange={(e) => setOutcome(e.target.value)} className={input} />
        </label>
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-xs text-ink-soft">
            Notes (markdown)
            <Button type="button" variant="ghost" size="sm" onClick={() => setPreview((p) => !p)}>
              {preview ? <Pencil size={13} /> : <Eye size={13} />}
              {preview ? "Edit" : "Preview"}
            </Button>
          </div>
          {preview ? (
            <div className="min-h-20 rounded-chip border border-line p-3 [&_a]:underline [&_li]:ml-4 [&_li]:list-disc [&_p]:my-1.5">
              {body ? <Markdown>{body}</Markdown> : <p className="text-ink-soft">Nothing here yet.</p>}
            </div>
          ) : (
            <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} className={`${input} font-mono text-[13px]`} />
          )}
        </div>

        <div className="flex flex-wrap gap-6">
          <Score label="Impact" hint="1 small, 5 big" value={impact} onChange={setImpact} />
          <Score label="Effort" hint="1 quick, 5 long" value={effort} onChange={setEffort} />
        </div>

        <div className="grid grid-cols-[1fr_12rem] gap-3 max-sm:grid-cols-1">
          <label className="flex flex-col gap-1 text-xs text-ink-soft">
            Tags (comma separated)
            <input value={tags} onChange={(e) => setTags(e.target.value)} className={input} />
          </label>
          {idea && (
            <label className="flex flex-col gap-1 text-xs text-ink-soft">
              Status
              <select value={status} onChange={(e) => setStatus(e.target.value as IdeaStatus)} className={input}>
                {STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="flex flex-col gap-1.5 text-xs text-ink-soft">
          Links
          {links.map((l, i) => (
            <div key={l + i} className="flex items-center gap-2 text-sm text-ink">
              <a href={l} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate underline">
                {l}
              </a>
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove link ${l}`} onClick={() => setLinks(links.filter((_, j) => j !== i))}>
                <X size={13} />
              </Button>
            </div>
          ))}
          <div className="flex gap-2">
            <input
              value={newLink}
              onChange={(e) => setNewLink(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && newLink.trim()) {
                  e.preventDefault();
                  addLink();
                }
              }}
              placeholder="https://…"
              className={input}
            />
            <Button type="button" variant="outline" disabled={!newLink.trim()} onClick={addLink}>
              <Plus size={13} /> Add
            </Button>
          </div>
        </div>

        {detail && detail.tasks.length > 0 && projectSlug && (
          <div className="rounded-chip bg-surface-2 p-3">
            <p className="mb-1 text-xs text-ink-soft">Tasks created from this idea</p>
            <ul className="flex flex-col gap-0.5">
              {detail.tasks.map((t) => (
                <li key={t.id}>
                  <Link to={`/p/${projectSlug}/b/${t.board_slug}`} onClick={onClose} className="underline">
                    {t.title}
                  </Link>{" "}
                  <span className="text-xs text-ink-soft">
                    {t.board_name} · {t.column_name}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {(save.error || remove.error) && <p className="text-prio-urgent">{String((save.error ?? remove.error)?.message)}</p>}
        <div className="flex items-center justify-between gap-2 pt-1">
          {idea ? (
            <Button
              type="button"
              variant="danger"
              disabled={remove.isPending}
              onClick={() => window.confirm("Delete this idea? Tasks created from it stay.") && remove.mutate(undefined, { onSuccess: onClose })}
            >
              <Trash2 size={14} /> Delete
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            {idea && idea.status !== "discarded" && (
              <Button type="button" variant="outline" onClick={() => onPromote(idea)}>
                <ArrowUpRight size={14} /> Make tasks…
              </Button>
            )}
            <Button type="submit" disabled={!canSave || save.isPending}>
              {idea ? "Save changes" : "Save idea"}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
