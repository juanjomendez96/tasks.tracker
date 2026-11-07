import { useQuery } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import {
  COLUMN_RULES,
  aboutTheTask,
  canTurnOn,
  defaultValue,
  diffLines,
  fromOn,
  meaning,
  sameRules,
  skipWarning,
  type RuleInfo,
  type Words,
} from "@/lib/columnRules";
import { useInvalidating } from "@/lib/queries";
import type { Board, ColumnRules, FieldDef, MemberRole } from "@/lib/types";

const field = "rounded-chip border border-line bg-bg/40 px-2 py-1 outline-none focus:border-accent";
const ROLES: MemberRole[] = ["admin", "editor", "reviewer", "auditor"];

type Lane = { id: number; name: string };

const wordsFor = (lanes: Lane[], fields: FieldDef[]): Words => ({
  lanes,
  fieldLabels: Object.fromEntries(fields.map((f) => [f.key, f.label])),
});

/**
 * A board's column rules being edited (TT-067): a local draft, sent as one PUT on Save. `saved` is what
 * the server last said to this page; a refetch replaces it (and the draft) only while nothing is
 * unsaved, otherwise it marks the draft stale and leaves it alone. Before TT-067 every click was a PUT
 * and each refetch reset the local copy, so a late refetch turned earlier clicks back (the flip).
 * `guard(fn)` runs `fn` at once, or after "Leave without saving?" while the draft is unsaved; links,
 * reloads and closing the tab are guarded too. Render `leave` once.
 */
export function useRulesDraft(board: Board | undefined) {
  const server = board?.rules ?? {};
  const [seen, setSeen] = useState<{ id?: number; rules?: ColumnRules }>({ id: board?.id, rules: board?.rules });
  const [saved, setSaved] = useState<ColumnRules>(server);
  const [draft, setDraftState] = useState<ColumnRules>(server);
  const [stale, setStale] = useState(false);
  const [done, setDone] = useState(false); // "Rules saved", until the next edit
  const dirty = !sameRules(saved, draft);
  // Follow the server while clean (adjusting state during render, so no frame shows the old rules).
  if (seen.id !== board?.id || seen.rules !== board?.rules) {
    setSeen({ id: board?.id, rules: board?.rules });
    if (seen.id !== board?.id || !dirty) {
      setSaved(server);
      setDraftState(server);
      setStale(false);
      if (seen.id !== board?.id) setDone(false);
    } else setStale(!sameRules(server, saved));
  }
  const put = useInvalidating((rules: ColumnRules) => api.setBoardRules(board!.id, rules), ["board", "boards", "activity"]);
  const discard = () => {
    setSaved(server);
    setDraftState(server);
    setStale(false);
    setDone(false);
  };
  const setDraft = (next: ColumnRules) => {
    setDraftState(next);
    setDone(false);
  };
  const save = (onSaved?: () => void) =>
    put.mutate(draft, {
      onSuccess: (b) => {
        setSaved(b.rules);
        setDraftState(b.rules);
        setStale(false);
        setDone(true);
        onSaved?.();
      },
    });

  const navigate = useNavigate();
  const [pending, setPending] = useState<(() => void) | null>(null);
  const guard = (fn: () => void) => (dirty ? setPending(() => fn) : fn());
  useEffect(() => {
    if (!dirty) return;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target || link.origin !== window.location.origin) return;
      if (link.pathname === window.location.pathname && link.search === window.location.search) return;
      e.preventDefault();
      e.stopPropagation(); // before React Router's own click handler
      setPending(() => () => navigate(link.pathname + link.search + link.hash));
    };
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    document.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [dirty, navigate]);
  const leave = (
    <ConfirmDialog
      open={pending !== null}
      onClose={() => setPending(null)}
      title="Leave without saving?"
      confirmLabel="Leave"
      onConfirm={() => {
        const go = pending;
        setPending(null);
        discard();
        go?.();
      }}
    >
      <p>Your changes to the column rules are not saved. They will be lost.</p>
    </ConfirmDialog>
  );
  return { saved, draft, setDraft, dirty, stale, done, discard, save, saving: put.isPending, error: put.error, guard, leave };
}

