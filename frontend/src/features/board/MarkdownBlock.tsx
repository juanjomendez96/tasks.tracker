import Markdown from "react-markdown";

const styles =
  "text-[15px] leading-relaxed break-words [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 " +
  "[&_a]:text-accent [&_a]:underline [&_a]:underline-offset-2 [&_code]:rounded [&_code]:bg-surface-2 [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-[13px] " +
  "[&_h1]:mt-4 [&_h1]:mb-1.5 [&_h1]:text-lg [&_h1]:font-bold [&_h2]:mt-4 [&_h2]:mb-1.5 [&_h2]:font-bold [&_h3]:mt-3 [&_h3]:mb-1 [&_h3]:font-semibold " +
  "[&_li]:my-0.5 [&_li]:ml-5 [&_ol>li]:list-decimal [&_p]:my-2 [&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-chip [&_pre]:bg-surface-2 [&_pre]:p-3 " +
  "[&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_ul>li]:list-disc " +
  "[&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-line [&_blockquote]:pl-3 [&_blockquote]:text-ink-soft [&_hr]:my-3 [&_hr]:border-line";

/** Rendered markdown, or a quiet placeholder when there is nothing to show. */
export function MarkdownBlock({ text, empty }: { text: string; empty: string }) {
  if (!text.trim())
    return (
      <p className="rounded-chip border border-dashed border-line px-3 py-3 text-[13px] text-ink-soft">{empty}</p>
    );
  return (
    <div className={styles}>
      <Markdown components={{ a: (props) => <a {...props} target="_blank" rel="noreferrer noopener" /> }}>
        {text}
      </Markdown>
    </div>
  );
}
