import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "ok" | "danger" | "claude";

const TONES: Record<Tone, string> = {
  neutral: "border-line bg-surface-2 text-ink",
  ok: "border-ok/30 bg-ok/10 text-ok",
  danger: "border-prio-urgent/30 bg-prio-urgent/10 text-prio-urgent",
  claude: "border-claude/30 bg-claude-soft text-claude",
};

/** A small rounded label. Pass `color` to tint it with a project colour (tag, column, priority). */
export function Badge({
  tone = "neutral",
  color,
  icon,
  trailing,
  children,
  className,
  title,
}: {
  tone?: Tone;
  color?: string | null;
  icon?: ReactNode;
  trailing?: ReactNode;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        color ? "border-transparent text-ink" : TONES[tone],
        className,
      )}
      style={
        color
          ? {
              background: `color-mix(in srgb, ${color} 16%, transparent)`,
              borderColor: `color-mix(in srgb, ${color} 38%, transparent)`,
            }
          : undefined
      }
    >
      {color && <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />}
      {icon}
      <span className="truncate">{children}</span>
      {trailing}
    </span>
  );
}
