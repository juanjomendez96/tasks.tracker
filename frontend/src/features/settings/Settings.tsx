import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { UseMutationResult } from "@tanstack/react-query";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { api } from "@/lib/api";
import { PRIORITIES } from "@/lib/filters";
import { useAllBoards, useBoardView, useFields, useInvalidating, useProjects } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { RuleHistory, RulesEditor, RulesSaveBar, useRulesDraft, type RulesDraft } from "@/features/board/ColumnRules";
import { Members } from "./Members";
import { ProjectActivity } from "./ProjectActivity";
import type { BoardView, Board, Column, FieldApplies, FieldDef, FieldOption, FieldType, Priority, Project } from "@/lib/types";

const input = "rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";

function Section({ id, title, hint, children }: { id: string; title: string; hint?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-4 rounded-card border border-line bg-surface p-5">
      <h2 className="text-lg font-bold">{title}</h2>
      {hint && <p className="mb-3 text-ink-soft">{hint}</p>}
      <div className="mt-3 flex flex-col gap-3">{children}</div>
    </section>
  );
}

function ErrorLine({ error }: { error: Error | null }) {
  return error ? <p className="text-prio-urgent">{error.message}</p> : null;
}

/** Text input that saves its trimmed value when it loses focus, if it changed. */
function RenameInput({
  label,
  value,
  onRename,
  className,
}: {
  label: string;
  value: string;
  onRename: (next: string) => void;
  className: string;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <input
      aria-label={label}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft.trim() && draft !== value && onRename(draft.trim())}
      className={`${input} ${className} flex-1`}
    />
  );
}

/** "New …" form with one name input; it clears once `add` succeeds. */
function AddByName({
  placeholder,
  action,
  add,
}: {
  placeholder: string;
  action: string;
  add: UseMutationResult<unknown, Error, string>;
}) {
  const [name, setName] = useState("");
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) add.mutate(name.trim(), { onSuccess: () => setName("") });
      }}
    >
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder={placeholder} className={`${input} flex-1`} />
      <Button type="submit" disabled={!name.trim()}>
        <Plus size={14} /> {action}
      </Button>
    </form>
  );
}

/** What to do with a deleted board's or column's tasks: move them, or (boards only) delete them too. */
type DeleteChoice = { moveTo?: number; dropTasks?: boolean };

/** Delete button that first asks where the contents should go. */
function ConfirmDelete({
  what,
  targets,
  remove,
  allowDropTasks = false,
}: {
  what: string;
  targets: { id: number; name: string }[];
  remove: UseMutationResult<void, Error, DeleteChoice>;
  allowDropTasks?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const [choice, setChoice] = useState(String(targets[0]?.id ?? "drop"));
  if (!asking)
    return (
      <Button variant="danger" size="icon" aria-label={`Delete ${what}`} onClick={() => setAsking(true)}>
        <Trash2 size={14} />
      </Button>
    );
  const dropping = choice === "drop";
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-chip bg-surface-2 p-2">
      <span>Delete {what}. Its tasks:</span>
      <select value={choice} onChange={(e) => setChoice(e.target.value)} className={input}>
        {targets.map((t) => (
          <option key={t.id} value={t.id}>
            Move to {t.name}
          </option>
        ))}
        {allowDropTasks && <option value="drop">Delete them too (cannot be undone)</option>}
      </select>
      <Button
        variant={dropping ? "destructive" : "danger"}
        size="sm"
        disabled={remove.isPending}
        onClick={() => remove.mutate(dropping ? { dropTasks: true } : { moveTo: Number(choice) })}
      >
        {dropping ? "Delete board and tasks" : "Delete"}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setAsking(false)}>
        Cancel
      </Button>
      <ErrorLine error={remove.error} />
    </div>
  );
}

