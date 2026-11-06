import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** A menu button (ADR-0010): Radix gives the roles, arrow keys, typeahead, Escape and focus return. */
export const DropdownMenu = Menu.Root;
export const DropdownMenuTrigger = Menu.Trigger;
export const DropdownMenuRadioGroup = Menu.RadioGroup;

export function DropdownMenuContent({ className, ...props }: ComponentProps<typeof Menu.Content>) {
  return (
    <Menu.Portal>
      <Menu.Content
        align="start"
        sideOffset={4}
        collisionPadding={8}
        className={cn(
          "z-50 flex max-h-[min(60vh,var(--radix-dropdown-menu-content-available-height))] min-w-48 max-w-[calc(100vw-1rem)] origin-[var(--radix-dropdown-menu-content-transform-origin)] flex-col overflow-y-auto rounded-card border border-line bg-surface p-1 text-sm shadow-lg data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in",
          className,
        )}
        {...props}
      />
    </Menu.Portal>
  );
}

const item =
  "flex cursor-pointer items-center gap-2 rounded-chip px-2.5 py-1.5 text-ink outline-none select-none data-[highlighted]:bg-surface-2";

export function DropdownMenuItem({ className, ...props }: ComponentProps<typeof Menu.Item>) {
  return <Menu.Item className={cn(item, className)} {...props} />;
}

export function DropdownMenuRadioItem({ className, children, ...props }: ComponentProps<typeof Menu.RadioItem>) {
  return (
    <Menu.RadioItem className={cn(item, "data-[state=checked]:font-medium", className)} {...props}>
      {children}
    </Menu.RadioItem>
  );
}

/** The check mark of the chosen radio item; place it inside the item's content. */
export function DropdownMenuCheck() {
  return (
    <Menu.ItemIndicator className="ml-auto pl-2 text-accent">
      <Check size={14} />
    </Menu.ItemIndicator>
  );
}

export function DropdownMenuSeparator({ className, ...props }: ComponentProps<typeof Menu.Separator>) {
  return <Menu.Separator className={cn("my-1 h-px bg-line", className)} {...props} />;
}

/** A heading inside a menu (not focusable), e.g. above a radio group. */
export function DropdownMenuLabel({ className, ...props }: ComponentProps<typeof Menu.Label>) {
  return (
    <Menu.Label
      className={cn("px-2.5 pt-1.5 pb-1 text-[11px] font-bold tracking-wider text-ink-soft uppercase", className)}
      {...props}
    />
  );
}
