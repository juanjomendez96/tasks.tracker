import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const button = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-chip font-medium transition-colors disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        primary: "bg-accent text-accent-ink hover:brightness-95",
        ghost: "text-ink-soft hover:bg-surface-2 hover:text-ink",
        outline: "border border-line text-ink hover:bg-surface-2",
        danger: "text-prio-urgent hover:bg-surface-2",
        destructive: "bg-prio-urgent text-white hover:brightness-95",
      },
      size: { sm: "h-7 px-2.5 text-xs", md: "h-9 px-3.5 text-sm", icon: "h-8 w-8" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type Props = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof button> & { asChild?: boolean };

export function Button({ className, variant, size, asChild, ...props }: Props) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(button({ variant, size }), className)} {...props} />;
}