// --- General -------------------------------------------------------------------------------
function General({ project }: { project: Project }) {
  const [name, setName] = useState(project.name);
  const [key, setKey] = useState(project.key);
  const [description, setDescription] = useState(project.description);
  const [color, setColor] = useState(project.color);
  useEffect(() => {
    setName(project.name);
    setKey(project.key);
    setDescription(project.description);
    setColor(project.color);
  }, [project]);
  const save = useInvalidating(
    () => api.updateProject(project.id, { name: name.trim() || project.name, key: key.trim() || project.key, description, color }),
    ["projects", "board"],
  );
  return (
    <Section id="general" title="General" hint="The accent colour tints buttons and highlights inside this project.">
      <label className="flex flex-col gap-1 text-xs text-ink-soft">
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} className={input} />
      </label>
      <label className="flex flex-col gap-1 text-xs text-ink-soft">
        Task key
        <input
          value={key}
          maxLength={10}
          onChange={(e) => setKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          className={`${input} w-40 font-mono uppercase`}
        />
        <span>
          Tasks are numbered per project, across all its boards: {key || "KEY"}-001, {key || "KEY"}-002… Changing the
          key renames them everywhere.
        </span>
      </label>
      <label className="flex flex-col gap-1 text-xs text-ink-soft">
        Description
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={input} />
      </label>
      <div className="flex flex-col gap-1 text-xs text-ink-soft">
        Accent colour
        <ColorPicker label="Accent colour" value={color} onChange={setColor} />
      </div>
      <div>
        <Button onClick={() => save.mutate(undefined)} disabled={save.isPending}>
          Save changes
        </Button>
      </div>
      <ErrorLine error={save.error} />
      <PeopleSwitch project={project} />
    </Section>
  );
}

/** The Analytics People tab, on by default (TT-024). Saved at once, like the other switches. */
function PeopleSwitch({ project }: { project: Project }) {
  const saved = project.settings.people_metrics !== false;
  const [on, setOn] = useState(saved); // shown at once, then follows the server
  useEffect(() => setOn(saved), [saved]);
  const toggle = useInvalidating(
    (on: boolean) => api.updateProject(project.id, { settings: { people_metrics: on } }),
    ["projects", "people"],
  );
  return (
    <div className="flex flex-col gap-1 border-t border-line pt-3 text-xs text-ink-soft">
      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={on}
          disabled={toggle.isPending}
          onChange={(e) => {
            setOn(e.target.checked);
            toggle.mutate(e.target.checked, { onError: () => setOn(saved) });
          }}
        />
        Show per-person numbers (Analytics → People)
      </label>
      <span>
        Tasks done, created and commented per person. Only project admins and each person (their own row) can see
        them; turned off, nobody can.
      </span>
      <ErrorLine error={toggle.error} />
    </div>
  );
}

