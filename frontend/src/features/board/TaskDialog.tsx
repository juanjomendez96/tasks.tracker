import { Eye, Lightbulb, Pencil, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import Markdown from "react-markdown";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { PRIORITIES } from "@/lib/filters";
import { useBoardView, useInvalidating } from "@/lib/queries";
import type { BoardView, FieldDef, FieldValue, Priority, Task } from "@/lib/types";

const input =
  "w-full rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";

function FieldInput({
  def,
  value,
  onChange,
}: {
  def: FieldDef;
  value: FieldValue | undefined;
  onChange: (v: FieldValue | undefined) => void;
}) {
  if (def.type === "checkbox")
    return (
      <label className="flex h-8 items-center gap-2">
        <input type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
        Yes
      </label>
    );
  if (def.type === "select")
    return (
      <select value={String(value ?? "")} onChange={(e) => onChange(e.target.value || undefined)} className={input}>
        <option value="">Not set</option>
        {def.options.map((o) => (
          <option key={o.value}>{o.value}</option>
        ))}
      </select>
    );
  if (def.type === "number")
    return (
      <input
        type="number"
        value={value === undefined ? "" : String(value)}
        onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
        className={input}
      />
    );
  return (
    <input
      type={def.type /* text | date | url, all valid input types */}
      value={String(value ?? "")}
      onChange={(e) => onChange(e.target.value || undefined)}
      placeholder={def.type === "url" ? "https://" : undefined}
      className={input}
    />
  );
}

export function TaskDialog({
  task,
  view,
  onClose,
}: {
  task: Task | null;
  view: BoardView;
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [tags, setTags] = useState("");
  const [due, setDue] = useState("");
  const [values, setValues] = useState<Record<string, FieldValue | undefined>>({});
  const [boardSlug, setBoardSlug] = useState(view.board.slug);
  const [columnId, setColumnId] = useState(0);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description);
    setPriority(task.priority);
    setTags(task.tags.join(", "));
    setDue(task.due_date ?? "");
    setValues(task.fields);
    setBoardSlug(view.board.slug);
    setColumnId(task.column_id);
    setPreview(task.description.length > 0);
    // Reset only when a different task opens, not on every background refetch of the board.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task?.id]);

  const target = useBoardView(view.project.slug, boardSlug).data;
  const targetColumns = boardSlug === view.board.slug ? view.columns : (target?.columns ?? []);

  const changeBoard = (slug: string) => {
    setBoardSlug(slug);
    setColumnId(0); // chosen below once that board's columns have loaded
  };
  const effectiveColumn = targetColumns.some((c) => c.id === columnId) ? columnId : (targetColumns[0]?.id ?? 0);

  const save = useInvalidating(
    async () => {
      const patch: Record<string, FieldValue | null> = {};
      for (const def of view.fields) {
        const next = values[def.key];
        const prev = task!.fields[def.key];
        if (next === undefined && prev !== undefined) patch[def.key] = null;
        else if (next !== undefined && next !== prev) patch[def.key] = next;
      }
      await api.updateTask(task!.id, {
        title: title.trim() || task!.title,
        description,
        priority,
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        due_date: due || null,
        ...(Object.keys(patch).length ? { fields: patch } : {}),
      });
      if (effectiveColumn && effectiveColumn !== task!.column_id)
        await api.moveTask(task!.id, { column_id: effectiveColumn });
    },
    ["board", "idea"],
  );
  const remove = useInvalidating(() => api.deleteTask(task!.id), ["board"]);
  const moving = effectiveColumn !== 0 && effectiveColumn !== task?.column_id;

  return (
    <Dialog open={task !== null} onOpenChange={(open) => !open && onClose()} title="Task details">
      {task && (
        <div className="flex flex-col gap-3">
          <input
            aria-label="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mr-8 bg-transparent font-[family-name:var(--font-display)] text-xl font-bold outline-none"
          />
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {task.source === "mcp" && (
              <p className="flex items-center gap-1.5 text-claude">
                <Sparkles size={13} /> Created by Claude
              </p>
            )}
            {task.idea_id && (
              <Link
                to={`/p/${view.project.slug}/ideas?idea=${task.idea_id}`}
                className="flex items-center gap-1.5 text-ink-soft underline"
              >
                <Lightbulb size={13} /> From an idea
              </Link>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
            <label className="flex flex-col gap-1 text-xs text-ink-soft">
              Board
              <select value={boardSlug} onChange={(e) => changeBoard(e.target.value)} className={input}>
                {view.boards.map((b) => (
                  <option key={b.id} value={b.slug}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-ink-soft">
              Column
              <select value={effectiveColumn} onChange={(e) => setColumnId(Number(e.target.value))} className={input}>
                {targetColumns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-ink-soft">
              Priority
              <select value={priority} onChange={(e) => setPriority(e.target.value as Priority)} className={input}>
                {PRIORITIES.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-ink-soft">
              Due date
              <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={input} />
            </label>
            <label className="col-span-2 flex flex-col gap-1 text-xs text-ink-soft max-sm:col-span-1">
              Tags (comma separated)
              <input value={tags} onChange={(e) => setTags(e.target.value)} className={input} />
            </label>
            {view.fields.map((def) => (
              <label key={def.key} className="flex flex-col gap-1 text-xs text-ink-soft">
                {def.label}
                <FieldInput def={def} value={values[def.key]} onChange={(v) => setValues({ ...values, [def.key]: v })} />
              </label>
            ))}
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-xs text-ink-soft">
              Description (markdown)
              <Button variant="ghost" size="sm" onClick={() => setPreview((p) => !p)}>
                {preview ? <Pencil size={13} /> : <Eye size={13} />}
                {preview ? "Edit" : "Preview"}
              </Button>
            </div>
            {preview ? (
              <div className="min-h-24 rounded-chip border border-line p-3 [&_a]:underline [&_code]:rounded [&_code]:bg-surface-2 [&_code]:px-1 [&_h1]:text-lg [&_h1]:font-bold [&_h2]:font-bold [&_li]:ml-4 [&_li]:list-disc [&_p]:my-1.5">
                {description ? <Markdown>{description}</Markdown> : <p className="text-ink-soft">Nothing here yet.</p>}
              </div>
            ) : (
              <textarea
                rows={8}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={`${input} resize-y font-mono text-[13px]`}
              />
            )}
          </div>

          {(save.error || remove.error) && (
            <p className="text-prio-urgent">{String((save.error ?? remove.error)?.message)}</p>
          )}
          <div className="flex items-center justify-between pt-1">
            <Button variant="danger" onClick={() => remove.mutate(undefined, { onSuccess: onClose })} disabled={remove.isPending}>
              <Trash2 size={14} /> Delete task
            </Button>
            <Button onClick={() => save.mutate(undefined, { onSuccess: onClose })} disabled={save.isPending}>
              {moving ? "Save and move" : "Save changes"}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
