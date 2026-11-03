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
export const ONLY_ADMIN = "Only admin of this project";
export const field = "rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";

const KEYS = ["users", "members", "candidates", "projects", "boards", "board"];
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
 * `change(...)` with an empty role asks first; render `confirm` once in the component.
 */
export function useProjectAccess() {
  const [asking, setAsking] = useState<{ user: User; project: Project } | null>(null);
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
    if (!to) setAsking({ user, project });
    else mutate.mutate({ user, project, from, to });
  };
  const confirm = (
    <ConfirmDialog
      open={asking !== null}
      onClose={() => {
        setAsking(null);
        mutate.reset();
      }}
      title={asking ? `Remove ${asking.user.username} from ${asking.project.name}?` : ""}
      confirmLabel="Remove from project"
      pendingLabel="Removing…"
      pending={mutate.isPending}
      error={mutate.error}
      onConfirm={() =>
        asking &&
        mutate.mutate(
          { user: asking.user, project: asking.project, from: roleIn(asking.user, asking.project.id), to: "" },
          { onSuccess: () => setAsking(null) },
        )
      }
    >
      <p>
        They lose access to this project and any role of their own on its boards. Their tasks, comments and history
        stay.
      </p>
    </ConfirmDialog>
  );
  return { change, confirm, error: asking ? null : mutate.error, pending: mutate.isPending };
}