// --- Boards --------------------------------------------------------------------------------
function BoardRow({ board, boards, index }: { board: Board; boards: Board[]; index: number }) {
  const update = useInvalidating((data: { name?: string; color?: string }) => api.updateBoard(board.id, data), ["boards", "board"]);
  const reorder = useInvalidating((ids: number[]) => api.reorderBoards(board.project_id, ids), ["boards", "board"]);
  const remove = useInvalidating(
    (c: DeleteChoice) => api.deleteBoard(board.id, { moveTo: c.moveTo, deleteTasks: c.dropTasks }),
    ["boards", "board", "idea"],
  );
  const swap = (by: number) => {
    const ids = boards.map((b) => b.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    reorder.mutate(ids);
  };
  const others = boards.filter((b) => b.id !== board.id);
  return (
    <div className="flex flex-col gap-2 rounded-chip border border-line p-2">
      <div className="flex flex-wrap items-center gap-2">
        <RenameInput label="Board name" value={board.name} onRename={(name) => update.mutate({ name })} className="min-w-40" />
        <Button variant="ghost" size="icon" aria-label="Move board up" disabled={index === 0} onClick={() => swap(-1)}>
          <ArrowUp size={14} />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Move board down" disabled={index === boards.length - 1} onClick={() => swap(1)}>
          <ArrowDown size={14} />
        </Button>
        {others.length > 0 ? (
          <ConfirmDelete what={`“${board.name}”`} targets={others} remove={remove} allowDropTasks />
        ) : (
          <Button
            variant="danger"
            size="icon"
            disabled
            aria-label={`Delete ${board.name}`}
            title="A project needs at least one board. To remove this one, delete the project below."
          >
            <Trash2 size={14} />
          </Button>
        )}
      </div>
      <ColorPicker label={`Colour of ${board.name}`} value={board.color} onChange={(color) => update.mutate({ color })} />
      <ErrorLine error={update.error ?? reorder.error} />
    </div>
  );
}

/** One tab per board; shared by the Boards and Columns sections so both follow the same board. */
function BoardTabs({
  boards,
  selected,
  onPick,
}: {
  boards: Board[];
  selected: string;
  onPick: (slug: string) => void;
}) {
  return (
    <div role="tablist" aria-label="Boards" className="-mb-px flex gap-1 overflow-x-auto border-b border-line">
      {boards.map((b) => (
        <button
          key={b.id}
          role="tab"
          aria-selected={b.slug === selected}
          onClick={() => onPick(b.slug)}
          className={cn(
            "flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-1.5 whitespace-nowrap",
            b.slug === selected ? "border-accent font-medium text-ink" : "border-transparent text-ink-soft hover:text-ink",
          )}
        >
          {b.color && <span className="h-2 w-2 rounded-full" style={{ background: b.color }} />}
          {b.name}
        </button>
      ))}
    </div>
  );
}

function Boards({
  project,
  boards,
  selected,
  onPick,
}: {
  project: Project;
  boards: Board[];
  selected: string;
  onPick: (slug: string) => void;
}) {
  const create = useInvalidating(
    async (name: string) => {
      const board = await api.createBoard(project.id, { name });
      onPick(board.slug); // jump straight to the new board's tab
      return board;
    },
    ["boards"],
  );
  const index = Math.max(0, boards.findIndex((b) => b.slug === selected));
  const current = boards[index];
  return (
    <Section
      id="boards"
      title="Boards"
      hint="A project can have several boards, e.g. a sprint and a bug list. Tasks can move between them. Deleting a board moves its tasks to another board, or deletes them with it if you choose."
    >
      <BoardTabs boards={boards} selected={current?.slug ?? selected} onPick={onPick} />
      {current && <BoardRow key={current.id} board={current} boards={boards} index={index} />}
      <AddByName placeholder="New board name" action="Add board" add={create} />
      <ErrorLine error={create.error} />
    </Section>
  );
}

// --- Columns -------------------------------------------------------------------------------
function ColumnRow({ column, siblings }: { column: Column; siblings: Column[] }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: column.id });
  const [wip, setWip] = useState(column.wip_limit?.toString() ?? "");
  useEffect(() => setWip(column.wip_limit?.toString() ?? ""), [column.wip_limit]);
  const update = useInvalidating(
    (data: { name?: string; color?: string; wip_limit?: number | null; is_done?: boolean }) => api.updateColumn(column.id, data),
    ["board"],
  );
  const remove = useInvalidating((c: DeleteChoice) => api.deleteColumn(column.id, c.moveTo), ["board"]);
  const others = siblings.filter((c) => c.id !== column.id);
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className="flex flex-col gap-2 rounded-chip border border-line bg-surface p-2">
      <div className="flex flex-wrap items-center gap-2">
        <button aria-label={`Drag to reorder ${column.name}`} className="cursor-grab touch-none text-ink-soft" {...attributes} {...listeners}>
          <GripVertical size={16} />
        </button>
        <RenameInput label="Column name" value={column.name} onRename={(name) => update.mutate({ name })} className="min-w-32" />
        <label className="flex items-center gap-1 text-xs text-ink-soft">
          Limit
          <input
            type="number"
            min={1}
            value={wip}
            onChange={(e) => setWip(e.target.value)}
            onBlur={() => {
              const next = wip === "" ? null : Number(wip);
              if (next !== column.wip_limit) update.mutate({ wip_limit: next });
            }}
            className={`${input} w-16`}
          />
        </label>
        <label className="flex items-center gap-1 text-xs text-ink-soft">
          <input type="checkbox" checked={column.is_done} onChange={(e) => update.mutate({ is_done: e.target.checked })} />
          Counts as done
        </label>
        {others.length > 0 && (
          <ConfirmDelete what={`“${column.name}”`} targets={others} remove={remove} />
        )}
      </div>
      <ColorPicker label={`Colour of ${column.name}`} value={column.color} onChange={(color) => update.mutate({ color })} />
      <ErrorLine error={update.error} />
    </div>
  );
}

