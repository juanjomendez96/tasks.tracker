import { ChevronDown, Pencil, Plus } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ImageOwner } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AddImageButton, ImageStatus, useImageInsert } from "./Images";
import { MarkdownBlock } from "./MarkdownBlock";

/** Shows `value` straight after a save, and falls back if the server refuses the change. */
function useOptimistic<T>(value: T) {
  const [shown, setShown] = useState(value);
  useEffect(() => setShown(value), [value]);
  return [shown, setShown, () => setShown(value)] as const;
}

/** Click to edit a single line. Enter or leaving the field saves, Escape cancels. */
export function InlineText({
  value,
  onSave,
  label,
  className,
  placeholder = "Click to add",
  children,
}: {
  value: string;
  onSave: (next: string) => Promise<unknown>;
  label: string;
  className?: string;
  placeholder?: string;
  children?: (shown: string) => ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [shown, setShown, revert] = useOptimistic(value);
  const cancelled = useRef(false);

  const finish = () => {
    setEditing(false);
    const next = draft.trim();
    if (cancelled.current || !next || next === value) return;
    setShown(next);
    onSave(next).catch(revert);
  };

  if (editing)
    return (
      <input
        autoFocus
        aria-label={label}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={finish}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            cancelled.current = true;
            e.currentTarget.blur();
          }
        }}
        className={cn("animate-fade-in w-full rounded-chip border border-accent bg-bg/40 px-1.5 py-0.5 outline-none", className)}
      />
    );
  return (
    <button
      type="button"
      aria-label={`${label}: ${shown || placeholder}. Click to edit`}
      onClick={() => {
        cancelled.current = false;
        setDraft(shown);
        setEditing(true);
      }}
      className={cn(
        "group/inline -mx-1.5 flex w-full items-start gap-2 rounded-chip border border-transparent px-1.5 py-0.5 text-left hover:border-line hover:bg-surface-2/60",
        className,
      )}
    >
      <span className="min-w-0 flex-1 break-words">{children ? children(shown) : shown || placeholder}</span>
      <Pencil size={13} className="mt-1.5 shrink-0 text-ink-soft opacity-0 group-hover/inline:opacity-100" />
    </button>
  );
}

/** Rendered markdown that turns into a textarea when clicked. ⌘/Ctrl+Enter saves, Escape cancels. */
export function InlineMarkdown({
  value,
  onSave,
  label,
  empty,
  frame,
  images,
}: {
  value: string;
  onSave: (next: string) => Promise<unknown>;
  label: string;
  empty: string;
  /** Wrap the rendered text (used to give Output its own panel). */
  frame?: (content: ReactNode) => ReactNode;
  /** Where pasted, dropped or picked images go (TT-071); without it the box takes text only. */
  images?: ImageOwner;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [shown, setShown, revert] = useOptimistic(value);
  const box = useRef<HTMLTextAreaElement>(null);
  const image = useImageInsert(images, box, setDraft);

  const save = () => {
    if (image.uploading) return; // the image's markdown is not in the text yet
    setEditing(false);
    if (draft !== value) {
      setShown(draft);
      onSave(draft).catch(revert);
    }
  };

  if (editing)
    return (
      <div className="flex flex-col gap-2">
        <textarea
          ref={box}
          autoFocus
          aria-label={label}
          rows={Math.min(14, Math.max(5, draft.split("\n").length + 1))}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setEditing(false);
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save();
          }}
          onPaste={image.onPaste}
          onDragOver={image.onDragOver}
          onDrop={image.onDrop}
          className="animate-fade-in w-full resize-y rounded-chip border border-accent bg-bg/40 px-3 py-2 font-mono text-[13px] leading-relaxed outline-none"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" onClick={save} disabled={image.uploading}>
            Save {label.toLowerCase()}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
          {images && <AddImageButton onPick={image.pick} disabled={image.uploading} />}
          <span className="text-xs text-ink-soft">
            Markdown{images ? " · paste or drop images" : ""} · ⌘↵ to save · Esc to cancel
          </span>
        </div>
        <ImageStatus uploading={image.uploading} error={image.error} />
      </div>
    );

  const content = <MarkdownBlock text={shown} empty={empty} />;
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${label}. Click to edit`}
      onClick={(e) => {
        // Clicks from a portal (the image lightbox) bubble here through React: not a click on the text.
        if (!e.currentTarget.contains(e.target as Node)) return;
        // Links inside the text still open; images open their lightbox (TT-071).
        if ((e.target as HTMLElement).closest("a, [data-image]")) return;
        setDraft(shown);
        setEditing(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === e.currentTarget) {
          setDraft(shown);
          setEditing(true);
        }
      }}
      className="group/inline relative -mx-2 cursor-text rounded-card border border-transparent px-2 py-1 hover:border-line hover:bg-surface-2/40"
    >
      {shown.trim() && frame ? frame(content) : content}
      <Pencil
        size={13}
        className="absolute top-2 right-2 text-ink-soft opacity-0 group-hover/inline:opacity-100"
      />
    </div>
  );
}

/** A badge that opens the browser's own picker: a transparent <select> sits on top of it. */
export function PickBadge({
  label,
  value,
  options,
  onChange,
  color,
  icon,
  children,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (next: string) => void;
  color?: string | null;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <span className="relative inline-flex">
      <Badge
        color={color}
        icon={icon}
        trailing={<ChevronDown size={11} className="shrink-0 opacity-60" />}
        className="cursor-pointer hover:brightness-95"
      >
        {children}
      </Badge>
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </span>
  );
}

/** "+ Tag": a dashed button that becomes a one-line input. */
export function InlineAdd({
  label,
  placeholder,
  onAdd,
}: {
  label: string;
  placeholder: string;
  onAdd: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const close = (commit: boolean) => {
    if (commit && draft.trim()) onAdd(draft.trim());
    setDraft("");
    setOpen(false);
  };
  if (open)
    return (
      <input
        autoFocus
        aria-label={label}
        value={draft}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => close(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            setDraft("");
            e.currentTarget.blur();
          }
        }}
        className="w-28 rounded-full border border-accent bg-bg/40 px-2.5 py-0.5 text-xs outline-none"
      />
    );
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="inline-flex items-center gap-1 rounded-full border border-dashed border-line px-2.5 py-0.5 text-xs text-ink-soft hover:border-ink-soft/60 hover:text-ink"
    >
      <Plus size={11} /> {label}
    </button>
  );
}
