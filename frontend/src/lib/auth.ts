import { type QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api, setCsrfToken } from "./api";
import { removeAllDrafts } from "./drafts";
import type { Me } from "./types";

/** The signed-in user, `null` when nobody is signed in, `undefined` while we find out. */
export function useMe() {
  const query = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const me = await api.me();
      if (me) setCsrfToken(me.csrf_token);
      return me;
    },
    staleTime: Infinity,
    retry: false,
  });
  return query.data;
}

/** Called once a sign-in finished: remember the user and their CSRF value. */
export function useSignedIn() {
  const qc = useQueryClient();
  return (me: Me) => {
    setCsrfToken(me.csrf_token);
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" }); // nothing of a previous user
    qc.setQueryData(["me"], me);
  };
}

export function useSignOut() {
  const qc = useQueryClient();
  return async () => {
    // Drafts are plain text in a browser someone else may use next: Sign out takes them along (a session
    // that merely ends keeps them, TT-072).
    const me = qc.getQueryData<Me | null>(["me"]);
    if (me) removeAllDrafts(me.username);
    await api.signOut();
    qc.setQueryData(["me"], null);
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
  };
}

const refused = (error: unknown) => error instanceof ApiError && error.status === 401;

/** Retry a failed query up to three times (TanStack's default), but never a refused session (TT-053). */
export const retryUnlessRefused = (failures: number, error: unknown) => !refused(error) && failures < 3;

/**
 * A query or mutation was refused while someone was signed in: their session ended (expired, signed
 * out elsewhere). Show the sign-in page at once, with a notice saying why (TT-053). A first visit or a
 * deliberate Sign out has no user here, so it gets no notice. Signing in removes the flag again.
 */
export function sessionEnded(qc: QueryClient, error: unknown) {
  if (!refused(error) || !qc.getQueryData(["me"])) return;
  qc.setQueryData(["session-ended"], true);
  qc.setQueryData(["me"], null);
}

/** True when the sign-in page shows because a session ended. */
export const endedSession = (qc: QueryClient) => qc.getQueryData(["session-ended"]) === true;
