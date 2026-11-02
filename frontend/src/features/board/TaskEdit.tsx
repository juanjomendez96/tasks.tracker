import { Eye, Pencil, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { api } from "@/lib/api";
import { PRIORITIES } from "@/lib/filters";
import { useBoardView, useInvalidating } from "@/lib/queries";
import type { BoardView, FieldDef, FieldValue, Priority, Task } from "@/lib/types";
import { MarkdownBlock } from "./MarkdownBlock";
import { SideSection, TaskBar, TaskColumns } from "./TaskLayout";
import { PullRequestsEditor, TaskLinksEditor } from "./TaskLinksEditor";

const input = "w-full rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";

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

/** A markdown textarea with a Preview toggle. */
function MarkdownField({
  label,
  hint,
  value,
  onChange,
  rows,
  empty,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
  rows: number;
  empty: string;
}) {
  const [preview, setPreview] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-xs text-ink-soft">
        <span>
          <span className="font-semibold text-ink">{label}</span> · {hint}
        </span>
        <Button type="button" variant="ghost" size="sm" onClick={() => setPreview((p) => !p)}>
          {preview ? <Pencil size={13} /> : <Eye size={13} />}
          {preview ? "Edit" : "Preview"}
        </Button>
      </div>
      {preview ? (
        <div className="min-h-24 rounded-chip border border-line p-3">
          <MarkdownBlock text={value} empty={empty} />
        </div>
      ) : (
        <textarea
          aria-label={label}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${input} resize-y font-mono text-[13px]`}
        />
      )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-sm font-bold">{title}</h3>
      {children}
    </section>
  );
}

/** The edit form. State starts from the task when it opens and is not reset by background refetches. */
export function TaskEdit({
  task,
  view,
  onDone,
  onDeleted,
}: {
  task: Task;
  view: BoardView;
  onDone: () => void;
  onDeleted: () => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const [output, setOutput] = useState(task.output);
  const [pullRequests, setPullRequests] = useState(task.pull_requests);
  const [priority, setPriority] = useState<Priority>(task.priority);
  const [tags, setTags] = useState(task.tags.join(", "));
  const [due, setDue] = useState(task.due_date ?? "");
  const [values, setValues] = useState<Record<string, FieldValue | undefined>>(task.fields);
  const [boardSlug, setBoardSlug] = useState(view.board.slug);
  const [columnId, setColumnId] = useState(task.column_id);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const target = useBoardView(view.project.slug, boardSlug).data;
  const targetColumns = boardSlug === view.board.slug ? view.columns : (target?.columns ?? []);
  const effectiveColumn = targetColumns.some((c) => c.id === columnId) ? columnId : (targetColumns[0]?.id ?? 0);
  const moving = effectiveColumn !== 0 && effectiveColumn !== task.column_id;

  const save = useInvalidating(
    async () => {
      const patch: Record<string, FieldValue | null> = {};
      for (const def of view.fields) {
        const next = values[def.key];
        const prev = task.fields[def.key];
        if (next === undefined && prev !== undefined) patch[def.key] = null;
        else if (next !== undefined && next !== prev) patch[def.key] = next;
      }
      await api.updateTask(task.id, {
        title: title.trim() || task.title,
        description,
        output,
        pull_requests: pullRequests,
        priority,
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        due_date: due || null,
        ...(Object.keys(patch).length ? { fields: patch } : {}),
      });
      if (moving) await api.moveTask(task.id, { column_id: effectiveColumn });
    },
    ["board", "idea", "links", "activity"],
  );
  const remove = useInvalidating(() => api.deleteTask(task.id), ["board", "links"]);

  return (
    <form
      className="flex flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(undefined, { onSuccess: onDone });
      }}
    >
      <TaskBar
        left={
          <>
            <Pencil size={13} />
            <span className="font-semibold text-ink">Editing task #{task.id}</span>
          </>
        }
      />
      <div className="flex flex-col gap-5 p-6">
      <TaskColumns
        main={
          <>
              <input
                aria-label="Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mr-8 min-w-0 rounded-chip border border-transparent bg-transparent px-1 py-0.5 -mx-1 font-[family-name:var(--font-display)] text-2xl font-bold outline-none hover:border-line focus:border-accent"
              />

              <MarkdownField
                label="Description"
                hint="what needs to be done"
                value={description}
                onChange={setDescription}
                rows={6}
                empty="No description yet."
              />
              <MarkdownField
                label="Output"
                hint="what the work produced: results, decisions, how to use it"
                value={output}
                onChange={setOutput}
                rows={6}
                empty="No output yet."
              />

              <Group title="Linked tasks">
                <p className="-mt-1 text-xs text-ink-soft">Links are saved as soon as you add or remove them.</p>
                <TaskLinksEditor task={task} />
              </Group>

          </>
        }
        side={
          <>
            <SideSection title="Details">
                  <div className="flex flex-col gap-3">
                    <label className="flex flex-col gap-1 text-xs text-ink-soft">
                      Board
                      <select
                        value={boardSlug}
                        onChange={(e) => {
                          setBoardSlug(e.target.value);
                          setColumnId(0); // chosen from the new board's columns once they load
                        }}
                        className={input}
                      >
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
                    <label className="flex flex-col gap-1 text-xs text-ink-soft">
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

            </SideSection>
            <SideSection title="Pull requests">
              <PullRequestsEditor value={pullRequests} onChange={setPullRequests} />
            </SideSection>
          </>
        }
      />

      {(save.error || remove.error) && <p className="text-prio-urgent">{String((save.error ?? remove.error)?.message)}</p>}
      <div className="flex items-center justify-between gap-2 pt-1">
        <Button type="button" variant="danger" onClick={() => setConfirmDelete(true)}>
          <Trash2 size={14} /> Delete task
        </Button>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {moving ? "Save and move" : "Save changes"}
          </Button>
        </div>
      </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete “${task.title}”?`}
        confirmLabel="Delete task"
        pending={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate(undefined, { onSuccess: onDeleted })}
      >
        <p>This permanently deletes the task, along with its links to other tasks. This cannot be undone.</p>
      </ConfirmDialog>
    </form>
  );
}
