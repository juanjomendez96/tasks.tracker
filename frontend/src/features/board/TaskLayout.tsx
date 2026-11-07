import type { ReactNode } from "react";
import { DialogClose } from "@/components/ui/dialog";

/** The task dialog's shape: the story on the left, the facts about the task in a rail on the right. */
export function TaskColumns({ main, side }: { main: ReactNode; side: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_21rem] gap-6 max-md:grid-cols-1">
      <div className="flex min-w-0 flex-col gap-5">{main}</div>
      <aside className="flex min-w-0 flex-col gap-4 self-start rounded-card bg-surface-2/60 p-4 max-md:self-stretch md:sticky md:top-20 md:max-h-[calc(100vh-9rem)] md:overflow-y-auto">
        {side}
      </aside>
    </div>
  );
}

/** A titled block in the rail. */
export function SideSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-1.5">
      <h3 className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">{title}</h3>
      {children}
    </section>
  );
}

/** The dialog's sticky top bar: where the task lives on the left, actions and close on the right. */
export function TaskBar({ left, actions }: { left: ReactNode; actions?: ReactNode }) {
  return (
    // On a phone the actions wrap to a second row when they don't fit beside the breadcrumb (TT-052).
    <div className="sticky top-0 z-10 flex items-center gap-3 rounded-t-card border-b border-line bg-surface/95 px-6 py-3 backdrop-blur max-md:flex-wrap max-md:gap-2 max-md:rounded-none max-md:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 text-xs text-ink-soft max-md:min-w-48">{left}</div>
      <div className="flex shrink-0 items-center gap-2 max-md:ml-auto">
        {actions}
        <DialogClose />
      </div>
    </div>
  );
}
