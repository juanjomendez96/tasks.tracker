// The mini board of the demo: a pure reducer. The visitor's drags and the "Claude at work" script both
// go through `reduce`, so the board cannot tell them apart (REQ-TT-077-03 to -06).

export type ColumnId = "backlog" | "progress" | "review" | "done";

export const COLUMNS: { id: ColumnId; name: string }[] = [
  { id: "backlog", name: "Backlog" },
  { id: "progress", name: "In Progress" },
  { id: "review", name: "Review" },
  { id: "done", name: "Done" },
];

export type Priority = "low" | "medium" | "high";
export type Comment = { author: "user" | "claude"; text: string };
export type Card = {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  subtasks: { title: string; done: boolean }[];
  comments: Comment[];
  output: string;
};
export type Board = { cards: Record<string, Card>; order: Record<ColumnId, string[]>; next: number };

export type Action =
  | { type: "create"; title: string; column: ColumnId }
  | { type: "move"; id: string; column: ColumnId; index?: number }
  | { type: "comment"; id: string; author: Comment["author"]; text: string }
  | { type: "setOutput"; id: string; output: string }
  | { type: "toggleSubtask"; id: string; index: number };

export type Outcome = { board: Board; message: string; refused?: string };

export const KEY = "MER";
export const columnName = (id: ColumnId) => COLUMNS.find((c) => c.id === id)!.name;

const card = (n: number, c: Omit<Card, "id" | "comments" | "output"> & Partial<Pick<Card, "comments" | "output">>): Card => ({
  id: `${KEY}-${String(n).padStart(3, "0")}`,
  comments: [],
  output: "",
  ...c,
});

/** Meridian, the demo project of `make screenshots`: invented names, never real data. */
export function initialBoard(): Board {
  const cards = [
    card(14, {
      title: "Draft the launch checklist",
      description: "Everything that has to happen in the week before the Meridian launch, in order.",
      priority: "high",
      subtasks: [
        { title: "List the channels", done: true },
        { title: "Agree the dates with the studio", done: false },
      ],
    }),
    card(15, {
      title: "Interview three pilot customers",
      description: "Thirty minutes each. Ask what they tried first and where they got stuck.",
      priority: "medium",
      subtasks: [],
    }),
    card(11, {
      title: "Design the onboarding emails",
      description: "Three short emails for the first week. Plain text, one link each.",
      priority: "medium",
      subtasks: [
        { title: "Welcome email", done: true },
        { title: "Day three nudge", done: false },
        { title: "Week one summary", done: false },
      ],
      comments: [{ author: "user", text: "Keep them under 120 words each." }],
    }),
    card(9, {
      title: "Write the pricing page copy",
      description: "Two plans, one sentence each, and an honest note on what is not included.",
      priority: "medium",
      subtasks: [],
      comments: [{ author: "claude", text: "Draft is in the output. Checked the numbers against the plan sheet." }],
      output: "Pricing page copy: headline, two plan blurbs and a short FAQ, ready for review.",
    }),
    card(7, {
      title: "Set up the shared calendar",
      description: "One calendar for launch dates, owners and review slots.",
      priority: "low",
      subtasks: [],
      output: "Calendar shared with the team, with a colour per owner.",
    }),
  ];
  return {
    cards: Object.fromEntries(cards.map((c) => [c.id, c])),
    order: { backlog: ["MER-014", "MER-015"], progress: ["MER-011"], review: ["MER-009"], done: ["MER-007"] },
    next: 16,
  };
}

export function columnOf(board: Board, id: string): ColumnId | undefined {
  return COLUMNS.find((c) => board.order[c.id].includes(id))?.id;
}

const refuse = (board: Board, why: string): Outcome => ({ board, message: why, refused: why });

/** The column rule of the demo, worded like the app's: a card enters Done only with an output. */
function rule(card: Card, column: ColumnId): string | undefined {
  if (column === "done" && card.output.trim() === "") return `Can't move ${card.id} to Done: add an output`;
  return undefined;
}

export function reduce(board: Board, action: Action): Outcome {
  if (action.type === "create") {
    const id = `${KEY}-${String(board.next).padStart(3, "0")}`;
    const made: Card = { id, title: action.title, description: "", priority: "medium", subtasks: [], comments: [], output: "" };
    return {
      board: {
        cards: { ...board.cards, [id]: made },
        order: { ...board.order, [action.column]: [...board.order[action.column], id] },
        next: board.next + 1,
      },
      message: `${id} created in ${columnName(action.column)}`,
    };
  }
  const target = board.cards[action.id];
  if (!target) return refuse(board, `There is no task ${action.id}`);

  if (action.type === "move") {
    const why = rule(target, action.column);
    if (why) return refuse(board, why);
    const order = Object.fromEntries(COLUMNS.map((c) => [c.id, board.order[c.id].filter((x) => x !== action.id)])) as Board["order"];
    const lane = order[action.column];
    lane.splice(action.index ?? lane.length, 0, action.id);
    return { board: { ...board, order }, message: `${action.id} moved to ${columnName(action.column)}` };
  }
  if (action.type === "comment") {
    const text = action.text.trim();
    if (!text) return { board, message: "Write a comment first" };
    const next = { ...target, comments: [...target.comments, { author: action.author, text }] };
    return { board: { ...board, cards: { ...board.cards, [target.id]: next } }, message: `Comment added to ${target.id}` };
  }
  if (action.type === "setOutput") {
    const next = { ...target, output: action.output };
    return { board: { ...board, cards: { ...board.cards, [target.id]: next } }, message: `Output set on ${target.id}` };
  }
  const subtasks = target.subtasks.map((s, i) => (i === action.index ? { ...s, done: !s.done } : s));
  return {
    board: { ...board, cards: { ...board.cards, [target.id]: { ...target, subtasks } } },
    message: `Subtask updated on ${target.id}`,
  };
}
