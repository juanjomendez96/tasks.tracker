import type { ReactNode } from "react";

/** One of the blocks in Home's side column (TT-064, TT-066): a named region with a small heading and,
 * optionally, a link or control on the right. Blocks sit on the page, separated by rules, not boxed. */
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
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2 py-4 first:pt-0">
      <header className="flex items-center gap-3">
        <h2 id={id} className="mr-auto font-display text-[15px] font-bold">
          {title}
        </h2>
        {actions}
      </header>
      {children}
    </section>
  );
}

/** A quiet link or button beside a block's heading. */
export const blockAction = "text-xs text-ink-soft underline-offset-2 hover:text-ink hover:underline";
