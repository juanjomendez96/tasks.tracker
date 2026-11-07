import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuCheck,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/lib/api";
import { useInvalidating } from "@/lib/queries";
import type { Idea, IdeaStatus } from "@/lib/types";
import { PromoteDialog } from "./PromoteDialog";

/** What a badge shows: the stored status, or Done for a promoted idea whose tasks are all done (TT-058, D3). */
export type DisplayStatus = IdeaStatus | "done";

/**
 * Each status's label, the theme token its badge is tinted with, and what an empty tab or column says.
 * The badge text is always `ink` on a TINT% tint over `surface`: tests/test_idea_status_contrast.py checks
 * every token in every theme, so keep the `name: { label: "…", token: "--…"` shape.
 */
export const TINT = 16;
export const STATUSES: Record<DisplayStatus, { label: string; token: string; empty: string }> = {
  new: { label: "New", token: "--ink-soft", empty: "No new ideas. Write one down with “New idea”, or ask Claude to add_idea." },
  exploring: { label: "Exploring", token: "--claude", empty: "Nothing being explored yet." },
  promoted: { label: "Turned into tasks", token: "--accent", empty: "No idea has been turned into tasks yet." },
  done: { label: "Done", token: "--ok", empty: "" },
  discarded: { label: "Discarded", token: "--line", empty: "Nothing discarded." },
};
/** The four stored statuses, in pipeline order: the board's columns and the menu's items. */
export const ORDER: IdeaStatus[] = ["new", "exploring", "promoted", "discarded"];

export const displayStatus = (idea: Idea): DisplayStatus =>
  idea.status === "promoted" && idea.task_count > 0 && idea.tasks_done === idea.task_count ? "done" : idea.status;

const tint = (token: string) => ({
  background: `color-mix(in srgb, var(${token}) ${TINT}%, var(--surface))`,
  borderColor: `color-mix(in srgb, var(${token}) 45%, var(--surface))`,
});

export function StatusBadge({ idea, chevron = false }: { idea: Idea; chevron?: boolean }) {
  const status = displayStatus(idea);
  const { label, token } = STATUSES[status];
  return (
    <span
      data-status={status}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-ink"
      style={tint(token)}
      title={status === "done" ? "Every task made from this idea is done" : undefined}
    >
      <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: `var(${token})` }} />
      {label}
      {chevron && <ChevronDown size={11} aria-hidden className="opacity-60" />}
    </span>
  );
}

/** The badge as a menu button: pick another status without opening the idea (TT-058). */
export function StatusMenu({ idea, onChange }: { idea: Idea; onChange: (status: IdeaStatus) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`Status: ${STATUSES[displayStatus(idea)].label}`} className="rounded-full">
        <StatusBadge idea={idea} chevron />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuRadioGroup value={idea.status} onValueChange={(v) => onChange(v as IdeaStatus)}>
          {ORDER.map((s) => (
            <DropdownMenuRadioItem key={s} value={s}>
              <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: `var(${STATUSES[s].token})` }} />
              {STATUSES[s].label}
              <DropdownMenuCheck />
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * One way to change an idea's status, for the menu, the board and the phone picker (TT-058):
 * Turned into tasks opens Make tasks (D7: nothing changes until tasks are made); leaving it asks first (D8).
 */
export function useStatusChange() {
  const [promoting, setPromoting] = useState<Idea | null>(null);
  const [leaving, setLeaving] = useState<{ idea: Idea; status: IdeaStatus } | null>(null);
  const patch = useInvalidating(
    ({ id, status }: { id: number; status: IdeaStatus }) => api.updateIdea(id, { status }),
    ["ideas", "idea"],
  );
  const change = (idea: Idea, status: IdeaStatus) => {
    if (status === idea.status) return;
    if (status === "promoted") return setPromoting(idea);
    if (idea.status === "promoted") {
      patch.reset();
      return setLeaving({ idea, status });
    }
    patch.mutate({ id: idea.id, status });
  };
  const count = leaving?.idea.task_count ?? 0;
  const dialogs = (
    <>
      <PromoteDialog idea={promoting} onClose={() => setPromoting(null)} />
      <ConfirmDialog
        open={leaving !== null}
        onClose={() => setLeaving(null)}
        title={`Move “${leaving?.idea.title ?? ""}” out of Turned into tasks?`}
        confirmLabel={`Move to ${leaving ? STATUSES[leaving.status].label : ""}`}
        pending={patch.isPending}
        pendingLabel="Moving…"
        error={patch.error}
        onConfirm={() =>
          leaving && patch.mutate({ id: leaving.idea.id, status: leaving.status }, { onSuccess: () => setLeaving(null) })
        }
      >
        <p>
          {count > 0
            ? `Its ${count === 1 ? "task stays" : `${count} tasks stay`} on the board, still linked to the idea.`
            : "It no longer says it was turned into tasks."}
        </p>
      </ConfirmDialog>
    </>
  );
  return { change, promote: setPromoting, dialogs };
}
