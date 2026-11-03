import { useCallback, useEffect, useState } from "react";

// Which columns of a board this person has collapsed: a view preference kept in this browser only
// (never on the server, so nobody else's board changes). Storage can be missing, blocked or hold an old
// value, so every access is guarded and a bad value means "nothing collapsed".

const keyOf = (boardId: number) => `tt.collapsed.${boardId}`;

function read(boardId: number): number[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(keyOf(boardId)) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is number => Number.isInteger(id)) : [];
  } catch {
    return [];
  }
}

function write(boardId: number, ids: number[]) {
  try {
    if (ids.length) localStorage.setItem(keyOf(boardId), JSON.stringify(ids));
    else localStorage.removeItem(keyOf(boardId));
  } catch {
    /* storage unavailable: the choice lasts until the page is left */
  }
}

export function useCollapsedColumns(boardId: number) {
  const [ids, setIds] = useState<number[]>(() => read(boardId));
  useEffect(() => setIds(read(boardId)), [boardId]);
  const toggle = useCallback(
    (columnId: number) =>
      setIds((now) => {
        const next = now.includes(columnId) ? now.filter((id) => id !== columnId) : [...now, columnId];
        write(boardId, next);
        return next;
      }),
    [boardId],
  );
  return { isCollapsed: (columnId: number) => ids.includes(columnId), toggle };
}
