import { FolderPlus } from "lucide-react";
import { useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { AnalyticsPage } from "@/features/analytics/AnalyticsPage";
import { ReportPage } from "@/features/analytics/ReportPage";
import { SecurityEvents } from "@/features/admin/SecurityEvents";
import { Users } from "@/features/admin/Users";
import { ChangePassword } from "@/features/auth/ChangePassword";
import { SecuritySettings } from "@/features/auth/SecuritySettings";
import { SessionWarning } from "@/features/auth/SessionWarning";
import { SignIn } from "@/features/auth/SignIn";
import { Board } from "@/features/board/Board";
import { CanvasPage } from "@/features/canvas/CanvasPage";
import { Ideas } from "@/features/ideas/Ideas";
import { MyWork } from "@/features/me/MyWork";
import { PersonalRedirect } from "@/features/me/PersonalRedirect";
import { NewProjectDialog } from "@/features/projects/NewProjectDialog";
import { ProjectIndex, ProjectLayout } from "@/features/projects/ProjectLayout";
import { Sidebar } from "@/features/projects/Sidebar";
import { RoadmapRoute } from "@/features/roadmap/RoadmapRoute";
import { Sessions } from "@/features/sessions/Sessions";
import { Settings } from "@/features/settings/Settings";
import { useMe } from "@/lib/auth";
import { useProjects } from "@/lib/queries";
import { useLiveUpdates } from "@/lib/sse";
import type { Me } from "@/lib/types";


function Home() {
  const { data: projects } = useProjects();
  const me = useMe();
  const [creating, setCreating] = useState(false);
  if (!projects) return null;
  const first = projects.find((p) => !p.personal); // the personal board has its own entry (TT-041)
  if (first) return <Navigate to={`/p/${first.slug}`} replace />;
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
  return <Workspace me={me} />;
}

function Workspace({ me }: { me: Me }) {
  useLiveUpdates();
  return (
    // On a phone the sidebar is a top bar above the page (TT-054).
    <div className="flex h-full max-md:flex-col">
      <SessionWarning me={me} />
      <Sidebar />
      <main className="min-w-0 flex-1 overflow-y-auto max-md:min-h-0">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/p/:slug" element={<ProjectLayout />}>
            <Route index element={<ProjectIndex />} />
            <Route path="b/:board" element={<Board />} />
            <Route path="ideas" element={<Ideas />} />
            <Route path="canvas" element={<CanvasPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="analytics/reports/:runId" element={<ReportPage />} />
            <Route path="roadmap" element={<RoadmapRoute />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="/me" element={<MyWork />} />
          <Route path="/me/personal" element={<PersonalRedirect />} />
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
