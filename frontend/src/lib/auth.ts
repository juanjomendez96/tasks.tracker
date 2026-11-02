import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, setCsrfToken } from "./api";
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
    await api.signOut();
    qc.setQueryData(["me"], null);
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
  };
}
