import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** One of Home's cards (TT-064, TT-066, TT-068): a named region styled like My tasks, a bordered surface
 * with a header and, optionally, a link or control on the right of its heading. */
export function Block({
  id,
  title,
  actions,
  className,
  children,
}: {
  id: string;
  title: string;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={cn("flex min-w-0 flex-col rounded-card border border-line bg-surface", className)}>
      <header className="flex items-center gap-3 border-b border-line px-4 py-3 max-md:px-3">
        <h2 id={id} className="mr-auto font-display text-lg font-bold">
          {title}
        </h2>
        {actions}
      </header>
      <div className="flex min-w-0 flex-col gap-2 p-4 max-md:p-3">{children}</div>
    </section>
  );
}

/** A quiet link or button beside a block's heading. */
export const blockAction = "text-xs text-ink-soft underline-offset-2 hover:text-ink hover:underline";
