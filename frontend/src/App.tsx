import { FolderPlus } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { AnalyticsPage } from "@/features/analytics/AnalyticsPage";
import { SecurityEvents } from "@/features/admin/SecurityEvents";
import { Users } from "@/features/admin/Users";
import { ChangePassword } from "@/features/auth/ChangePassword";
import { SecuritySettings } from "@/features/auth/SecuritySettings";
import { SignIn } from "@/features/auth/SignIn";
import { Board } from "@/features/board/Board";
import { CanvasPage } from "@/features/canvas/CanvasPage";
import { Ideas } from "@/features/ideas/Ideas";
import { NewProjectDialog } from "@/features/projects/NewProjectDialog";
import { ProjectIndex, ProjectLayout } from "@/features/projects/ProjectLayout";
import { Sidebar } from "@/features/projects/Sidebar";
import { Sessions } from "@/features/sessions/Sessions";
import { Settings } from "@/features/settings/Settings";
import { useMe } from "@/lib/auth";
import { useProjects } from "@/lib/queries";
import { useLiveUpdates } from "@/lib/sse";

// ECharts is large: the roadmap loads when it is first opened.
const RoadmapPage = lazy(() => import("@/features/roadmap/RoadmapPage").then((m) => ({ default: m.RoadmapPage })));

function Home() {
  const { data: projects } = useProjects();
  const me = useMe();
  const [creating, setCreating] = useState(false);
  if (!projects) return null;
  if (projects[0]) return <Navigate to={`/p/${projects[0].slug}`} replace />;
  if (me?.app_role !== "admin")
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-24 text-center">
        <FolderPlus size={32} className="text-ink-soft" />
        <h1 className="text-2xl font-bold">No projects yet</h1>
        <p className="text-ink-soft">
          You are not a member of any project. Ask an administrator to add you to one.
        </p>
      </div>
    );
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-24 text-center">
      <FolderPlus size={32} className="text-ink-soft" />
      <h1 className="text-2xl font-bold">No projects yet</h1>
      <p className="text-ink-soft">
        A project groups the boards, tasks and ideas for one thing you are working on. Create your first
        one to start tracking.
      </p>
      <Button onClick={() => setCreating(true)}>Create a project</Button>
      <NewProjectDialog open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

export default function App() {
  const me = useMe();
  if (me === undefined) return null; // finding out whether we are signed in
  if (me === null) return <SignIn />;
  if (me.must_change_password) return <ChangePassword me={me} />;
  return <Workspace />;
}

function Workspace() {
  useLiveUpdates();
  return (
    <div className="flex h-full">
      <Sidebar />
      <main className="min-w-0 flex-1 overflow-y-auto">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/p/:slug" element={<ProjectLayout />}>
            <Route index element={<ProjectIndex />} />
            <Route path="b/:board" element={<Board />} />
            <Route path="ideas" element={<Ideas />} />
            <Route path="canvas" element={<CanvasPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route
              path="roadmap"
              element={
                <Suspense fallback={<p className="p-8 text-ink-soft">Loading…</p>}>
                  <RoadmapPage />
                </Suspense>
              }
            />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="/ideas" element={<Ideas />} />
          <Route path="/sessions" element={<Sessions />} />
          <Route path="/settings/security" element={<SecuritySettings />} />
          <Route path="/admin/users" element={<Users />} />
          <Route path="/admin/security-events" element={<SecurityEvents />} />
        </Routes>
      </main>
    </div>
  );
}
