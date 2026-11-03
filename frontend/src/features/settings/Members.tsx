import { Plus, UserMinus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { api } from "@/lib/api";
import { useCandidates, useInvalidating, useMembers } from "@/lib/queries";
import { NoAdminWarning } from "../admin/access";
import type { Board, Member, MemberRole, Project } from "@/lib/types";

const input = "rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";
const ROLES: { id: MemberRole; label: string; hint: string }[] = [
  { id: "admin", label: "Admin", hint: "runs the project, its boards and its members" },
  { id: "editor", label: "Editor", hint: "changes tasks, ideas and comments" },
  { id: "reviewer", label: "Reviewer", hint: "reads everything and comments" },
  { id: "auditor", label: "Auditor", hint: "reads everything, changes nothing" },
];
const BOARD_ROLES = ROLES.filter((r) => r.id !== "admin");

/** Who is in the project, and what each person may do. Only project admins change it. */
export function Members({ project, boards }: { project: Project; boards: Board[] }) {
  const { data: members = [] } = useMembers(project.id);
  const canEdit = project.my_role === "admin";
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<MemberRole>("editor");
  const { data: candidates = [] } = useCandidates(project.id, canEdit);
  const admins = members.filter((m) => m.role === "admin").length;
  // A removal, or a change that leaves the project with no admin (TT-026: allowed after a warning).
  const [asking, setAsking] = useState<{ member: Member; to: MemberRole | "" } | null>(null);
  const leavesNoAdmin = (m: Member, to: MemberRole | "") => m.role === "admin" && to !== "admin" && admins <= 1;
  const keys = ["members", "projects", "access-projects", "boards", "board", "candidates", "users"];
  const add = useInvalidating(() => api.addMember(project.id, { username: username.trim(), role }), keys);
  const change = useInvalidating((d: { userId: number; role: MemberRole }) => api.setMemberRole(project.id, d.userId, d.role), keys);
  const remove = useInvalidating((userId: number) => api.removeMember(project.id, userId), keys);
  const board = useInvalidating(
    (d: { boardId: number; userId: number; role: MemberRole | "" }) =>
      d.role ? api.setBoardRole(d.boardId, d.userId, d.role) : api.clearBoardRole(d.boardId, d.userId),
    keys,
  );
  const error = add.error ?? change.error ?? board.error;

  return (
    <section id="members" className="rounded-card border border-line bg-surface p-5">
      <h2 className="text-lg font-bold">Members</h2>
      <p className="mb-3 text-ink-soft">
        Nobody sees a project they are not a member of. Application auditors read every project without being listed here.
        {!canEdit && " Only project admins can change this list."}
      </p>
      <div className="flex flex-col gap-3">
        {members.map((m: Member) => {
          return (
          <div key={m.user_id} className="rounded-chip border border-line/70 p-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="min-w-32 flex-1 font-medium">{m.username}</span>
              {canEdit ? (
                <select
                  aria-label={`Project role of ${m.username}`}
                  value={m.role}
                  onChange={(e) => {
                    const to = e.target.value as MemberRole;
                    if (leavesNoAdmin(m, to)) setAsking({ member: m, to });
                    else change.mutate({ userId: m.user_id, role: to });
                  }}
                  className={input}
                >
                  {ROLES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="capitalize">{m.role}</span>
              )}
              {canEdit && (
                <Button variant="danger" size="sm" aria-label={`Remove ${m.username}`} onClick={() => setAsking({ member: m, to: "" })}>
                  <UserMinus size={13} /> Remove
                </Button>
              )}
            </div>
            {boards.length > 1 && (
              <details className="mt-2 text-xs text-ink-soft" open={m.boards.length > 0}>
                <summary className="cursor-pointer">Different role on a board</summary>
                <div className="mt-2 flex flex-wrap gap-3">
                  {boards.map((b) => {
                    const own = m.boards.find((x) => x.board_id === b.id)?.role ?? "";
                    return (
                      <label key={b.id} className="flex items-center gap-2">
                        {b.name}
                        <select
                          aria-label={`Role of ${m.username} on ${b.name}`}
                          disabled={!canEdit}
                          value={own}
                          onChange={(e) => board.mutate({ boardId: b.id, userId: m.user_id, role: e.target.value as MemberRole | "" })}
                          className={input}
                        >
                          <option value="">Same as the project</option>
                          {BOARD_ROLES.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    );
                  })}
                </div>
              </details>
            )}
          </div>
          );
        })}
        {canEdit && (
          <form
            className="flex flex-wrap items-end gap-2 rounded-chip bg-surface-2 p-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (username.trim()) add.mutate(undefined, { onSuccess: () => setUsername("") });
            }}
          >
            <label className="flex flex-col gap-1 text-xs text-ink-soft">
              Person
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                list={`candidates-${project.id}`}
                placeholder={candidates.length ? "Pick or type a username" : "Nobody left to add"}
                autoComplete="off"
                className={input}
              />
              <datalist id={`candidates-${project.id}`}>
                {candidates.map((c) => (
                  <option key={c.id} value={c.username}>
                    {c.display_name || c.username}
                  </option>
                ))}
              </datalist>
            </label>
            <label className="flex flex-col gap-1 text-xs text-ink-soft">
              Role
              <select value={role} onChange={(e) => setRole(e.target.value as MemberRole)} className={input}>
                {ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}: {r.hint}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit" disabled={!username.trim() || add.isPending}>
              <Plus size={14} /> Add member
            </Button>
          </form>
        )}
        {error && <p className="text-prio-urgent">{error.message}</p>}
      </div>
      <ConfirmDialog
        open={asking !== null}
        onClose={() => {
          setAsking(null);
          remove.reset();
          change.reset();
        }}
        title={
          asking?.to
            ? `Make ${asking.member.username} ${ROLES.find((r) => r.id === asking.to)?.label} in ${project.name}?`
            : `Remove ${asking?.member.username ?? ""} from ${project.name}?`
        }
        confirmLabel={asking?.to ? "Change role" : "Remove from project"}
        pendingLabel={asking?.to ? "Saving…" : "Removing…"}
        pending={remove.isPending || change.isPending}
        error={remove.error ?? change.error}
        onConfirm={() => {
          if (!asking) return;
          const done = { onSuccess: () => setAsking(null) };
          if (asking.to) change.mutate({ userId: asking.member.user_id, role: asking.to }, done);
          else remove.mutate(asking.member.user_id, done);
        }}
      >
        {!asking?.to && (
          <p>
            They lose access to this project and any role of their own on its boards. Their tasks, comments and
            history stay.
          </p>
        )}
        {asking && leavesNoAdmin(asking.member, asking.to) && <NoAdminWarning project={project.name} />}
      </ConfirmDialog>
    </section>
  );
}
