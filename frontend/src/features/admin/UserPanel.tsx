import { KeyRound, RotateCcw, UserCheck, UserMinus, UserX } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { useInvalidating } from "@/lib/queries";
import type { AppRole, MemberRole, Project, User } from "@/lib/types";
import { ONLY_ADMIN, PROJECT_ROLES, adminCounts, field, roleLabel, useProjectAccess } from "./access";

export const APP_ROLES: { id: AppRole; label: string; hint: string }[] = [
  { id: "admin", label: "Admin", hint: "creates projects and manages accounts" },
  { id: "user", label: "User", hint: "works in the projects they are a member of" },
  { id: "auditor", label: "Auditor", hint: "reads every project, changes nothing" },
];
const USER_KEYS = ["users", "members", "candidates", "projects"];

/** The status badges of an account, shared by the list and the panel. */
export function Status({ user }: { user: User }) {
  const quiet = !user.disabled && !user.locked && !user.must_change_password && user.mfa_enrolled;
  return (
    <div className="flex flex-wrap gap-1">
      {user.removed ? <Badge tone="danger">Removed</Badge> : user.disabled && <Badge>Disabled</Badge>}
      {user.locked && <Badge>Locked</Badge>}
      {user.must_change_password && <Badge>Must change password</Badge>}
      {!user.mfa_enrolled && <Badge>No authenticator yet</Badge>}
      {quiet && <span className="text-ink-soft">Active</span>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border-t border-line/70 pt-4">
      <h3 className="text-xs font-semibold tracking-wide text-ink-soft uppercase">{title}</h3>
      {children}
    </section>
  );
}

/** Everything about one account: its role and status, its projects, and taking it out of the application. */
export function UserPanel({
  user,
  users,
  projects,
  meId,
  onClose,
  onResetPassword,
}: {
  user: User | null;
  users: User[];
  projects: Project[]; // the projects the signed-in admin administers
  meId: number | undefined;
  onClose: () => void;
  onResetPassword: (user: User) => void;
}) {
  return (
    <Dialog open={user !== null} onOpenChange={(o) => !o && onClose()} title={user?.username ?? ""} wide>
      {user && (
        <PanelBody user={user} users={users} projects={projects} meId={meId} onResetPassword={onResetPassword} />
      )}
    </Dialog>
  );
}

function PanelBody({
  user,
  users,
  projects,
  meId,
  onResetPassword,
}: {
  user: User;
  users: User[];
  projects: Project[];
  meId: number | undefined;
  onResetPassword: (user: User) => void;
}) {
  const self = user.id === meId;
  const enabledAdmins = users.filter((u) => u.app_role === "admin" && !u.disabled).length;
  const lastAdmin = user.app_role === "admin" && !user.disabled && enabledAdmins <= 1;
  const admins = adminCounts(users);
  const mine = new Set(projects.map((p) => p.id));
  const access = useProjectAccess();
  const update = useInvalidating((data: { app_role?: AppRole; disabled?: boolean }) => api.updateUser(user.id, data), USER_KEYS);
  const resetMfa = useInvalidating(() => api.resetMfa(user.id), USER_KEYS);
  const remove = useInvalidating(() => api.removeUser(user.id), USER_KEYS);
  const [askMfa, setAskMfa] = useState(false);
  const [askRemove, setAskRemove] = useState(false);

  const disableBlocked = !user.disabled && (self || lastAdmin);
  const disableReason = self
    ? "You cannot disable your own account."
    : lastAdmin
      ? "The last enabled application admin cannot be disabled."
      : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="mr-8 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold">{user.username}</h2>
          {user.display_name && <p className="text-ink-soft">{user.display_name}</p>}
        </div>
        <Status user={user} />
      </div>

      <Section title="Account">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm">
            <span className="text-ink-soft">Application role</span>
            <select
              aria-label={`Role of ${user.username}`}
              value={user.app_role}
              onChange={(e) => update.mutate({ app_role: e.target.value as AppRole })}
              className={field}
            >
              {APP_ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-1">
          <Button size="sm" variant="ghost" onClick={() => onResetPassword(user)}>
            <KeyRound size={13} /> Reset password
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setAskMfa(true)}>
            <RotateCcw size={13} /> Reset authenticator
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={disableBlocked}
            onClick={() => update.mutate({ disabled: !user.disabled })}
          >
            {user.disabled ? <UserCheck size={13} /> : <UserX size={13} />}
            {user.disabled ? "Enable" : "Disable"}
          </Button>
        </div>
        {disableBlocked && disableReason && <p className="text-sm text-ink-soft">{disableReason}</p>}
        {user.disabled && !user.removed && (
          <p className="text-sm text-ink-soft">Disabled: signed out and their tokens revoked. Enable gives everything back.</p>
        )}
        {update.error && <p className="text-prio-urgent">{update.error.message}</p>}
      </Section>

      <Section title="Projects">
        {user.projects.length === 0 && <p className="text-ink-soft">Not a member of any project you can see.</p>}
        <ul className="flex flex-col divide-y divide-line/60">
          {user.projects.map((p) => {
            const project = { id: p.project_id, name: p.name };
            const onlyAdmin = p.role === "admin" && (admins.get(p.project_id) ?? 0) <= 1;
            return (
              <li key={p.project_id} className="flex flex-wrap items-center gap-2 py-2">
                <span className="min-w-40 flex-1 font-medium">{p.name}</span>
                {mine.has(p.project_id) ? (
                  <>
                    {onlyAdmin && <span className="text-xs text-ink-soft">{ONLY_ADMIN}</span>}
                    <select
                      aria-label={`Role of ${user.username} in ${p.name}`}
                      value={p.role}
                      disabled={onlyAdmin || access.pending}
                      onChange={(e) => access.change(user, project, e.target.value as MemberRole)}
                      className={field}
                    >
                      {PROJECT_ROLES.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={onlyAdmin}
                      aria-label={`Remove ${user.username} from ${p.name}`}
                      onClick={() => access.change(user, project, "")}
                    >
                      <UserMinus size={13} /> Remove
                    </Button>
                  </>
                ) : (
                  <span className="text-ink-soft">{roleLabel(p.role)}</span>
                )}
              </li>
            );
          })}
        </ul>
        {access.error && <p className="text-prio-urgent">{access.error.message}</p>}
        <AddToProjects user={user} projects={projects.filter((p) => !user.projects.some((m) => m.project_id === p.id))} />
      </Section>

      <Section title="Remove from the application">
        {self ? (
          <p className="text-sm text-ink-soft">You cannot remove your own account.</p>
        ) : user.removed ? (
          <p className="text-sm text-ink-soft">Removed: a member of no project. Enable brings the account back without projects.</p>
        ) : !user.disabled ? (
          <p className="text-sm text-ink-soft">Disable the account first, then you can remove it from the application.</p>
        ) : (
          <div>
            <Button size="sm" variant="danger" onClick={() => setAskRemove(true)}>
              <UserMinus size={13} /> Remove from the application
            </Button>
          </div>
        )}
      </Section>

      {access.confirm}
      <ConfirmDialog
        open={askMfa}
        onClose={() => setAskMfa(false)}
        title={`Reset the authenticator of ${user.username}?`}
        confirmLabel="Reset authenticator"
        pendingLabel="Resetting…"
        pending={resetMfa.isPending}
        error={resetMfa.error}
        onConfirm={() => resetMfa.mutate(undefined, { onSuccess: () => setAskMfa(false) })}
      >
        <p>
          Their authenticator and recovery codes are removed and they are signed out. At their next sign-in they set up a
          new authenticator from a fresh QR code.
        </p>
      </ConfirmDialog>
      <ConfirmDialog
        open={askRemove}
        onClose={() => {
          setAskRemove(false);
          remove.reset();
        }}
        title={`Remove ${user.username} from the application?`}
        confirmLabel="Remove"
        pendingLabel="Removing…"
        pending={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate(undefined, { onSuccess: () => setAskRemove(false) })}
      >
        <p>
          {user.username} leaves every project and board. The account stays disabled, and their tasks, comments and
          history keep their name.
        </p>
        <p>Enabling the account later gives no project back: you grant access again.</p>
      </ConfirmDialog>
    </div>
  );
}

function AddToProjects({ user, projects }: { user: User; projects: Project[] }) {
  const [picked, setPicked] = useState<number[]>([]);
  const [role, setRole] = useState<MemberRole>("editor");
  const [failed, setFailed] = useState<string[]>([]);
  const add = useInvalidating(async () => {
    const errors: string[] = [];
    for (const p of projects.filter((x) => picked.includes(x.id))) {
      try {
        await api.addMember(p.id, { username: user.username, role });
      } catch (e) {
        errors.push(`${p.name}: ${(e as Error).message}`);
      }
    }
    return errors;
  }, USER_KEYS.concat(["boards", "board"]));
  if (projects.length === 0) return null;
  return (
    <fieldset className="mt-1 flex flex-col gap-2 rounded-chip bg-surface-2 p-3">
      <legend className="sr-only">Add to projects</legend>
      <p className="text-sm font-medium" aria-hidden>
        Add to projects
      </p>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {projects.map((p) => (
          <label key={p.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={picked.includes(p.id)}
              onChange={(e) => setPicked((now) => (e.target.checked ? [...now, p.id] : now.filter((id) => id !== p.id)))}
            />
            {p.name}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Role for the new projects"
          value={role}
          onChange={(e) => setRole(e.target.value as MemberRole)}
          className={field}
        >
          {PROJECT_ROLES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}: {r.hint}
            </option>
          ))}
        </select>
        <Button
          size="sm"
          disabled={picked.length === 0 || add.isPending}
          onClick={() =>
            add.mutate(undefined, {
              onSuccess: (errors) => {
                setFailed(errors);
                setPicked([]);
              },
            })
          }
        >
          {add.isPending ? "Adding…" : `Add to ${picked.length} project${picked.length === 1 ? "" : "s"}`}
        </Button>
      </div>
      {failed.length > 0 && (
        <ul className="text-sm text-prio-urgent">
          {failed.map((f) => (
            <li key={f}>Could not add to {f}</li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
