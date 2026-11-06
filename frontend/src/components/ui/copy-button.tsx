import { Check, Copy } from "lucide-react";
import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/clipboard";

type Props = {
  /** Exactly what lands on the clipboard. */
  value: string;
  /** The visible text of a labelled button. */
  label?: string;
  /** For a `plain` button, whose content does not say what it copies. */
  ariaLabel?: string;
  /** A bare `<button>` with your own classes and content (task key, icon-only), instead of `Button`. */
  plain?: boolean;
  className?: string;
  children?: ReactNode;
  iconSize?: number;
};

/**
 * The one Copy button (TT-033): says "Copied" for a moment, and when nothing can copy, says so and
 * shows the value selected, ready for Ctrl+C. Never a silent no-op.
 */
export function CopyButton({ value, label = "Copy", ariaLabel, plain, className, children, iconSize = 13 }: Props) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (state === "copied") {
      const t = setTimeout(() => setState("idle"), 1500);
      return () => clearTimeout(t);
    }
    if (state === "failed") {
      field.current?.focus();
      field.current?.select();
    }
  }, [state]);

  const copy = async (e: MouseEvent<HTMLButtonElement>) => {
    const near = e.currentTarget.parentElement ?? undefined;
    setState((await copyText(value, near)) ? "copied" : "failed");
  };
  const icon = state === "copied" ? <Check size={iconSize} className={plain ? "text-ok" : undefined} /> : <Copy size={iconSize} />;

  return (
    <>
      {plain ? (
        <button type="button" onClick={copy} aria-label={ariaLabel} title={ariaLabel} className={className}>
          {children}
          {icon}
        </button>
      ) : (
        <Button type="button" variant="outline" size="sm" onClick={copy} className={className}>
          {icon}
          {state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : label}
        </Button>
      )}
      {state === "failed" && (
        <span className="flex w-full flex-col gap-1 text-xs">
          <span role="status" className="text-prio-urgent">
            Press Ctrl+C (⌘C on a Mac) to copy
          </span>
          <textarea
            ref={field}
            readOnly
            aria-label="Text to copy"
            value={value}
            rows={Math.min(value.split("\n").length, 10)}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full resize-none rounded-chip border border-line bg-bg/40 p-1.5 font-mono"
          />
        </span>
      )}
    </>
  );
}
