import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { COLUMN_RULES, canTurnOn, defaultValue, type RuleInfo } from "@/lib/columnRules";
import { useInvalidating } from "@/lib/queries";
import type { Board, ColumnRules, FieldDef, MemberRole } from "@/lib/types";

const field = "rounded-chip border border-line bg-bg/40 px-2 py-1 outline-none focus:border-accent";
const ROLES: MemberRole[] = ["admin", "editor", "reviewer", "auditor"];

type Lane = { id: number; name: string };

/**
 * A board's column rules as this page last saved or loaded them (TT-056). Each change is one PUT of the
 * whole set, built from the latest local copy, so two quick clicks both stick.
 */
function useRules(board: Board) {
  const [rules, setRules] = useState<ColumnRules>(board.rules ?? {});
  useEffect(() => setRules(board.rules ?? {}), [board.rules]);
  const save = useInvalidating((next: ColumnRules) => api.setBoardRules(board.id, next), ["board", "boards", "activity"]);
  const change = (next: ColumnRules) => {
    setRules(next);
    save.mutate(next, { onError: () => setRules(board.rules ?? {}) });
  };
  return { rules, change, error: save.error };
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

/** Settings → Rules: every rule of one board, its columns and its value (TT-056, project admins). */
export function RulesEditor({ board, lanes, fields }: { board: Board; lanes: Lane[]; fields: FieldDef[] }) {
  const { rules, change, error } = useRules(board);
  const ctx = { columnIds: lanes.map((c) => c.id), fieldKeys: fields.map((f) => f.key) };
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
          </fieldset>
        );
      })}
      {error && <p className="text-prio-urgent">{error.message}</p>}
    </div>
  );
}

/** The column options dialog's rules: a switch per rule for this one column (TT-056). */
export function ColumnRulesList({
  board,
  column,
  lanes,
  fields,
}: {
  board: Board;
  column: Lane;
  lanes: Lane[];
  fields: FieldDef[];
}) {
  const { rules, change, error } = useRules(board);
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
      {error && <p className="text-prio-urgent">{error.message}</p>}
    </fieldset>
  );
}
