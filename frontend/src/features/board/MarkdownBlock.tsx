import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { MarkdownImage, OWN_IMAGE } from "./Images";

const styles =
  "text-[15px] leading-relaxed break-words [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 " +
  "[&_a]:text-accent [&_a]:underline [&_a]:underline-offset-2 [&_code]:rounded [&_code]:bg-surface-2 [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-[13px] " +
  "[&_h1]:mt-4 [&_h1]:mb-1.5 [&_h1]:text-lg [&_h1]:font-bold [&_h2]:mt-4 [&_h2]:mb-1.5 [&_h2]:font-bold [&_h3]:mt-3 [&_h3]:mb-1 [&_h3]:font-semibold " +
  "[&_li]:my-0.5 [&_li]:ml-5 [&_ol>li]:list-decimal [&_p]:my-2 [&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-chip [&_pre]:bg-surface-2 [&_pre]:p-3 " +
  "[&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_ul>li]:list-disc " +
  // GitHub-flavoured markdown: tables, strikethrough, task lists
  "[&_table]:my-3 [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_table]:border-collapse [&_table]:text-[14px] " +
  "[&_th]:border [&_th]:border-line [&_th]:bg-surface-2 [&_th]:px-3 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-semibold " +
  "[&_td]:border [&_td]:border-line [&_td]:px-3 [&_td]:py-1.5 [&_td]:align-top [&_del]:text-ink-soft " +
  "[&_.task-list-item]:ml-0 [&_.task-list-item]:list-none [&_.task-list-item>input]:mr-1.5 [&_.task-list-item>input]:align-middle [&_.task-list-item>input]:accent-[var(--accent)] " +
  "[&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-line [&_blockquote]:pl-3 [&_blockquote]:text-ink-soft [&_hr]:my-3 [&_hr]:border-line";

type MdNode = { type: string; value?: string; children?: MdNode[]; data?: Record<string, unknown> };

// `@name`, as the server finds it (TT-059): not inside a word or an e-mail address.
const MENTION = /(?<![\w@.])@([A-Za-z0-9._-]{3,40})/g;
// Text in these stays as written.
const VERBATIM = new Set(["link", "linkReference", "inlineCode", "code"]);
const CHIP = "rounded-full bg-accent/15 px-1.5 py-px font-medium text-accent";

/** The known username a written `@name` stands for: as written, or without a sentence's full stop. */
function known(raw: string, people: Set<string>): string | null {
  const name = raw.toLowerCase();
  if (people.has(name)) return name;
  const trimmed = name.replace(/[._-]+$/, "");
  return people.has(trimmed) ? trimmed : null;
}

/** A text node split into text and mention chips (`span[data-mention]`), for known people only. */
function split(text: string, people: Set<string>): MdNode[] {
  const out: MdNode[] = [];
  let last = 0;
  for (const m of text.matchAll(MENTION)) {
    const name = known(m[1], people);
    if (!name) continue;
    const end = m.index + 1 + name.length;
    if (m.index > last) out.push({ type: "text", value: text.slice(last, m.index) });
    out.push({
      type: "mention",
      data: { hName: "span", hProperties: { className: CHIP, dataMention: name } },
      children: [{ type: "text", value: text.slice(m.index, end) }],
    });
    last = end;
  }
  if (last === 0) return [{ type: "text", value: text }];
  if (last < text.length) out.push({ type: "text", value: text.slice(last) });
  return out;
}

/** A remark plugin that shows mentions of these people as chips; anyone else stays plain text. */
const mentionChips = (people: Set<string>) => () => (tree: MdNode) => {
  const walk = (node: MdNode) => {
    if (!node.children || VERBATIM.has(node.type)) return;
    node.children = node.children.flatMap((child) => {
      if (child.type === "text") return split(child.value ?? "", people);
      walk(child);
      return [child];
    });
  };
  walk(tree);
};

const external = { target: "_blank", rel: "noreferrer noopener" };
const components: Components = {
  a: (props) => <a {...props} {...external} />,
  // Only this app's images load (TT-071 D9): any other image URL is a link, so a page never calls a
  // third party (tracking pixels) or another app route with the session cookie.
  img: ({ src, alt }) =>
    typeof src === "string" && OWN_IMAGE.test(src) ? (
      <MarkdownImage src={src} alt={alt ?? ""} />
    ) : (
      <a href={typeof src === "string" ? src : undefined} {...external}>
        {alt || src}
      </a>
    ),
};

/** Rendered markdown, or a quiet placeholder when there is nothing to show. With `mentions` (usernames),
 * an `@username` of one of them is a chip (TT-059). */
export function MarkdownBlock({ text, empty, mentions }: { text: string; empty: string; mentions?: string[] }) {
  if (!text.trim())
    return (
      <p className="rounded-chip border border-dashed border-line px-3 py-3 text-[13px] text-ink-soft">{empty}</p>
    );
  const plugins = mentions?.length ? [remarkGfm, mentionChips(new Set(mentions))] : [remarkGfm];
  return (
    <div className={styles}>
      <Markdown remarkPlugins={plugins} components={components}>
        {text}
      </Markdown>
    </div>
  );
}
