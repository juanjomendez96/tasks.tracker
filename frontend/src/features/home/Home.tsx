import { House } from "lucide-react";
import { Navigate, useLocation } from "react-router-dom";
import { useHome } from "@/lib/queries";
import { ProjectCards } from "./ProjectCards";
import { RecentActivity } from "./RecentActivity";
import { ToDo } from "./ToDo";

/** `/` (TT-064): all of my work at a glance. The layout is fixed (D3): To do, then My projects and
 * Recent activity, beside it on wide screens and below it otherwise (one column on a phone). */
export function Home() {
  const { data, error } = useHome();
  return (
    <div className="relative flex h-full flex-col overflow-y-auto">
      <header className="px-6 pt-5 pb-3 max-md:px-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <House size={22} /> Home
        </h1>
        {error && <p className="text-prio-urgent">Couldn't load Home: {String(error)}</p>}
      </header>
      <div className="grid grid-cols-1 items-start gap-4 px-6 pb-10 max-md:px-3 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <ToDo highlights={data?.highlights} />
        <div className="flex min-w-0 flex-col gap-4">
          <ProjectCards projects={data?.projects} />
          <RecentActivity data={data} />
        </div>
      </div>
    </div>
  );
}

/** My work became Home (D5): old links keep their query (`?task=`, grouping, status). */
export function MeRedirect() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: "/", search }} replace />;
}