export type RulesDraft = ReturnType<typeof useRulesDraft>;

/** Unsaved changes, Discard and Save; Save first lists every difference (TT-067, REQ-TT-067-04). */
export function RulesSaveBar({ draft, lanes, fields }: { draft: RulesDraft; lanes: Lane[]; fields: FieldDef[] }) {
  const [asking, setAsking] = useState(false);
  const lines = asking ? diffLines(draft.saved, draft.draft, wordsFor(lanes, fields)) : [];
  return (
    <div className="sticky bottom-0 z-10 -mx-1 flex flex-col gap-1.5 border-t border-line bg-surface px-1 py-2">
      {draft.stale && (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-sm">
          <TriangleAlert size={14} className="text-prio-high" aria-hidden />
          Rules were changed elsewhere — reload
          <Button size="sm" variant="outline" onClick={draft.discard}>
            Reload
          </Button>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {draft.dirty && (
          <span className="flex items-center gap-1.5 text-sm font-medium">
            <span aria-hidden className="h-2 w-2 rounded-full bg-accent" />
            Unsaved changes
          </span>
        )}
        {draft.done && !draft.dirty && (
          <span role="status" className="text-sm text-ink-soft">
            Rules saved
          </span>
        )}
        <span className="ml-auto flex gap-2">
          <Button size="sm" variant="ghost" disabled={!draft.dirty} onClick={draft.discard}>
            Discard
          </Button>
          <Button size="sm" disabled={!draft.dirty} onClick={() => setAsking(true)}>
            Save
          </Button>
        </span>
      </div>
      <Dialog open={asking} onOpenChange={(o) => !o && !draft.saving && setAsking(false)} title="Save rule changes?">
        <div className="flex flex-col gap-3">
          <h2 className="mr-8 text-xl font-bold">Save rule changes?</h2>
          <p className="text-ink-soft">They apply to every move into this board's columns from now on, for everyone.</p>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {draft.error && <p className="text-prio-urgent">{draft.error.message}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={() => setAsking(false)} disabled={draft.saving}>
              Cancel
            </Button>
            <Button onClick={() => draft.save(() => setAsking(false))} disabled={draft.saving}>
              {draft.saving ? "Saving…" : "Save rules"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

const when = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

/** The board's latest rule changes, with who and when (TT-067, REQ-TT-067-06). */
export function RuleHistory({ boardId }: { boardId: number }) {
  // Under "activity", so a board event (a save from anywhere) refreshes it.
  const { data: rows = [] } = useQuery({ queryKey: ["activity", "rules", boardId], queryFn: () => api.ruleChanges(boardId) });
  return (
    <section aria-label="Recent rule changes" className="flex flex-col gap-1.5">
      <h3 className="font-medium">Recent rule changes</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-soft">No changes yet.</p>
      ) : (
        <ol className="flex flex-col divide-y divide-line/60 text-sm">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-baseline gap-x-3 py-1.5">
              <span className="min-w-52 flex-1">{r.summary.replace(/ \(board\)$/, "")}</span>
              <span className="text-xs text-ink-soft">{r.actor_name ?? "someone"}</span>
              <time dateTime={r.created_at} className="text-xs text-ink-soft">
                {when(r.created_at)}
              </time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** Children of a rule's box in Settings: what it means and how it can be dodged (REQ-TT-067-07, -09). */
function Meaning({ rule, conf, words }: { rule: RuleInfo; conf: ColumnRules[string] | undefined; words: Words }) {
  const warning = skipWarning(rule, conf, words);
  return (
    <>
      {conf && <p className="text-sm">{meaning(rule, conf, words)}</p>}
      {warning && (
        <p className="flex items-start gap-1.5 text-sm">
          <TriangleAlert size={14} className="mt-0.5 shrink-0 text-prio-high" aria-hidden />
          {warning}
        </p>
      )}
    </>
  );
}


/** The rules with `column` added to (or taken out of) `rule`; a rule left without columns is off. */
function withColumn(
  rules: ColumnRules,
  rule: RuleInfo,
  column: number,
  on: boolean,
  ctx: { columnIds: number[]; fieldKeys: string[] },
): ColumnRules {
  const next = { ...rules };
  const current = rules[rule.id];
  if (on) {
    next[rule.id] = current
      ? { ...current, columns: [...current.columns, column] }
      : { columns: [column], value: defaultValue(rule, { ...ctx, column }) };
    return next;
  }
  if (!current) return next;
  const columns = current.columns.filter((c) => c !== column);
  if (columns.length) next[rule.id] = { ...current, columns };
  else delete next[rule.id];
  return next;
}

function Checks({
  options,
  picked,
  onChange,
  prefix = "",
}: {
  options: { id: string | number; label: string }[];
  picked: (string | number)[];
  onChange: (next: (string | number)[]) => void;
  prefix?: string;
}) {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {options.map((o) => (
        <label key={o.id} className="flex items-center gap-1.5 text-sm">
          <input
            type="checkbox"
            checked={picked.includes(o.id)}
            onChange={(e) =>
              onChange(e.target.checked ? [...picked, o.id] : picked.filter((p) => p !== o.id))
            }
          />
          {prefix}
          {o.label}
        </label>
      ))}
    </div>
  );
}

/** A text or number input that saves when it loses focus. */
function Draft({ label, value, onSave, type = "text", className = "" }: { label: string; value: string; onSave: (v: string) => void; type?: string; className?: string }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <label className="flex items-center gap-1.5 text-sm text-ink-soft">
      {label}
      <input
        type={type}
        min={type === "number" ? 0 : undefined}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => draft !== value && onSave(draft)}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className={`${field} ${className}`}
      />
    </label>
  );
}

function ValueEditor({
  rule,
  value,
  onChange,
  lanes,
  fields,
}: {
  rule: RuleInfo;
  value: unknown;
  onChange: (value: unknown) => void;
  lanes: Lane[];
  fields: FieldDef[];
}) {
  switch (rule.value) {
    case "min_length":
      return (
        <Draft
          type="number"
          label="Minimum length"
          value={value == null ? "" : String(value)}
          onSave={(v) => onChange(v.trim() === "" ? null : Math.max(0, Math.round(Number(v)) || 0))}
          className="w-20"
        />
      );
    case "dates":
      return (
        <label className="flex items-center gap-1.5 text-sm text-ink-soft">
          Needs
          <select value={String(value)} onChange={(e) => onChange(e.target.value)} className={field}>
            <option value="due">a due date</option>
            <option value="start">a start date</option>
            <option value="both">both dates</option>
          </select>
        </label>
      );
    case "tags":
      return (
        <Draft
          label="Tags (empty: any)"
          value={((value as string[]) ?? []).join(", ")}
          onSave={(v) => onChange(v.split(",").map((t) => t.trim()).filter(Boolean))}
          className="min-w-40"
        />
      );
    case "fields":
      return (
        <Checks
          options={fields.map((f) => ({ id: f.key, label: f.label }))}
          picked={(value as string[]) ?? []}
          onChange={(next) => next.length && onChange(next)}
        />
      );
    case "columns":
      return (
        <Checks
          prefix="from "
          options={lanes.map((c) => ({ id: c.id, label: c.name }))}
          picked={(value as number[]) ?? []}
          onChange={(next) => next.length && onChange(next)}
        />
      );
    case "limit":
      return (
        <Draft
          type="number"
          label="Tasks per person"
          value={String(value ?? 3)}
          onSave={(v) => onChange(Math.max(1, Math.round(Number(v)) || 1))}
          className="w-20"
        />
      );
    case "roles":
      return (
        <Checks
          options={ROLES.map((r) => ({ id: r, label: `${r}s` }))}
          picked={(value as string[]) ?? []}
          onChange={(next) => next.length && onChange(next)}
        />
      );
    default:
      return null;
  }
}

/**
 * Settings → Rules: every rule of one board, its columns and its value (TT-056, project admins), what
 * each one means, a "this column and every column after it" shortcut and the skip warning (TT-067).
 * It edits `draft` only; `RulesSaveBar` saves it.
 */
export function RulesEditor({ draft, lanes, fields }: { draft: RulesDraft; lanes: Lane[]; fields: FieldDef[] }) {
  const { draft: rules, setDraft: change } = draft;
  const ctx = { columnIds: lanes.map((c) => c.id), fieldKeys: fields.map((f) => f.key) };
  const words = wordsFor(lanes, fields);
  return (
    <div className="flex flex-col gap-2">
      {COLUMN_RULES.map((rule) => {
        const current = rules[rule.id];
        const possible = canTurnOn(rule, ctx);
        return (
          <fieldset
            key={rule.id}
            data-on={current ? "true" : undefined}
            className="relative flex flex-col gap-1.5 rounded-chip border border-line p-2.5 data-[on]:border-accent/60"
          >
            <legend className="sr-only">{rule.label}</legend>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span aria-hidden className="font-medium">
                {rule.label}
              </span>
              <span className="text-xs text-ink-soft">{rule.hint}</span>
              {!possible && <span className="text-xs text-ink-soft">(add a custom field first)</span>}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-xs text-ink-soft">{rule.leaving ? "Columns tasks may not leave:" : "Into:"}</span>
              {lanes.map((c) => (
                <label key={c.id} className="flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    disabled={!possible}
                    checked={current?.columns.includes(c.id) ?? false}
                    onChange={(e) => change(withColumn(rules, rule, c.id, e.target.checked, ctx))}
                  />
                  {c.name}
                </label>
              ))}
              {aboutTheTask(rule) && (
                <select
                  aria-label={`${rule.label}: this column and every column after it`}
                  title="Tick a column and every column after it"
                  disabled={!possible}
                  value=""
                  onChange={(e) => e.target.value && change(fromOn(rules, rule, Number(e.target.value), words))}
                  className={`${field} text-xs text-ink-soft`}
                >
                  <option value="">From … on</option>
                  {lanes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {current && rule.value !== "none" && (
              <ValueEditor
                rule={rule}
                value={current.value}
                lanes={lanes}
                fields={fields}
                onChange={(value) => change({ ...rules, [rule.id]: { ...current, value } })}
              />
            )}
            <Meaning rule={rule} conf={current} words={words} />
          </fieldset>
        );
      })}
    </div>
  );
}

/** The column options dialog's rules: a switch per rule for this one column (TT-056), in `draft`. */
export function ColumnRulesList({
  draft,
  column,
  lanes,
  fields,
}: {
  draft: RulesDraft;
  column: Lane;
  lanes: Lane[];
  fields: FieldDef[];
}) {
  const { draft: rules, setDraft: change } = draft;
  const ctx = { columnIds: lanes.map((c) => c.id), fieldKeys: fields.map((f) => f.key) };
  return (
    <fieldset className="relative flex flex-col gap-1.5">
      <legend className="mb-1 font-medium">Rules for {column.name}</legend>
      <p className="text-xs text-ink-soft">
        A task must meet every rule that is on to enter this column; nobody can override one. Values are set in Settings → Rules.
      </p>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 max-md:grid-cols-1">
        {COLUMN_RULES.map((rule) => (
          <label key={rule.id} title={rule.hint} className="flex items-center gap-1.5 text-sm">
            <input
              type="checkbox"
              disabled={!canTurnOn(rule, ctx)}
              checked={rules[rule.id]?.columns.includes(column.id) ?? false}
              onChange={(e) => change(withColumn(rules, rule, column.id, e.target.checked, ctx))}
            />
            {rule.label}
            {rule.leaving && <span className="text-xs text-ink-soft">(tasks cannot leave)</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
