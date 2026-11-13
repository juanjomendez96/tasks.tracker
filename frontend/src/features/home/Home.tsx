import { Lightbulb, Plus } from "lucide-react";
import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { useHome, useInvalidating, useMyWork, useProjects } from "@/lib/queries";
import { DraftNotes } from "../board/DraftParts";
import { useDraftText } from "../board/useDraft";
import { NewIdeaDialog } from "../ideas/NewIdeaDialog";
import { Attention } from "./Attention";
import { IdeasAndClaude } from "./IdeasAndClaude";
import { MyNumbers } from "./MyNumbers";
import { AFFECTED, MyTasks } from "./MyTasks";
import { ProjectCards } from "./ProjectCards";
import { RecentActivity } from "./RecentActivity";

function greeting(now = new Date()) {
  const hour = now.getHours();
  return hour < 5 ? "Good evening" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}
const today = () => new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

/** A title is all a personal task needs; everything else is set in its dialog afterwards. */
function NewPersonalTask({ projectId }: { projectId: number | undefined }) {
  const [open, setOpen] = useState(false);
  const { text: title, setText: setTitle, field, discard } = useDraftText("new:task"); // a draft until it is added (TT-072)
  const add = useInvalidating((d: { project_id: number; title: string }) => api.createTask(d), AFFECTED);
  return (
    <>
      <Button variant="outline" size="sm" disabled={!projectId} onClick={() => setOpen(true)}>
        <Plus size={13} /> New personal task
      </Button>
      <Dialog open={open} onOpenChange={setOpen} title="New personal task">
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim() || !projectId) return;
            add.mutate(
              { project_id: projectId, title: title.trim() },
              {
                onSuccess: () => {
                  setTitle("");
                  setOpen(false);
                },
              },
            );
          }}
        >
          <h2 className="font-display text-lg font-bold">New personal task</h2>
          <input
            autoFocus
            aria-label="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What do you need to do?"
            className="w-full rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent"
          />
          <DraftNotes field={field} saved="" />
          <p className="text-xs text-ink-soft">It goes on your personal board, which only you can see.</p>
          {add.error && <p className="text-sm text-prio-urgent">{add.error.message}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            {field.has && (
              <Button type="button" variant="ghost" className="text-ink max-md:h-11" onClick={discard}>
                Discard draft
              </Button>
            )}
            <Button type="submit" className="max-md:h-11" disabled={!title.trim() || add.isPending}>
              Add task
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

/** `/` (TT-064, TT-066, TT-068): what needs me now, then my tasks, then my numbers, ideas and activity,
 * and my projects. The layout is fixed: a strip across the top, My tasks with the cards under it as the
 * main column and My projects in a side column (at most 360px) from 1100px up; one column below that,
 * in the same order. */
export function Home() {
  const { data, error } = useHome();
  const me = useMe();
  const { data: work } = useMyWork("open");
  const { data: projects = [] } = useProjects();
  const [ideaOpen, setIdeaOpen] = useState(false);
  const navigate = useNavigate();
  return (
    <div className="relative flex h-full flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-[90rem] flex-col gap-4 px-6 pt-5 pb-10 max-md:px-3 max-md:pt-3">
        <header className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <div className="mr-auto flex min-w-0 flex-col">
            <h1 className="font-display text-2xl font-bold max-md:text-xl">
              {greeting()}
              {me ? `, ${me.username}` : ""}
            </h1>
            <p className="text-sm text-ink-soft">{today()}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <NewPersonalTask projectId={work?.personal.id} />
            <Button size="sm" disabled={projects.length === 0} onClick={() => setIdeaOpen(true)}>
              <Lightbulb size={13} /> New idea
            </Button>
          </div>
          {error && <p className="w-full text-prio-urgent">Couldn't load Home: {String(error)}</p>}
        </header>
        <Attention highlights={data?.highlights} />
        <div className="grid grid-cols-1 items-start gap-4 min-[1100px]:grid-cols-[minmax(0,1fr)_minmax(0,22.5rem)] min-[1100px]:gap-x-6">
          <div className="flex min-w-0 flex-col gap-4">
            <MyTasks highlights={data?.highlights} />
            {/* The cards under My tasks (TT-068, D2): two columns only where the main column itself is wide. */}
            <div className="@container">
              <div className="grid grid-cols-1 gap-4 min-[1100px]:@[40rem]:grid-cols-2">
                <MyNumbers numbers={data?.numbers} />
                <IdeasAndClaude block={data?.ideas_and_claude} />
                <RecentActivity data={data} className="col-span-full" />
              </div>
            </div>
          </div>
          <aside aria-label="At a glance" className="flex min-w-0 flex-col">
            <ProjectCards projects={data?.projects} />
          </aside>
        </div>
      </div>
      <NewIdeaDialog
        open={ideaOpen}
        projects={projects}
        onClose={() => setIdeaOpen(false)}
        onCreated={(idea) => {
          setIdeaOpen(false);
          navigate(`/ideas?idea=${idea.id}`);
        }}
      />
    </div>
  );
}

/** My work became Home (D5): old links keep their query (`?task=`, grouping, status). */
export function MeRedirect() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: "/", search }} replace />;
}
