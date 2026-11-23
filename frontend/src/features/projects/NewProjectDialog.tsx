import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { SWATCHES } from "@/lib/color";
import { useMe } from "@/lib/auth";
import { useInvalidating } from "@/lib/queries";

const field = "w-full rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";
// Same rule as the backend's slugify, so the address preview matches what gets created.
const slugify = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export function NewProjectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const me = useMe();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(SWATCHES[0]);
  const [firstAdmin, setFirstAdmin] = useState(me?.username ?? "");
  const create = useInvalidating(api.createProject, ["projects", "access-projects", "boards"]);
  const { reset } = create;

  useEffect(() => {
    if (!open) return;
    setName("");
    setDescription("");
    setColor(SWATCHES[0]);
    setFirstAdmin(me?.username ?? "");
    reset();
  }, [open, reset, me?.username]);

  const slug = slugify(name);
  const submit = () => {
    if (!slug) return;
    create.mutate(
      { name: name.trim(), description: description.trim() || undefined, color, first_admin_username: firstAdmin.trim() || undefined },
      {
        onSuccess: (project) => {
          onClose();
          // Without a role in it (no admin, or someone else) the project is managed from the Administration page.
          navigate(project.my_role ? `/p/${project.slug}` : "/admin/users");
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="New project">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="mr-8">
          <h2 className="text-xl font-bold">New project</h2>
          <p className="text-ink-soft">
            A project holds boards, tasks and ideas. It starts with one board (Backlog to Done); add more
            boards and custom fields later in its settings.
          </p>
        </div>

        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          Name
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={200}
            placeholder="Portfolio site, Spanish lessons, Side project…"
            className={field}
          />
          {slug && (
            <span>
              Address: <code className="text-ink">/p/{slug}</code>
            </span>
          )}
        </label>

        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          <span>
            First project admin <span className="opacity-70">(optional)</span>
          </span>
          <input
            value={firstAdmin}
            onChange={(e) => setFirstAdmin(e.target.value)}
            placeholder="username, or empty for no admin yet"
            className={field}
          />
          <span>Runs the project and adds its other members. It can be you, or empty: give people access later from the Administration page.</span>
        </label>

        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          Description <span className="opacity-70">(optional)</span>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What is this project for?"
            className={field}
          />
        </label>

        <div className="flex flex-col gap-1.5 text-xs text-ink-soft">
          Accent colour
          <ColorPicker label="Accent colour" value={color} onChange={setColor} />
          <span
            className="mt-1 inline-flex w-fit items-center gap-2 rounded-chip border border-line px-2.5 py-1 text-sm text-ink"
            aria-hidden
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
            {name.trim() || "Your project"}
          </span>
        </div>

        {create.error && <p className="text-prio-urgent">{create.error.message}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!slug || create.isPending}>
            {create.isPending ? "Creating…" : "Create project"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