function Columns({ view, boards, onPick }: { view: BoardView; boards: Board[]; onPick: (slug: string) => void }) {
  const [cols, setCols] = useState(view.columns);
  useEffect(() => setCols(view.columns), [view.columns]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const reorder = useInvalidating((ids: number[]) => api.reorderColumns(view.board.id, ids), ["board"]);
  const add = useInvalidating((name: string) => api.addColumn(view.board.id, { name }), ["board"]);
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const next = arrayMove(cols, cols.findIndex((c) => c.id === active.id), cols.findIndex((c) => c.id === over.id));
    setCols(next);
    reorder.mutate(next.map((c) => c.id));
  };
  return (
    <Section id="columns" title={`Columns of ${view.board.name}`}
      hint="Columns belong to a board. Deleting one moves its tasks to another column first.">
      <BoardTabs boards={boards} selected={view.board.slug} onPick={onPick} />
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={cols.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-2">
            {cols.map((c) => (
              <ColumnRow key={c.id} column={c} siblings={cols} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      <AddByName placeholder="New column name" action="Add column" add={add} />
      <ErrorLine error={reorder.error ?? add.error} />
    </Section>
  );
}

// --- Column rules (TT-056) -----------------------------------------------------------------
function Rules({
  view,
  boards,
  onPick,
  draft,
}: {
  view: BoardView;
  boards: Board[];
  onPick: (slug: string) => void;
  draft: RulesDraft;
}) {
  return (
    <Section
      id="rules"
      title={`Column rules of ${view.board.name}`}
      hint="Conditions a task must meet to enter a column of this board. A rule is on while it has a column. Nobody can override a rule, not even an admin or Claude: turn it off here to get past it. Tasks already in a column stay. Changes apply when you save them."
    >
      <BoardTabs boards={boards} selected={view.board.slug} onPick={onPick} />
      <RulesEditor draft={draft} lanes={view.columns} fields={view.fields} />
      <RulesSaveBar draft={draft} lanes={view.columns} fields={view.fields} />
      <RuleHistory boardId={view.board.id} />
    </Section>
  );
}

// --- Custom fields -------------------------------------------------------------------------
const FIELD_TYPES: { id: FieldType; label: string }[] = [
  { id: "text", label: "Text" },
  { id: "number", label: "Number" },
  { id: "select", label: "Choice (one of a list)" },
  { id: "date", label: "Date" },
  { id: "checkbox", label: "Checkbox" },
  { id: "url", label: "Link" },
];

const APPLIES: { id: FieldApplies; label: string }[] = [
  { id: "tasks", label: "Tasks" },
  { id: "ideas", label: "Ideas" },
  { id: "both", label: "Tasks and ideas" },
];
const covers = (applies: FieldApplies, kind: "tasks" | "ideas") => applies === kind || applies === "both";

function FieldRow({ field }: { field: FieldDef }) {
  const [options, setOptions] = useState<FieldOption[]>(field.options);
  useEffect(() => setOptions(field.options), [field]);
  const update = useInvalidating(
    (data: { label?: string; options?: FieldOption[]; show_on_card?: boolean; applies_to?: FieldApplies }) =>
      api.updateField(field.id, data),
    ["board", "fields", "ideas", "idea"],
  );
  const remove = useInvalidating(() => api.deleteField(field.id), ["board", "fields", "ideas", "idea"]);
  const changeApplies = (next: FieldApplies) => {
    const dropped = (["tasks", "ideas"] as const).filter((k) => covers(field.applies_to, k) && !covers(next, k));
    if (
      dropped.length === 0 ||
      window.confirm(`“${field.label}” will no longer apply to ${dropped.join(" and ")}. Its value is removed from every one of them.`)
    )
      update.mutate({ applies_to: next });
  };
  const patchOption = (index: number, patch: Partial<FieldOption>) =>
    setOptions(options.map((o, j) => (j === index ? { ...o, ...patch } : o)));
  const dirty = JSON.stringify(options) !== JSON.stringify(field.options);
  const valid = options.length > 0 && options.every((o) => o.value.trim());
  return (
    <div className="flex flex-col gap-2 rounded-chip border border-line p-2">
      <div className="flex flex-wrap items-center gap-2">
        <RenameInput label="Field label" value={field.label} onRename={(label) => update.mutate({ label })} className="min-w-32" />
        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-ink-soft">
          {FIELD_TYPES.find((t) => t.id === field.type)?.label}
        </span>
        <select
          aria-label={`Applies to ${field.label}`}
          value={field.applies_to}
          onChange={(e) => changeApplies(e.target.value as FieldApplies)}
          className={`${input} w-auto`}
        >
          {APPLIES.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>
        {covers(field.applies_to, "tasks") && (
          <label className="flex items-center gap-1 text-xs text-ink-soft">
            <input type="checkbox" checked={field.show_on_card} onChange={(e) => update.mutate({ show_on_card: e.target.checked })} />
            Show on cards
          </label>
        )}
        <Button
          variant="danger"
          size="icon"
          aria-label={`Delete field ${field.label}`}
          onClick={() =>
            window.confirm(`Delete “${field.label}”? Its value is removed from every task and idea.`) && remove.mutate(undefined)
          }
        >
          <Trash2 size={14} />
        </Button>
      </div>
      {field.type === "select" && (
        <div className="flex flex-col gap-1.5 pl-1">
          {options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="color"
                aria-label={`Colour of ${o.value || "option"}`}
                value={o.color ?? "#888888"}
                onChange={(e) => patchOption(i, { color: e.target.value })}
                className="h-7 w-8 cursor-pointer rounded border border-line bg-transparent p-0"
              />
              <input
                aria-label="Option"
                value={o.value}
                onChange={(e) => patchOption(i, { value: e.target.value })}
                className={`${input} flex-1`}
              />
              <Button variant="ghost" size="icon" aria-label="Remove option" disabled={options.length === 1} onClick={() => setOptions(options.filter((_, j) => j !== i))}>
                <Trash2 size={13} />
              </Button>
            </div>
          ))}
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setOptions([...options, { value: "", color: null }])}>
              <Plus size={13} /> Add option
            </Button>
            {dirty && (
              <Button size="sm" disabled={!valid || update.isPending} onClick={() => update.mutate({ options })}>
                Save options
              </Button>
            )}
          </div>
        </div>
      )}
      <ErrorLine error={update.error ?? remove.error} />
    </div>
  );
}

function Fields({ project }: { project: Project }) {
  const fields = useFields(project.id).data ?? [];
  const [label, setLabel] = useState("");
  const [type, setType] = useState<FieldType>("text");
  const [choices, setChoices] = useState("");
  const [onCard, setOnCard] = useState(false);
  const [applies, setApplies] = useState<FieldApplies>("tasks");
  const create = useInvalidating(
    () =>
      api.createField(project.id, {
        label: label.trim(),
        type,
        show_on_card: onCard && covers(applies, "tasks"),
        applies_to: applies,
        options: type === "select" ? choices.split(",").map((v) => v.trim()).filter(Boolean).map((value) => ({ value, color: null })) : [],
      }),
    ["board", "fields", "idea", "ideas"],
  );
  const ready = label.trim() && (type !== "select" || choices.split(",").some((v) => v.trim()));
  return (
    <Section
      id="fields"
      title="Custom fields"
      hint="Extra information on the tasks of this project (all its boards), on its ideas, or on both. Claude can read and set them too."
    >
      {fields.length === 0 && <p className="text-ink-soft">No custom fields yet. Add one below, e.g. “Skill practised” or “Estimate”.</p>}
      {fields.map((f) => (
        <FieldRow key={f.id} field={f} />
      ))}
      <form
        className="flex flex-wrap items-end gap-2 rounded-chip bg-surface-2 p-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready)
            create.mutate(undefined, {
              onSuccess: () => {
                setLabel("");
                setChoices("");
                setOnCard(false);
              },
            });
        }}
      >
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          Label
          <input value={label} onChange={(e) => setLabel(e.target.value)} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          Type
          <select value={type} onChange={(e) => setType(e.target.value as FieldType)} className={input}>
            {FIELD_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        {type === "select" && (
          <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-ink-soft">
            Choices (comma separated)
            <input value={choices} onChange={(e) => setChoices(e.target.value)} placeholder="fastapi, react, docker" className={input} />
          </label>
        )}
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          Applies to
          <select value={applies} onChange={(e) => setApplies(e.target.value as FieldApplies)} className={input}>
            {APPLIES.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
        </label>
        {covers(applies, "tasks") && (
          <label className="flex items-center gap-1 pb-2 text-xs text-ink-soft">
            <input type="checkbox" checked={onCard} onChange={(e) => setOnCard(e.target.checked)} />
            Show on cards
          </label>
        )}
        <Button type="submit" disabled={!ready || create.isPending}>
          <Plus size={14} /> Add field
        </Button>
      </form>
      <ErrorLine error={create.error} />
    </Section>
  );
}

// --- Tags & priorities ---------------------------------------------------------------------
function Tags({ project, view }: { project: Project; view: BoardView }) {
  const set = useInvalidating((d: { name: string; color: string }) => api.setTagColor(project.id, d.name, d.color), ["board"]);
  const clear = useInvalidating((name: string) => api.clearTagColor(project.id, name), ["board"]);
  return (
    <Section id="tags" title="Tag colours" hint="Tags come from your tasks. Give the ones you care about a colour.">
      {view.tags.length === 0 && <p className="text-ink-soft">No tags yet. Add tags to a task and they will appear here.</p>}
      {view.tags.map((t) => (
        <div key={t.name} className="flex flex-wrap items-center gap-3">
          <span className="w-32 truncate font-medium">{t.name}</span>
          <span className="w-16 text-xs text-ink-soft">
            {t.count} task{t.count === 1 ? "" : "s"}
          </span>
          <ColorPicker
            label={`Colour of tag ${t.name}`}
            value={t.color}
            onChange={(color) => set.mutate({ name: t.name, color })}
            onClear={() => clear.mutate(t.name)}
          />
        </div>
      ))}
      <ErrorLine error={set.error ?? clear.error} />
    </Section>
  );
}

function Priorities({ project }: { project: Project }) {
  const save = useInvalidating(
    (colors: Partial<Record<Priority, string>>) => api.updateProject(project.id, { settings: { priority_colors: colors } }),
    ["projects", "board"],
  );
  const current = project.settings.priority_colors;
  return (
    <Section id="priorities" title="Priority colours" hint="Override the dot colours for this project. Unset priorities use the theme colour.">
      {PRIORITIES.map((p) => (
        <div key={p} className="flex flex-wrap items-center gap-3">
          <span className="flex w-24 items-center gap-2 font-medium">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: current[p] ?? `var(--prio-${p})` }} />
            {p}
          </span>
          <ColorPicker
            label={`Colour for ${p} priority`}
            value={current[p] ?? null}
            onChange={(color) => save.mutate({ ...current, [p]: color })}
            onClear={() => {
              const { [p]: _removed, ...rest } = current;
              save.mutate(rest);
            }}
          />
        </div>
      ))}
      <ErrorLine error={save.error} />
    </Section>
  );
}

