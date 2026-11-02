import type { FieldDef, FieldValue } from "@/lib/types";

export const inputClass = "w-full rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";
const input = inputClass;

export function FieldInput({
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
