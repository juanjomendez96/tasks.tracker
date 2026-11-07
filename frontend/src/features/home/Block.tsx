import type { ReactNode } from "react";

/** One of Home's blocks (TT-064): a named region with its heading and, optionally, controls. */
export function Block({
  id,
  title,
  actions,
  children,
}: {
  id: string;
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex min-w-0 flex-col gap-3 rounded-card border border-line bg-surface-2/40 p-4 max-md:p-3"
    >
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 id={id} className="text-lg font-bold">
          {title}
        </h2>
        {actions}
      </header>
      {children}
    </section>
  );
}
