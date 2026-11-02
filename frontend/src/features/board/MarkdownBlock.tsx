import Markdown from "react-markdown";

const styles =
  "[&_a]:underline [&_code]:rounded [&_code]:bg-surface-2 [&_code]:px-1 [&_h1]:text-lg [&_h1]:font-bold " +
  "[&_h2]:font-bold [&_h3]:font-semibold [&_li]:ml-5 [&_ol>li]:list-decimal [&_p]:my-1.5 [&_pre]:overflow-x-auto " +
  "[&_pre]:rounded [&_pre]:bg-surface-2 [&_pre]:p-2 [&_ul>li]:list-disc";

/** Rendered markdown, or a quiet placeholder when there is nothing to show. */
export function MarkdownBlock({ text, empty }: { text: string; empty: string }) {
  if (!text.trim()) return <p className="text-ink-soft">{empty}</p>;
  return (
    <div className={styles}>
      <Markdown components={{ a: (props) => <a {...props} target="_blank" rel="noreferrer noopener" /> }}>
        {text}
      </Markdown>
    </div>
  );
}
