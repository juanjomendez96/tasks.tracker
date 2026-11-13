import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import type { FieldDef, FieldValue } from "@/lib/types";
import { FieldInput } from "./FieldInput";

/** A custom field's value; click it to change it. Shared by the task and idea dialogs. */
export function InlineField({
  def,
  value,
  onSave,
}: {
  def: FieldDef;
  value: FieldValue | undefined;
  onSave: (next: FieldValue | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<FieldValue | undefined>(value);
  const box = useRef<HTMLDivElement>(null);
  const commit = (next: FieldValue | undefined) => {
    setEditing(false);
    if (next !== value) onSave(next === undefined || next === "" ? null : next);
  };
  // The editor opens with its input focused, so typing starts at once and leaving it saves.
  useEffect(() => {
    if (editing) box.current?.querySelector<HTMLElement>("input, select")?.focus();
  }, [editing]);

  if (editing)
    return (
      <div
        ref={box}
        className="w-40"
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && commit(draft)}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit(draft);
          if (e.key === "Escape") setEditing(false);
        }}
      >
        <FieldInput
          def={def}
          value={draft}
          onChange={(next) => {
            setDraft(next);
            if (def.type === "select" || def.type === "checkbox") commit(next);
          }}
        />
      </div>
    );

  const text = value === undefined ? null : def.type === "checkbox" ? (value ? "Yes" : "No") : String(value);
  return (
    <button
      type="button"
      aria-label={`${def.label}: ${text ?? "not set"}. Click to edit`}
      onClick={() => {
        setDraft(value);
        setEditing(true);
      }}
      className="max-w-full rounded-chip px-1.5 py-0.5 hover:bg-surface"
    >
      {text === null ? (
        <span className="text-ink-soft">Not set</span>
      ) : def.type === "select" ? (
        <Badge color={def.options.find((o) => o.value === value)?.color ?? "var(--ink-soft)"}>{text}</Badge>
      ) : (
        <span className="truncate">{text}</span>
      )}
    </button>
  );
}
