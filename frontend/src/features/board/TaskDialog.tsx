import { useEffect, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import type { BoardView, Task, TaskRef } from "@/lib/types";
import { TaskEdit } from "./TaskEdit";
import { TaskView } from "./TaskView";

/** Opens read-only; Edit switches to the form, and saving or cancelling comes back to reading. */
export function TaskDialog({
  task,
  view,
  onClose,
  onOpenTask,
}: {
  task: Task | null;
  view: BoardView;
  onClose: () => void;
  onOpenTask: (other: TaskRef) => void;
}) {
  const [editing, setEditing] = useState(false);
  useEffect(() => setEditing(false), [task?.id]);

  return (
    <Dialog open={task !== null} onOpenChange={(open) => !open && onClose()} title={editing ? "Edit task" : "Task details"} xl flush>
      {task &&
        (editing ? (
          <TaskEdit key={task.id} task={task} view={view} onDone={() => setEditing(false)} onDeleted={onClose} />
        ) : (
          <TaskView task={task} view={view} onEdit={() => setEditing(true)} onOpenTask={onOpenTask} />
        ))}
    </Dialog>
  );
}