// --- Danger zone ---------------------------------------------------------------------------
function DangerZone({ project }: { project: Project }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const remove = useInvalidating(
    () => api.deleteProject(project.id),
    ["projects", "boards", "board", "ideas", "idea", "sessions"],
  );
  return (
    <section id="danger" className="scroll-mt-4 rounded-card border border-prio-urgent/50 bg-surface p-5">
      <h2 className="text-lg font-bold text-prio-urgent">Delete project</h2>
      <p className="mt-1 text-ink-soft">
        Permanently deletes “{project.name}” with all its boards, columns, tasks, ideas, custom fields and tag
        colours. Claude session logs are kept but lose their link to this project. This cannot be undone.
      </p>
      <div className="mt-3">
        <Button variant="destructive" onClick={() => setOpen(true)}>
          <Trash2 size={14} /> Delete project…
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Delete “${project.name}”?`}
        confirmLabel="Delete project"
        requireText={project.name}
        pending={remove.isPending}
        error={remove.error}
        onConfirm={() =>
          remove.mutate(undefined, {
            onSuccess: () => {
              setOpen(false);
              navigate("/");
            },
          })
        }
      >
        <p>This permanently deletes:</p>
        <ul className="list-disc pl-5">
          <li>every board and column of the project</li>
          <li>all of its tasks and ideas</li>
          <li>its custom fields, tag colours and saved views</li>
        </ul>
        <p>Claude session logs are kept. This cannot be undone.</p>
      </ConfirmDialog>
    </section>
  );
}

// --- Page ----------------------------------------------------------------------------------
const SECTIONS = [
  { id: "general", label: "General" },
  { id: "boards", label: "Boards" },
  { id: "columns", label: "Columns" },
  { id: "rules", label: "Rules" },
  { id: "fields", label: "Custom fields" },
  { id: "tags", label: "Tags" },
  { id: "priorities", label: "Priorities" },
  { id: "members", label: "Members" },
  { id: "activity", label: "Activity" },
  { id: "danger", label: "Delete project" },
] as const;
// Everyone in the project may see who is in it; the rest is for project admins.
const FOR_EVERYONE = ["members", "activity"];
const NOT_PERSONAL = ["members", "danger"];

export function Settings() {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const { hash, search } = useLocation();
  const navigate = useNavigate();
  const { data: projects } = useProjects();
  const { data: allBoards = [] } = useAllBoards();
  const project = projects?.find((p) => p.slug === slug);
  const boards = allBoards.filter((b) => b.project_id === project?.id);
  const requested = params.get("board");
  const boardSlug = boards.some((b) => b.slug === requested) ? (requested as string) : (boards[0]?.slug ?? "");
  const { data: view } = useBoardView(slug, boardSlug);
  // The active tab lives in the URL hash, so the lane "Column settings" link (#columns) opens it directly.
  const isAdmin = project?.my_role === "admin";
  const tabs = SECTIONS.filter((s) => isAdmin || FOR_EVERYONE.includes(s.id)).filter(
    // A personal project has no members and cannot be deleted (TT-041).
    (s) => !project?.personal || !NOT_PERSONAL.includes(s.id),
  );
  const active = tabs.find((s) => `#${s.id}` === hash)?.id ?? tabs[0]?.id ?? "general";
  // Unsaved column rules (TT-067) ask before another tab, another board or a link drops them.
  const rules = useRulesDraft(isAdmin ? view?.board : undefined);
  const openTab = (id: string) => rules.guard(() => navigate({ search, hash: `#${id}` }, { replace: true }));
  // Keep the hash when switching boards, otherwise the page would jump back to the first tab.
  const pickBoard = (board: string) =>
    rules.guard(() => navigate({ search: `?board=${encodeURIComponent(board)}`, hash }, { replace: true }));

  if (!project || !view) return <p className="p-8 text-ink-soft">Loading settings…</p>;
  return (
    <div className="flex h-full w-full flex-col overflow-y-auto px-6 pb-12">
      <div className="sticky top-0 z-10 -mx-6 bg-bg px-6 pt-1">
        <h2 className="mb-2 text-xl font-bold">Settings</h2>
        <div role="tablist" aria-label="Settings sections" className="flex gap-1 overflow-x-auto border-b border-line">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={t.id === active}
              aria-controls={`panel-${t.id}`}
              onClick={() => openTab(t.id)}
              className={cn(
                "shrink-0 border-b-2 px-3.5 py-2 whitespace-nowrap",
                t.id === active ? "border-accent font-medium text-ink" : "border-transparent text-ink-soft hover:text-ink",
                t.id === "danger" && t.id !== active && "text-prio-urgent/80 hover:text-prio-urgent",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div role="tabpanel" id={`panel-${active}`} aria-labelledby={`tab-${active}`} className="mt-4 flex flex-col gap-4">
        {active === "general" && <General project={project} />}
        {active === "boards" && <Boards project={project} boards={boards} selected={boardSlug} onPick={pickBoard} />}
        {active === "columns" && <Columns view={view} boards={boards} onPick={pickBoard} />}
        {active === "rules" && <Rules view={view} boards={boards} onPick={pickBoard} draft={rules} />}
        {active === "fields" && <Fields project={project} />}
        {active === "tags" && <Tags project={project} view={view} />}
        {active === "priorities" && <Priorities project={project} />}
        {active === "members" && <Members project={project} boards={boards} />}
        {active === "activity" && <ProjectActivity project={project} />}
        {active === "danger" && <DangerZone project={project} />}
      </div>
      {rules.leave}
    </div>
  );
}
