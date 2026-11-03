import { useEffect, useState, type ReactNode } from "react";
import { Button } from "./button";
import { Dialog } from "./dialog";

/**
 * Confirmation popup for destructive actions, in place of window.confirm.
 * With `requireText`, the confirm button stays disabled until that text is typed.
 */
export function ConfirmDialog({
  open,
  onClose,
  title,
  children,
  confirmLabel,
  onConfirm,
  pending = false,
  pendingLabel = "Deleting…",
  error = null,
  requireText,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  pending?: boolean;
  pendingLabel?: string;
  error?: Error | null;
  requireText?: string;
}) {
  const [typed, setTyped] = useState("");
  useEffect(() => {
    if (open) setTyped("");
  }, [open]);
  const allowed = requireText === undefined || typed.trim() === requireText;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !pending && onClose()} title={title}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (allowed && !pending) onConfirm();
        }}
      >
        <h2 className="mr-8 text-xl font-bold">{title}</h2>
        <div className="flex flex-col gap-2 text-ink-soft">{children}</div>
        {requireText !== undefined && (
          <label className="flex flex-col gap-1 text-xs text-ink-soft">
            Type <strong className="text-ink">{requireText}</strong> to confirm
            <input
              autoFocus
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={requireText}
              className="rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 text-sm text-ink outline-none focus:border-accent"
            />
          </label>
        )}
        {error && <p className="text-prio-urgent">{error.message}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" variant="destructive" disabled={!allowed || pending}>
            {pending ? pendingLabel : confirmLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
