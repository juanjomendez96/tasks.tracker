import type { ReactNode } from "react";

/** The task dialog's shape: the story on the left, the facts about the task in a rail on the right. */
export function TaskColumns({ main, side }: { main: ReactNode; side: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_17rem] gap-6 max-md:grid-cols-1">
      <div className="flex min-w-0 flex-col gap-5">{main}</div>
      <aside className="flex min-w-0 flex-col gap-4 self-start rounded-card bg-surface-2/60 p-4 max-md:self-stretch">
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
