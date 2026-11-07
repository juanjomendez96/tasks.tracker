import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronRight } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** A menu button (ADR-0010): Radix gives the roles, arrow keys, typeahead, Escape and focus return. */
export const DropdownMenu = Menu.Root;
export const DropdownMenuTrigger = Menu.Trigger;
export const DropdownMenuRadioGroup = Menu.RadioGroup;
export const DropdownMenuGroup = Menu.Group;
export const DropdownMenuSub = Menu.Sub;

const panel =
  "z-50 flex min-w-48 max-w-[calc(100vw-1rem)] origin-[var(--radix-dropdown-menu-content-transform-origin)] flex-col overflow-y-auto rounded-card border border-line bg-surface p-1 text-sm shadow-lg data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in";

export function DropdownMenuContent({ className, ...props }: ComponentProps<typeof Menu.Content>) {
  return (
    <Menu.Portal>
      <Menu.Content
        align="start"
        sideOffset={4}
        collisionPadding={8}
        className={cn(panel, "max-h-[min(60vh,var(--radix-dropdown-menu-content-available-height))]", className)}
        {...props}
      />
    </Menu.Portal>
  );
}

/** A submenu's panel, beside its trigger: ArrowRight opens it, ArrowLeft or Escape closes it. */
export function DropdownMenuSubContent({ className, ...props }: ComponentProps<typeof Menu.SubContent>) {
  return (
    <Menu.Portal>
      <Menu.SubContent
        sideOffset={6}
        collisionPadding={8}
        className={cn(panel, "max-h-[var(--radix-dropdown-menu-content-available-height)]", className)}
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

/** The item that opens a submenu, with a chevron at its end. */
export function DropdownMenuSubTrigger({ className, children, ...props }: ComponentProps<typeof Menu.SubTrigger>) {
  return (
    <Menu.SubTrigger className={cn(item, "data-[state=open]:bg-surface-2", className)} {...props}>
      {children}
      <ChevronRight size={14} aria-hidden className="ml-auto shrink-0 text-ink-soft" />
    </Menu.SubTrigger>
  );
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
