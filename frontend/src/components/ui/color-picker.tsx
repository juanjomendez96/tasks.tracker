import { X } from "lucide-react";
import { SWATCHES } from "@/lib/color";
import { cn } from "@/lib/utils";

/** Curated swatches plus a native colour input for anything else. */
export function ColorPicker({
  value,
  onChange,
  onClear,
  label,
}: {
  value: string | null;
  onChange: (hex: string) => void;
  onClear?: () => void;
  label: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label={label}>
      {SWATCHES.map((hex) => (
        <button
          key={hex}
          type="button"
          aria-label={`${label}: ${hex}`}
          aria-pressed={value?.toLowerCase() === hex}
          onClick={() => onChange(hex)}
          className={cn(
            "h-5 w-5 rounded-full border border-black/10 transition-transform hover:scale-110",
            value?.toLowerCase() === hex && "ring-2 ring-ink ring-offset-1 ring-offset-surface",
          )}
          style={{ background: hex }}
        />
      ))}
      <input
        type="color"
        aria-label={`${label}: custom`}
        value={value ?? "#888888"}
        onChange={(e) => onChange(e.target.value)}
        className="h-6 w-7 cursor-pointer rounded border border-line bg-transparent p-0"
      />
      {onClear && value && (
        <button
          type="button"
          aria-label={`Clear ${label}`}
          onClick={onClear}
          className="rounded p-0.5 text-ink-soft hover:bg-surface-2"
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
}
