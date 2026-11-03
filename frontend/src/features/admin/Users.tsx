import { FolderKey, KeyRound, Plus, RotateCcw, UserCheck, UserX } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Navigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { useInvalidating, useUsers } from "@/lib/queries";
import type { AppRole, User } from "@/lib/types";
import { ProjectAccess } from "./ProjectAccess";

const field = "rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";
const ROLES: { id: AppRole; label: string; hint: string }[] = [
  { id: "admin", label: "Admin", hint: "creates projects and manages accounts" },
  { id: "user", label: "User", hint: "works in the projects they are a member of" },
  { id: "auditor", label: "Auditor", hint: "reads every project, changes nothing" },
];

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
  const { data: users = [] } = useUsers();
  const [creating, setCreating] = useState(false);
  const [resetting, setResetting] = useState<User | null>(null);
  const [mfaFor, setMfaFor] = useState<User | null>(null);
  const [accessFor, setAccessFor] = useState<User | null>(null);
  const update = useInvalidating(({ id, ...data }: { id: number; app_role?: AppRole; disabled?: boolean }) => api.updateUser(id, data), ["users"]);
  const resetMfa = useInvalidating((id: number) => api.resetMfa(id), ["users"]);

  if (me && me.app_role !== "admin") return <Navigate to="/" replace />;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5 px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold">Users</h1>
          <p className="text-ink-soft">
            Accounts are created here, there is no sign-up. Accounts are disabled, never deleted, so the history keeps
            its names.
          </p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus size={14} /> New user
        </Button>
      </div>

      <div className="overflow-x-auto rounded-card border border-line bg-surface">
        <table className="w-full text-left">
          <thead className="border-b border-line text-xs text-ink-soft uppercase">
            <tr>
              <th className="px-4 py-2.5">Username</th>
              <th className="px-4 py-2.5">Role</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-line/60 last:border-0">
                <td className="px-4 py-2.5 font-medium">{u.username}</td>
                <td className="px-4 py-2.5">
                  <select
                    aria-label={`Role of ${u.username}`}
                    value={u.app_role}
                    onChange={(e) => update.mutate({ id: u.id, app_role: e.target.value as AppRole })}
                    className={field}
                  >
                    {ROLES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex flex-wrap gap-1">
                    {u.disabled && <Badge>Disabled</Badge>}
                    {u.locked && <Badge>Locked</Badge>}
                    {u.must_change_password && <Badge>Must change password</Badge>}
                    {!u.mfa_enrolled && <Badge>No authenticator yet</Badge>}
                    {!u.disabled && !u.locked && !u.must_change_password && u.mfa_enrolled && (
                      <span className="text-ink-soft">Active</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-2.5 whitespace-nowrap">
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="ghost" onClick={() => setAccessFor(u)} aria-label={`Projects of ${u.username}`}>
                      <FolderKey size={13} /> Projects
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setResetting(u)} aria-label={`Reset password of ${u.username}`}>
                      <KeyRound size={13} /> Reset password
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setMfaFor(u)} aria-label={`Reset authenticator of ${u.username}`}>
                      <RotateCcw size={13} /> Reset authenticator
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => update.mutate({ id: u.id, disabled: !u.disabled })}
                      aria-label={`${u.disabled ? "Enable" : "Disable"} ${u.username}`}
                    >
                      {u.disabled ? <UserCheck size={13} /> : <UserX size={13} />}
                      {u.disabled ? "Enable" : "Disable"}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {update.error && <p className="text-prio-urgent">{update.error.message}</p>}

      <NewUser open={creating} onClose={() => setCreating(false)} />
      <ResetPassword user={resetting} onClose={() => setResetting(null)} />
      <ProjectAccess user={accessFor} onClose={() => setAccessFor(null)} />
      <ConfirmDialog
        open={mfaFor !== null}
        onClose={() => setMfaFor(null)}
        title={`Reset the authenticator of ${mfaFor?.username ?? ""}?`}
        confirmLabel="Reset authenticator"
        pendingLabel="Resetting…"
        pending={resetMfa.isPending}
        error={resetMfa.error}
        onConfirm={() => mfaFor && resetMfa.mutate(mfaFor.id, { onSuccess: () => setMfaFor(null) })}
      >
        <p>
          Their authenticator and recovery codes are removed and they are signed out. At their next sign-in they set up a
          new authenticator from a fresh QR code.
        </p>
      </ConfirmDialog>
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
              {ROLES.map((r) => (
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
