import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { useInvalidating, useMembers, useProjects } from "@/lib/queries";
import type { MemberRole, Project, User } from "@/lib/types";

const field = "rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";
const ROLES: { id: MemberRole; label: string }[] = [
  { id: "admin", label: "Admin" },
  { id: "editor", label: "Editor" },
  { id: "reviewer", label: "Reviewer" },
  { id: "auditor", label: "Auditor" },
];
const KEYS = ["members", "projects", "boards", "board"];

/** One user's role in every project the signed-in admin runs: the same members API as Settings. */
export function ProjectAccess({ user, onClose }: { user: User | null; onClose: () => void }) {
  const { data: projects = [] } = useProjects();
  const mine = projects.filter((p) => p.my_role === "admin");
  return (
    <Dialog open={user !== null} onOpenChange={(o) => !o && onClose()} title={`Projects of ${user?.username ?? ""}`}>
      {user && (
        <div className="flex flex-col gap-4">
          <div className="mr-8">
            <h2 className="text-xl font-bold">Projects of {user.username}</h2>
            <p className="text-ink-soft">
              Choose their role in each project; "No access" hides the project from them. Only projects you administer are
              listed. Roles on single boards are set in the project's settings.
            </p>
          </div>
          {mine.length === 0 && <p className="text-ink-soft">You do not administer any project yet.</p>}
          <ul className="flex flex-col divide-y divide-line/60">
            {mine.map((p) => (
              <ProjectRow key={p.id} project={p} user={user} />
            ))}
          </ul>
        </div>
      )}
    </Dialog>
  );
}

function ProjectRow({ project, user }: { project: Project; user: User }) {
  const { data: members, isLoading } = useMembers(project.id);
  const current = members?.find((m) => m.user_id === user.id)?.role ?? "";
  const change = useInvalidating((role: MemberRole | "") => {
    if (!role) return api.removeMember(project.id, user.id);
    if (!current) return api.addMember(project.id, { username: user.username, role }).then(() => undefined);
    return api.setMemberRole(project.id, user.id, role);
  }, KEYS);
  return (
    <li className="flex flex-col gap-1 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-medium">{project.name}</span>
        <select
          aria-label={`Role of ${user.username} in ${project.name}`}
          value={current}
          disabled={isLoading || change.isPending}
          onChange={(e) => change.mutate(e.target.value as MemberRole | "")}
          className={field}
        >
          <option value="">No access</option>
          {ROLES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
      </div>
      {change.error && <p className="text-prio-urgent">{change.error.message}</p>}
    </li>
  );
}
