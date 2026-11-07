import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";

/** /me/personal: my personal project, made on first use (TT-041), then its board. */
export function PersonalRedirect() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    let live = true;
    api
      .personalProject()
      .then(async (project) => {
        // The project may be new: the layout looks it up in these lists.
        await Promise.all([
          qc.refetchQueries({ queryKey: ["projects"] }),
          qc.refetchQueries({ queryKey: ["boards"] }),
        ]);
        if (live) navigate(`/p/${project.slug}`, { replace: true });
      })
      .catch((e: Error) => live && setError(e));
    return () => {
      live = false;
    };
  }, [navigate, qc]);
  if (error) return <p className="p-8 text-prio-urgent">Couldn't open your personal board: {error.message}</p>;
  return <p className="p-8 text-ink-soft">Opening your personal board…</p>;
}
