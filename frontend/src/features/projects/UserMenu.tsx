import { ChevronsUpDown, LogOut, Monitor, Moon, ShieldCheck, Sun } from "lucide-react";
import { Link } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuCheck,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSignOut } from "@/lib/auth";
import { MODES, THEMES, useTheme } from "@/lib/theme";
import type { Me, ThemeMode } from "@/lib/types";
import { cn } from "@/lib/utils";

const ROLE: Record<Me["app_role"], string> = {
  admin: "Application admin",
  user: "User",
  auditor: "Auditor",
};
const MODE_ICON: Record<ThemeMode, typeof Sun> = { light: Sun, dark: Moon, system: Monitor };

/** "alice.example" -> "AE", "Bob" -> "B". */
function initials(me: Me) {
  const parts = (me.display_name || me.username).split(/[\s._-]+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
}

/**
 * The sidebar footer (TT-040): one button on the person's name that opens their account menu with
 * the colour theme, light/dark/system mode, Security and Sign out. Initials only in the collapsed rail.
 */
export function UserMenu({
  me,
  collapsed,
  onOpenChange,
}: {
  me: Me;
  collapsed: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { theme, mode, set } = useTheme();
  const signOut = useSignOut();
  // picking a theme or mode keeps the menu open, so several can be tried in a row
  const stayOpen = (e: Event) => e.preventDefault();

  return (
    <DropdownMenu onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        aria-label={`Account and theme: ${me.username}`}
        title={collapsed ? me.username : undefined}
        className={cn(
          "mt-auto flex shrink-0 items-center gap-2 rounded-chip border border-line bg-surface text-left text-ink transition-colors hover:bg-surface-2 data-[state=open]:bg-surface-2",
          collapsed ? "h-10 w-10 justify-center" : "w-full p-1.5 pr-2",
        )}
      >
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent text-[11px] font-bold text-accent-ink">
          {initials(me)}
        </span>
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{me.username}</span>
            <ChevronsUpDown size={14} className="shrink-0 text-ink-soft" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={collapsed ? "right" : "top"}
        align={collapsed ? "end" : "start"}
        sideOffset={collapsed ? 12 : 6} // clear of the rail's border
        className="max-h-[var(--radix-dropdown-menu-content-available-height)] w-64"
      >
        <div className="px-2.5 py-1.5">
          <p className="truncate">
            Signed in as <strong>{me.username}</strong>
          </p>
          <p className="text-[12px] text-ink-soft">{ROLE[me.app_role]}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup aria-label="Theme" value={theme} onValueChange={(id) => set({ theme: id })}>
          {THEMES.map((t) => (
            <DropdownMenuRadioItem key={t.id} value={t.id} onSelect={stayOpen} className="py-1">
              <Swatch colours={t.swatch} />
              {t.label}
              <DropdownMenuCheck />
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuLabel>Mode</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          aria-label="Mode"
          value={mode}
          onValueChange={(id) => set({ mode: id as ThemeMode })}
          className="grid grid-cols-3 gap-1 px-1 pb-1"
        >
          {MODES.map((m) => {
            const Icon = MODE_ICON[m.id];
            return (
              <DropdownMenuRadioItem
                key={m.id}
                value={m.id}
                onSelect={stayOpen}
                className="flex-col gap-0.5 px-1 py-1.5 text-[12px] ring-line data-[state=checked]:bg-surface-2 data-[state=checked]:ring-1"
              >
                <Icon size={15} aria-hidden />
                {m.label}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/settings/security">
            <ShieldCheck size={15} className="text-ink-soft" />
            Security
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => signOut()}>
          <LogOut size={15} className="text-ink-soft" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The preset's light surface with its ink and accent, so the themes can be told apart at a glance. */
function Swatch({ colours: [accent, surface, ink] }: { colours: readonly [string, string, string] }) {
  return (
    <span
      aria-hidden
      className="flex h-5 w-7 shrink-0 items-center justify-center gap-0.5 rounded-[5px] ring-1 ring-line"
      style={{ background: surface }}
    >
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: ink }} />
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: accent }} />
    </span>
  );
}
