import { useCallback, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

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

/** The history entry's own state: React Router keeps what `navigate` was given under `usr`. */
const openedHere = (name: string) => (window.history.state?.usr as { dialog?: string } | null)?.dialog === name;

/**
 * A dialog kept in one URL search parameter (TT-057), so a reload or a copied link opens it again.
 *
 * `open` pushes a history entry, so Back closes the dialog; when the dialog is already open (a linked task
 * opened inside it) it replaces the value instead, so one Back still closes it. `close` goes back over the
 * entry `open` pushed, so Close leaves no extra entry; a dialog that came with the URL (a link, a reload
 * after a fresh visit) is closed by removing the parameter. `drop` removes it in place: for an id that
 * names nothing this viewer can see.
 */
export function useDialogParam(name: string) {
  const [, setParams] = useSearchParams();
  const navigate = useNavigate();
  return useMemo(() => {
    const write = (value: string, push: boolean) => {
      const next = new URLSearchParams(window.location.search);
      if (value) next.set(name, value);
      else next.delete(name);
      setParams(next, push ? { state: { dialog: name } } : { replace: true, state: window.history.state?.usr });
    };
    return {
      open: (value: string) => write(value, !new URLSearchParams(window.location.search).has(name)),
      close: () => (openedHere(name) ? navigate(-1) : write("", false)),
      drop: () => write("", false),
    };
  }, [name, setParams, navigate]);
}
