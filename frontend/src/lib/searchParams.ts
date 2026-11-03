import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Set or clear one URL search parameter, keeping every other one.
 *
 * Builds from the URL as it is right now (`window.location.search`), not from the params of the last
 * render: two changes made before a re-render would otherwise start from the same stale copy, and the
 * second would write the first one's old value back (TT-015). React Router's functional update has the
 * same problem, since it also starts from the rendered params.
 */
export function useSetSearchParam() {
  const [, setParams] = useSearchParams();
  return useCallback(
    (name: string, value: string) => {
      const next = new URLSearchParams(window.location.search);
      if (value) next.set(name, value);
      else next.delete(name);
      setParams(next, { replace: true });
    },
    [setParams],
  );
}
