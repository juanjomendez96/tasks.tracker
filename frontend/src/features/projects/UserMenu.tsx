import { ChevronsUpDown, KeyRound, LogOut, Monitor, Moon, ScrollText, Sun, Users } from "lucide-react";
import { type ReactNode, useId } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuCheck,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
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

/** The pages this menu leads to (TT-048); the server still decides who may read them. */
const ACCOUNT = { to: "/settings/security", label: "Password and sign-in", icon: KeyRound };
const ADMINISTRATION = [
  { to: "/admin/users", label: "Administration", icon: Users, roles: ["admin"] },
  { to: "/admin/security-events", label: "Security events", icon: ScrollText, roles: ["admin", "auditor"] },
];

/** "alice.example" -> "AE", "Bob" -> "B". */
function initials(me: Me) {
  const parts = (me.display_name || me.username).split(/[\s._-]+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
}

function Initials({ me }: { me: Me }) {
  return (
    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent text-[11px] font-bold text-accent-ink">
      {initials(me)}
    </span>
  );
}

/** A labelled group of the menu: the label names the group for screen readers too. */
function Section({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return (
    <DropdownMenuGroup aria-labelledby={id}>
      <DropdownMenuLabel id={id}>{label}</DropdownMenuLabel>
      {children}
    </DropdownMenuGroup>
  );
}

/**
 * The sidebar footer (TT-040, TT-048): one button on the person's name that opens their account menu,
 * grouped as Account, Administration (only for the roles that have it), Appearance (a theme submenu
 * and the mode), then Sign out. The open account page is marked here, since the sidebar does not list
 * these pages. Initials only in the collapsed rail.
 */
export function UserMenu({
  me,
  collapsed,
  onOpenChange,
  placement = "sidebar",
}: {
  me: Me;
  collapsed: boolean;
  onOpenChange: (open: boolean) => void;
  /** The sidebar's footer, or the phone's top bar (TT-054): there it is 44px and opens downwards. */
  placement?: "sidebar" | "top-bar";
}) {
  const topBar = placement === "top-bar";
  const { theme, mode, set } = useTheme();
  const signOut = useSignOut();
  const { pathname } = useLocation();
  // picking a theme or mode keeps the menu open, so several can be tried in a row
  const stayOpen = (e: Event) => e.preventDefault();
  const admin = ADMINISTRATION.filter((p) => p.roles.includes(me.app_role));
  const current = [ACCOUNT, ...admin].find((p) => p.to === pathname);
  const themeLabel = THEMES.find((t) => t.id === theme)!;

  const pageItem = (p: typeof ACCOUNT) => {
    const Icon = p.icon;
    const active = p === current;
    return (
      <DropdownMenuItem key={p.to} asChild className={cn(active && "bg-surface-2 font-semibold")}>
        <Link to={p.to} aria-current={active ? "page" : undefined}>
          <Icon size={15} className="text-ink-soft" />
          {p.label}
        </Link>
      </DropdownMenuItem>
    );
  };

  return (
    <DropdownMenu onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        aria-label={`Account and theme: ${me.username}`}
        aria-current={current ? "page" : undefined}
        title={current ? `${me.username}: ${current.label}` : collapsed ? me.username : undefined}
        className={cn(
          "flex shrink-0 items-center gap-2 rounded-chip border border-line bg-surface text-left text-ink transition-colors hover:bg-surface-2 data-[state=open]:bg-surface-2",
          current && "ring-2 ring-accent/70",
          topBar ? "h-11 w-11 justify-center" : collapsed ? "h-10 w-10 justify-center" : "min-w-0 flex-1 p-1.5 pr-2",
        )}
      >
        <Initials me={me} />
        {!collapsed && (
          <>
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="truncate text-[13px] font-medium">{me.username}</span>
              {current && <span className="truncate text-[11px] text-ink-soft">{current.label}</span>}
            </span>
            <ChevronsUpDown size={14} className="shrink-0 text-ink-soft" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={topBar ? "bottom" : collapsed ? "right" : "top"}
        align={topBar || collapsed ? "end" : "start"}
        sideOffset={collapsed && !topBar ? 12 : 6} // clear of the rail's border
        className="max-h-[var(--radix-dropdown-menu-content-available-height)] w-64"
      >
        <div className="flex items-center gap-2.5 px-2.5 py-2">
          <Initials me={me} />
          <div className="min-w-0">
            <p className="truncate font-semibold">{me.username}</p>
            {me.display_name && me.display_name !== me.username && (
              <p className="truncate text-[12px]">{me.display_name}</p>
            )}
            <p className="text-[12px] text-ink-soft">{ROLE[me.app_role]}</p>
            <p className="text-[12px] text-ink-soft">v{__APP_VERSION__}</p>
          </div>
        </div>
        <DropdownMenuSeparator />
        <Section label="Account">{pageItem(ACCOUNT)}</Section>
        {admin.length > 0 && <Section label="Administration">{admin.map(pageItem)}</Section>}
        <Section label="Appearance">
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <Swatch colours={themeLabel.swatch} />
              Theme: {themeLabel.label}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-56">
              <DropdownMenuRadioGroup aria-label="Theme" value={theme} onValueChange={(id) => set({ theme: id })}>
                {THEMES.map((t) => (
                  <DropdownMenuRadioItem key={t.id} value={t.id} onSelect={stayOpen} className="py-1">
                    <Swatch colours={t.swatch} />
                    {t.label}
                    <DropdownMenuCheck />
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuRadioGroup
            aria-label="Mode"
            value={mode}
            onValueChange={(id) => set({ mode: id as ThemeMode })}
            className="grid grid-cols-3 gap-1 px-1 pt-1 pb-1"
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
        </Section>
        <DropdownMenuSeparator />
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
