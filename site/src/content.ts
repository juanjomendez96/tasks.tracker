import { IMAGES, type Picture } from "./images";

export const REPO = "https://github.com/juanjomendez96/tasks.tracker";
export const DOCS = `${REPO}/tree/main/code-docs`;
export const guide = (name: string) => `${REPO}/blob/main/code-docs/features/${name}.md`;

export const TOUR: { title: string; text: string; picture: Picture; alt: string; guide: string }[] = [
  {
    title: "Home",
    text: "Everything that needs you, in one place. Tiles show what is overdue, due today or blocked, and My tasks groups your work by project or by due date. Below it: your projects, your own numbers, your ideas and Claude's sessions.",
    picture: IMAGES.home,
    alt: "Home page: needs-attention tiles, My tasks grouped by project, and a side column of projects",
    guide: guide("home"),
  },
  {
    title: "Ideas into tasks",
    text: "Write an idea down first. It has an inventor and a status, and moves across its own board. When it is ready, turn it into one task or several on any board.",
    picture: IMAGES.ideasBoard,
    alt: "The ideas board with statuses from Open to Turned into tasks",
    guide: guide("ideas"),
  },
  {
    title: "Task dialog",
    text: "Click any part of a task to edit it in place. Description, output, subtasks, linked tasks, comments, pull requests and a history that says who changed what.",
    picture: IMAGES.taskDialog,
    alt: "A task open in its dialog, with properties and history on the right",
    guide: guide("tasks"),
  },
  {
    title: "Roadmap",
    text: "Tasks as bars on a timeline, one lane per board and coloured by status. Milestones show what the team is aiming at, and the dates are the ones set on the tasks.",
    picture: IMAGES.roadmap,
    alt: "The roadmap: a timeline with bars per board and milestones",
    guide: guide("roadmap"),
  },
  {
    title: "Analytics",
    text: "Every number is a list you can open: lead time, throughput, work in progress, blockers and forecasts. The page and its CSV export always agree.",
    picture: IMAGES.analytics,
    alt: "The analytics page with throughput, lead time and flow charts",
    guide: guide("analytics"),
  },
  {
    title: "Canvas",
    text: "A free space for each project: sticky notes and groups to think on. Turn a note into an idea or a task when it is ready, and comment on it first.",
    picture: IMAGES.canvas,
    alt: "A canvas with coloured sticky notes in groups",
    guide: guide("canvas"),
  },
  {
    title: "Claude sessions",
    text: "Each Claude Code session, and the background agents it starts, is logged with its branch, its last commit and the tasks it touched.",
    picture: IMAGES.claudeSessions,
    alt: "The Claude sessions page with sessions and their agents nested below",
    guide: guide("claude-sessions"),
  },
  {
    title: "Phones",
    text: "On a phone the board shows one column at a time. Every card has a column picker, dialogs fill the screen and the controls are sized for a thumb.",
    picture: IMAGES.phoneBoard,
    alt: "The board on a phone: one column across the width with a column switcher",
    guide: guide("phones"),
  },
];

export const CONCEPTS: { term: string; text: string }[] = [
  {
    term: "Projects, boards and tasks",
    text: "A project has several boards. A board has columns, saved views and tasks with keys like MER-014.",
  },
  {
    term: "Ideas",
    text: "Capture first, decide later. An idea belongs to a project and becomes one task or several when you promote it.",
  },
  {
    term: "Claude, through MCP",
    text: "Claude reads and writes the board with the same permissions you have, and each change is marked as made by Claude.",
  },
  {
    term: "Live",
    text: "Every change reaches the page that is open, whoever made it, so you can watch the work happen.",
  },
  {
    term: "Session logs",
    text: "Claude Code sessions and their agents are recorded next to the tasks they worked on.",
  },
];

export const STEPS_START = [
  {
    title: "Start the stack",
    text: "You need Docker. The first run creates .env and prints the admin password once.",
    code: "make up",
  },
  {
    title: "Sign in",
    text: "Open the board, sign in with the admin account, scan the QR code with an authenticator app and keep the recovery codes.",
    code: "http://localhost:5173",
  },
  {
    title: "Connect Claude Code",
    text: "Create a personal token under Password and sign-in, then add the MCP server. Claude acts as you, with your roles.",
    code: 'export TRACKER_API_TOKEN=tt_...\nclaude mcp add --transport http tasks-tracker http://localhost:8000/mcp \\\n  --header "Authorization: Bearer $TRACKER_API_TOKEN"',
  },
];
