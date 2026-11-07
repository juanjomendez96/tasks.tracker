import { ArrowLeft, ArrowRight, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { useInvalidating } from "@/lib/queries";
import type { Column } from "@/lib/types";
import { ColumnRulesList, RulesSaveBar, useRulesDraft } from "./ColumnRules";
import { useBoardContext } from "./context";

const field = "rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";

/**
 * A project admin's settings for one column, opened from its header on the board (TT-014): colour, WIP
 * limit, done flag, move left or right, delete. Each change is one PATCH of that field.
 */
export function ColumnOptions({
  column,
  siblings,
  total,
  open,
  onClose,
}: {
  column: Column;
  siblings: Column[]; // every column of the board, in order
  total: number; // tasks in the column, before filtering
  open: boolean;
  onClose: () => void;
}) {
  const [wip, setWip] = useState(column.wip_limit?.toString() ?? "");
  // The last limit saved from here or shown by the board: the board's copy lags behind a save until it
  // refetches, so comparing with it would drop a change made meanwhile (TT-044).
  const saved = useRef(column.wip_limit);
  useEffect(() => {
    saved.current = column.wip_limit;
    setWip(column.wip_limit?.toString() ?? "");
  }, [column.wip_limit]);
  const [done, setDone] = useState(column.is_done); // shown at once, then follows the server
  useEffect(() => setDone(column.is_done), [column.is_done]);
  const update = useInvalidating(
    (data: { color?: string; wip_limit?: number | null; is_done?: boolean }) => api.updateColumn(column.id, data),
    ["board", "roadmap"],
  );
  const reorder = useInvalidating((ids: number[]) => api.reorderColumns(column.board_id, ids), ["board"]);
  const remove = useInvalidating((moveTo?: number) => api.deleteColumn(column.id, moveTo), ["board", "roadmap"]);
  const others = siblings.filter((c) => c.id !== column.id);
  const [asking, setAsking] = useState(false);
  const [target, setTarget] = useState<number | undefined>(others[0]?.id);
  const index = siblings.findIndex((c) => c.id === column.id);
  const tasks = `${total} ${total === 1 ? "task" : "tasks"}`;

  const move = (by: -1 | 1) => {
    const ids = siblings.map((c) => c.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    reorder.mutate(ids);
  };
  const saveWip = () => {
    const next = wip.trim() === "" ? null : Number(wip);
    if (next !== null && (!Number.isInteger(next) || next < 1)) return setWip(saved.current?.toString() ?? "");
    if (next === saved.current) return;
    saved.current = next;
    update.mutate({ wip_limit: next }, { onError: () => (saved.current = column.wip_limit) });
  };
  const error = update.error ?? reorder.error;
  const { board, fields } = useBoardContext();
  // Rule changes are a draft until Save (TT-067); closing with unsaved ones asks first.
  const rules = useRulesDraft(board);

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && rules.guard(onClose)} title={`Column ${column.name}`}>
        <div className="flex flex-col gap-4">
          <div className="mr-8">
            <h2 className="text-xl font-bold">{column.name}</h2>
            <p className="text-ink-soft">Changes apply to this board for everyone. Click the name on the board to rename it.</p>
          </div>
          <ColorPicker label={`Colour of ${column.name}`} value={column.color} onChange={(color) => update.mutate({ color })} />
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm">
              WIP limit
              <input
                type="number"
                min={1}
                value={wip}
                onChange={(e) => setWip(e.target.value)}
                onBlur={saveWip}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                placeholder="None"
                className={`${field} w-20`}
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={done}
                onChange={(e) => {
                  setDone(e.target.checked);
                  update.mutate({ is_done: e.target.checked }, { onError: () => setDone(column.is_done) });
                }}
              />
              Counts as done
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="ghost" disabled={index <= 0 || reorder.isPending} onClick={() => move(-1)}>
              <ArrowLeft size={13} /> Move left
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={index === siblings.length - 1 || reorder.isPending}
              onClick={() => move(1)}
            >
              <ArrowRight size={13} /> Move right
            </Button>
            <Button size="sm" variant="danger" className="ml-auto" onClick={() => setAsking(true)}>
              <Trash2 size={13} /> Delete column
            </Button>
          </div>
          {error && <p className="text-prio-urgent">{error.message}</p>}
          {board && (
            <>
              <ColumnRulesList draft={rules} column={column} lanes={siblings} fields={fields} />
              <RulesSaveBar draft={rules} lanes={siblings} fields={fields} />
            </>
          )}
        </div>
      </Dialog>
      {rules.leave}
      <ConfirmDialog
        open={open && asking}
        onClose={() => {
          setAsking(false);
          remove.reset();
        }}
        title={`Delete the column ${column.name}?`}
        confirmLabel="Delete column"
        pending={remove.isPending}
        error={remove.error}
        onConfirm={() =>
          remove.mutate(total ? target : undefined, {
            onSuccess: () => {
              setAsking(false);
              onClose();
            },
          })
        }
      >
        {total === 0 ? (
          <p>The column is empty. No task is affected.</p>
        ) : others.length === 0 ? (
          <p>It holds {tasks} and is the only column: add another column first.</p>
        ) : (
          <label className="flex flex-col gap-1 text-sm">
            It holds {tasks}. No task is deleted.
            <span className="text-xs">Move its tasks to</span>
            <select
              aria-label="Move its tasks to"
              value={target}
              onChange={(e) => setTarget(Number(e.target.value))}
              className={field}
            >
              {others.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </ConfirmDialog>
    </>
  );
}
