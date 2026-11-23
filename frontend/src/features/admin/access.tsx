import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { api } from "@/lib/api";
import { useInvalidating } from "@/lib/queries";
import type { MemberRole, User } from "@/lib/types";

export const PROJECT_ROLES: { id: MemberRole; label: string; hint: string }[] = [
  { id: "admin", label: "Admin", hint: "runs the project, its boards and its members" },
  { id: "editor", label: "Editor", hint: "changes tasks, ideas and comments" },
  { id: "reviewer", label: "Reviewer", hint: "reads everything and comments" },
  { id: "auditor", label: "Auditor", hint: "reads everything, changes nothing" },
];
export const roleLabel = (role: MemberRole) => PROJECT_ROLES.find((r) => r.id === role)?.label ?? role;

/** Said before a change that leaves a project with no project admin (TT-026: allowed, but said). */
export function NoAdminWarning({ project }: { project: string }) {
  return (
    <p className="font-medium text-prio-high">
      {project} will have no project admin. Application admins can still manage its access from the Administration page.
    </p>
  );
}
export const field = "rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";

const KEYS = ["users", "members", "candidates", "projects", "access-projects", "boards", "board"];
type Project = { id: number; name: string };

/** How many project admins each project has, from the users list (only for display; the server decides). */
export function adminCounts(users: User[]) {
  const counts = new Map<number, number>();
  for (const u of users)
    for (const p of u.projects) if (p.role === "admin") counts.set(p.project_id, (counts.get(p.project_id) ?? 0) + 1);
  return counts;
}

export function roleIn(user: User, projectId: number): MemberRole | "" {
  return user.projects.find((p) => p.project_id === projectId)?.role ?? "";
}

/**
 * Grant, change or (after a confirmation) remove a person's role in a project, with the existing members API.
 * `change(...)` asks first for a removal, and for any change that leaves the project with no admin (`admins`:
 * project admins per project id); render `confirm` once in the component.
 */
export function useProjectAccess(admins: Map<number, number>) {
  const [asking, setAsking] = useState<{ user: User; project: Project; to: MemberRole | "" } | null>(null);
  const mutate = useInvalidating(
    ({ user, project, from, to }: { user: User; project: Project; from: MemberRole | ""; to: MemberRole | "" }) => {
      if (!to) return api.removeMember(project.id, user.id);
      if (!from) return api.addMember(project.id, { username: user.username, role: to }).then(() => undefined);
      return api.setMemberRole(project.id, user.id, to);
    },
    KEYS,
  );
  const change = (user: User, project: Project, to: MemberRole | "") => {
    const from = roleIn(user, project.id);
    if (from === to) return;
    if (!to || leavesNoAdmin(user, project, to)) setAsking({ user, project, to });
    else mutate.mutate({ user, project, from, to });
  };
  const leavesNoAdmin = (user: User, project: Project, to: MemberRole | "") =>
    roleIn(user, project.id) === "admin" && to !== "admin" && (admins.get(project.id) ?? 0) <= 1;
  const confirm = (
    <ConfirmDialog
      open={asking !== null}
      onClose={() => {
        setAsking(null);
        mutate.reset();
      }}
      title={
        !asking
          ? ""
          : asking.to
            ? `Make ${asking.user.username} ${roleLabel(asking.to)} in ${asking.project.name}?`
            : `Remove ${asking.user.username} from ${asking.project.name}?`
      }
      confirmLabel={asking?.to ? "Change role" : "Remove from project"}
      pendingLabel={asking?.to ? "Saving…" : "Removing…"}
      pending={mutate.isPending}
      error={mutate.error}
      onConfirm={() =>
        asking &&
        mutate.mutate(
          { user: asking.user, project: asking.project, from: roleIn(asking.user, asking.project.id), to: asking.to },
          { onSuccess: () => setAsking(null) },
        )
      }
    >
      {!asking?.to && (
        <p>
          They lose access to this project and any role of their own on its boards. Their tasks, comments and history
          stay.
        </p>
      )}
      {asking && leavesNoAdmin(asking.user, asking.project, asking.to) && <NoAdminWarning project={asking.project.name} />}
    </ConfirmDialog>
  );
  return { change, confirm, error: asking ? null : mutate.error, pending: mutate.isPending };
}
