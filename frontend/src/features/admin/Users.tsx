import { Plus, Search } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { useDialogParam, useSetSearchParam } from "@/lib/searchParams";
import { useAccessProjects, useInvalidating, useUsers } from "@/lib/queries";
import type { AppRole, MemberRole, ProjectAccess, User } from "@/lib/types";
import { PROJECT_ROLES, adminCounts, field, roleIn, roleLabel, useProjectAccess } from "./access";
import { APP_ROLES, Status, UserPanel } from "./UserPanel";

/** A readable temporary password (about 100 bits), for the admin to pass on in person. */
function temporaryPassword() {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length])
    .join("")
    .replace(/(.{5})(?=.)/g, "$1-");
}

export function Users() {
  const me = useMe();
  const { data: users = [], isSuccess: usersLoaded } = useUsers();
  // Every project, member or not (TT-026): application admins manage access to all of them.
  const { data: projects = [] } = useAccessProjects();
  // View, search, Show removed and the open panel live in the URL, so a reload keeps them (TT-057).
  const [params] = useSearchParams();
  const setParam = useSetSearchParam();
  const panel = useDialogParam("user");
  const query = params.get("q") ?? "";
  const showRemoved = params.get("removed") === "1";
  const view = params.get("view") === "access" ? "access" : "people";
  const openId = Number(params.get("user")) || null;
  const [creating, setCreating] = useState(false);
  const [resetting, setResetting] = useState<User | null>(null);
  const opened = users.find((u) => u.id === openId) ?? null;
  useEffect(() => {
    if (openId && usersLoaded && !opened) panel.drop();
  }, [openId, usersLoaded, opened, panel]);

  if (me && me.app_role !== "admin") return <Navigate to="/" replace />;

  const q = query.trim().toLowerCase();
  const shown = users.filter(
    (u) =>
      (showRemoved || !u.removed) &&
      (!q || u.username.includes(q) || u.display_name.toLowerCase().includes(q)),
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5 px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold">Administration</h1>
          <p className="text-ink-soft">
            Accounts are created here, there is no sign-up. Disable signs a person out and can be undone; remove then
            takes them out of every project. Accounts are never deleted, so the history keeps their names.
          </p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus size={14} /> New user
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative flex min-w-56 flex-1 items-center">
          <Search size={14} className="pointer-events-none absolute left-2.5 text-ink-soft" />
          <input
            aria-label="Search users"
            value={query}
            onChange={(e) => setParam("q", e.target.value)}
            placeholder="Search by username or name"
            className={`${field} w-full pl-8`}
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          {/* Uncontrolled: the URL changes in a transition, so a controlled box would lag behind the click.
              The key follows the URL (Back, a link). */}
          <input
            key={String(showRemoved)}
            type="checkbox"
            defaultChecked={showRemoved}
            onChange={(e) => setParam("removed", e.target.checked ? "1" : "")}
          />
          Show removed
        </label>
        <div className="flex rounded-chip border border-line bg-surface p-0.5" role="group" aria-label="View">
          {(["people", "access"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setParam("view", v === "access" ? v : "")}
              className={`rounded-chip px-3 py-1 text-sm ${view === v ? "bg-surface-2 font-semibold text-ink" : "text-ink-soft"}`}
            >
              {v === "people" ? "Users" : "Access"}
            </button>
          ))}
        </div>
      </div>

      {view === "people" ? (
        <People users={shown} onOpen={(u) => panel.open(String(u.id))} />
      ) : (
        <Access users={shown.filter((u) => !u.disabled)} all={users} projects={projects} />
      )}

      <NewUser open={creating} onClose={() => setCreating(false)} />
      <UserPanel
        user={opened}
        users={users}
        projects={projects}
        meId={me?.id}
        onClose={panel.close}
        onResetPassword={setResetting}
      />
      <ResetPassword user={resetting} onClose={() => setResetting(null)} />
    </div>
  );
}

