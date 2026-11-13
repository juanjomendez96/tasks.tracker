import { PencilLine, TriangleAlert } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { type DraftField, useDraftCount, useDrafts } from "./useDraft";

// What a draft looks like (TT-072). A draft is never told apart by colour alone: it has a dashed border, a
// "Draft" badge with an icon and a sentence ("Draft — not saved"). The tint is `.draft-field` in theme.css.

/** A phone's touch target: the actions of a draft are 44px high there (TT-052). */
export const DRAFT_BUTTON = "max-md:h-11 max-md:px-4";
/** The same for the quiet buttons: `ink` text, because `ink-soft` misses contrast on the draft tint. */
export const DRAFT_QUIET = `text-ink ${DRAFT_BUTTON}`;

export function DraftBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "draft-badge inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
        className,
      )}
    >
      <PencilLine size={11} aria-hidden /> Draft
    </span>
  );
}

const SAYS = { draft: "Draft — not saved", saving: "Saving…", saved: "Saved" } as const;

/** The state in words, in a polite live region: "Draft — not saved", "Saving…", "Saved". */
export function DraftStatus({ field }: { field: DraftField }) {
  return (
    <>
      <span role="status" className="text-xs font-medium text-ink">
        {field.state === "idle" ? "" : SAYS[field.state]}
      </span>
      {!field.kept && (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink">
          <TriangleAlert size={12} aria-hidden /> This draft is not kept in this browser
        </span>
      )}
    </>
  );
}

/**
 * Under a draft: that the saved version changed (never overwritten), with a way to see it and to accept
 * it as the new starting point. `children` shows the saved version once asked for.
 */
export function ChangedElsewhere({
  field,
  showSaved,
  onToggle,
  saved,
}: {
  field: DraftField;
  showSaved: boolean;
  onToggle: () => void;
  saved: ReactNode;
}) {
  if (!field.stale) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-xs text-ink">
        <span className="font-medium">The saved version changed while you had a draft.</span>
        <Button type="button" size="sm" variant="outline" className={DRAFT_QUIET} onClick={onToggle}>
          {showSaved ? "Hide saved version" : "Show saved version"}
        </Button>
        <Button type="button" size="sm" variant="outline" className={DRAFT_QUIET} onClick={field.keep}>
          Keep my draft
        </Button>
      </div>
      {showSaved && (
        <div className="rounded-chip border border-line bg-surface px-3 py-2">
          <p className="mb-1 text-xs font-semibold text-ink-soft">Saved version</p>
          {saved}
        </div>
      )}
    </div>
  );
}

/** The line under an editor or a draft: the badge, the state in words, and a change from elsewhere. */
export function DraftNotes({ field, saved }: { field: DraftField; saved: ReactNode }) {
  const [showSaved, setShowSaved] = useState(false);
  if (!field.enabled) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {field.has && <DraftBadge />}
        <DraftStatus field={field} />
      </div>
      <ChangedElsewhere field={field} showSaved={showSaved} onToggle={() => setShowSaved((s) => !s)} saved={saved} />
    </div>
  );
}

/**
 * A field that holds a draft, shown when it is not being edited (after a reload, or when the dialog was
 * reopened): the draft text, its state, and Continue editing, Save and Discard.
 */
export function DraftPanel({
  label,
  field,
  children,
  saved,
  onContinue,
  onSave,
  className,
}: {
  label: string;
  field: DraftField;
  /** The draft text, rendered as the field renders its text. */
  children: ReactNode;
  /** The saved version, rendered the same way (shown on request when it changed elsewhere). */
  saved: ReactNode;
  onContinue: () => void;
  onSave: () => void;
  className?: string;
}) {
  const noun = label.toLowerCase();
  return (
    <div
      role="group"
      aria-label={`${label} draft`}
      className={cn("draft-field -mx-2 flex flex-col gap-2 rounded-card px-3 py-2", className)}
    >
      <DraftNotes field={field} saved={saved} />
      <div className="cursor-text" onClick={(e) => !(e.target as HTMLElement).closest("a") && onContinue()}>
        {children}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" aria-label={`Save ${noun}${field.stale ? " anyway" : ""}`} className={DRAFT_BUTTON} onClick={onSave}>
          {field.stale ? "Save anyway" : "Save"}
        </Button>
        <Button type="button" size="sm" variant="outline" aria-label={`Continue editing ${noun}`} className={DRAFT_QUIET} onClick={onContinue}>
          Continue editing
        </Button>
        <Button type="button" size="sm" variant="ghost" aria-label={`Discard ${noun} draft`} className={DRAFT_QUIET} onClick={field.discard}>
          Discard
        </Button>
      </div>
    </div>
  );
}

/** The dialog's count of its own drafts, in the top bar (REQ-TT-072-09). */
export function DraftCount({ prefix }: { prefix: string }) {
  const n = useDraftCount(prefix);
  if (n === 0) return null;
  return (
    <span className="draft-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold" title="Typed but not saved. Drafts stay in this browser until you save or discard them.">
      <PencilLine size={11} aria-hidden />
      {n} {n === 1 ? "draft" : "drafts"}
    </span>
  );
}

/** A small mark on a card or row: this person has a draft for that task or idea. */
export function DraftMarker({ prefix, className }: { prefix: string; className?: string }) {
  const drafts = useDrafts();
  if (!Object.keys(drafts).some((k) => k.startsWith(prefix))) return null;
  return (
    <span
      role="img"
      aria-label="You have an unsaved draft"
      title="You have an unsaved draft"
      className={cn("draft-badge inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-semibold", className)}
    >
      <PencilLine size={10} aria-hidden /> Draft
    </span>
  );
}
