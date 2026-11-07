import { Route, Routes } from "react-router-dom";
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
import { Home, MeRedirect } from "@/features/home/Home";
import { PersonalRedirect } from "@/features/me/PersonalRedirect";
import { ProjectIndex, ProjectLayout } from "@/features/projects/ProjectLayout";
import { Sidebar } from "@/features/projects/Sidebar";
import { RoadmapRoute } from "@/features/roadmap/RoadmapRoute";
import { Sessions } from "@/features/sessions/Sessions";
import { Settings } from "@/features/settings/Settings";
import { useMe } from "@/lib/auth";
import { useLiveUpdates } from "@/lib/sse";
import type { Me } from "@/lib/types";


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
          <Route path="/me" element={<MeRedirect />} />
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