function People({ users, onOpen }: { users: User[]; onOpen: (u: User) => void }) {
  return (
    <div className="overflow-x-auto rounded-card border border-line bg-surface">
      <table className="w-full text-left">
        <thead className="border-b border-line text-xs text-ink-soft uppercase">
          <tr>
            <th className="px-4 py-2.5">Person</th>
            <th className="px-4 py-2.5">Role</th>
            <th className="px-4 py-2.5">Status</th>
            <th className="px-4 py-2.5">Projects</th>
          </tr>
        </thead>
        <tbody>
          {users.length === 0 && (
            <tr>
              <td colSpan={4} className="px-4 py-6 text-center text-ink-soft">
                Nobody matches.
              </td>
            </tr>
          )}
          {users.map((u) => (
            <tr key={u.id} className={`border-b border-line/60 last:border-0 hover:bg-surface-2/60 ${u.disabled ? "opacity-70" : ""}`}>
              <td className="px-4 py-2.5">
                <button
                  type="button"
                  aria-label={`Open ${u.username}`}
                  onClick={() => onOpen(u)}
                  className="text-left hover:underline focus-visible:underline"
                >
                  <span className="block font-medium">{u.username}</span>
                  {u.display_name && <span className="block text-xs text-ink-soft">{u.display_name}</span>}
                </button>
              </td>
              <td className="px-4 py-2.5">{APP_ROLES.find((r) => r.id === u.app_role)?.label}</td>
              <td className="px-4 py-2.5">
                <Status user={u} />
              </td>
              <td className="px-4 py-2.5">
                <div className="flex flex-wrap gap-1">
                  {u.projects.length === 0 && <span className="text-ink-soft">None</span>}
                  {u.projects.map((p) => (
                    <Badge key={p.project_id} title={`${roleLabel(p.role)} in ${p.name}`}>
                      {p.name} · <span className="font-normal">{roleLabel(p.role)}</span>
                    </Badge>
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** People by projects: one role picker per cell. Active people, every project; "No admin" marks a project nobody runs. */
function Access({ users, all, projects }: { users: User[]; all: User[]; projects: ProjectAccess[] }) {
  const access = useProjectAccess(adminCounts(all));
  if (projects.length === 0) return <p className="text-ink-soft">There are no projects yet.</p>;
  return (
    <div className="overflow-x-auto rounded-card border border-line bg-surface">
      <table className="w-full text-left">
        <thead className="border-b border-line text-xs text-ink-soft uppercase">
          <tr>
            <th className="sticky left-0 bg-surface px-4 py-2.5">Person</th>
            {projects.map((p) => (
              <th key={p.id} className="px-3 py-2.5 whitespace-nowrap normal-case">
                {p.name}
                {p.admins === 0 && (
                  <Badge tone="danger" className="ml-1.5">
                    No admin
                  </Badge>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-b border-line/60 last:border-0">
              <td className="sticky left-0 bg-surface px-4 py-2 font-medium">{u.username}</td>
              {projects.map((p) => {
                const role = roleIn(u, p.id);
                return (
                  <td key={p.id} className="px-3 py-2">
                    <select
                      aria-label={`Role of ${u.username} in ${p.name}`}
                      value={role}
                      disabled={access.pending}
                      onChange={(e) => access.change(u, p, e.target.value as MemberRole | "")}
                      className={`${field} ${role ? "" : "text-ink-soft"}`}
                    >
                      <option value="">No access</option>
                      {PROJECT_ROLES.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {access.error && <p className="p-3 text-prio-urgent">{access.error.message}</p>}
      {access.confirm}
    </div>
  );
}

function Credentials({ username, password }: { username: string; password: string }) {
  return (
    <div className="rounded-chip border border-line bg-bg/40 p-3 text-sm">
      <p>
        Username <code className="text-ink select-all">{username}</code>
      </p>
      <p>
        Temporary password <code className="text-ink select-all">{password}</code>
      </p>
      <div className="mt-2 flex flex-col items-start gap-2">
        <CopyButton value={`Username: ${username}\nTemporary password: ${password}`} />
      </div>
      <p className="mt-2 text-ink-soft">
        Pass these on in person: there is no email. They are asked to choose their own password, and to set up an
        authenticator app, at the first sign-in.
      </p>
    </div>
  );
}

function NewUser({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<AppRole>("user");
  const [password, setPassword] = useState(temporaryPassword);
  const [made, setMade] = useState<{ username: string; password: string } | null>(null);
  const create = useInvalidating(api.createUser, ["users"]);
  const close = () => {
    setMade(null);
    setUsername("");
    setPassword(temporaryPassword());
    create.reset();
    onClose();
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate(
      { username: username.trim(), password, app_role: role },
      { onSuccess: () => setMade({ username: username.trim().toLowerCase(), password }) },
    );
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()} title="New user">
      {made ? (
        <div className="flex flex-col gap-4">
          <h2 className="mr-8 text-xl font-bold">User created</h2>
          <Credentials {...made} />
          <div className="flex justify-end">
            <Button onClick={close}>Done</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="mr-8">
            <h2 className="text-xl font-bold">New user</h2>
            <p className="text-ink-soft">No email: you choose a temporary password and pass it on yourself.</p>
          </div>
          <label className="flex flex-col gap-1 text-xs text-ink-soft">
            Username
            <input
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="ana.garcia"
              className={field}
            />
            <span>Lower-case letters, digits, dot, dash or underscore (3 to 40).</span>
          </label>
          <label className="flex flex-col gap-1 text-xs text-ink-soft">
            Role
            <select value={role} onChange={(e) => setRole(e.target.value as AppRole)} className={field}>
              {APP_ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}: {r.hint}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-ink-soft">
            Temporary password
            <input value={password} onChange={(e) => setPassword(e.target.value)} className={`${field} font-mono`} />
          </label>
          {create.error && <p className="text-prio-urgent">{create.error.message}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={!username.trim() || create.isPending}>
              {create.isPending ? "Creating…" : "Create user"}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

function ResetPassword({ user, onClose }: { user: User | null; onClose: () => void }) {
  const [password, setPassword] = useState(temporaryPassword);
  const [done, setDone] = useState<string | null>(null);
  const reset = useInvalidating(({ id, password }: { id: number; password: string }) => api.resetPassword(id, password), ["users"]);
  const close = () => {
    setDone(null);
    setPassword(temporaryPassword());
    reset.reset();
    onClose();
  };
  return (
    <Dialog open={user !== null} onOpenChange={(o) => !o && close()} title="Reset password">
      {user && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            reset.mutate({ id: user.id, password }, { onSuccess: () => setDone(password) });
          }}
          className="flex flex-col gap-4"
        >
          <h2 className="mr-8 text-xl font-bold">Reset the password of {user.username}</h2>
          {done ? (
            <>
              <Credentials username={user.username} password={done} />
              <div className="flex justify-end">
                <Button type="button" onClick={close}>
                  Done
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-ink-soft">
                They are signed out everywhere and must choose a new password at their next sign-in.
              </p>
              <label className="flex flex-col gap-1 text-xs text-ink-soft">
                Temporary password
                <input value={password} onChange={(e) => setPassword(e.target.value)} className={`${field} font-mono`} />
              </label>
              {reset.error && <p className="text-prio-urgent">{reset.error.message}</p>}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={close}>
                  Cancel
                </Button>
                <Button type="submit" disabled={reset.isPending}>
                  {reset.isPending ? "Saving…" : "Reset password"}
                </Button>
              </div>
            </>
          )}
        </form>
      )}
    </Dialog>
  );
}
