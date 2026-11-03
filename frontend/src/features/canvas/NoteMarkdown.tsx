import { memo } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

const styles =
  "text-[13px] leading-snug break-words [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 [&_p]:my-1 " +
  "[&_a]:text-accent [&_a]:underline [&_code]:rounded [&_code]:bg-ink/10 [&_code]:px-1 " +
  "[&_h1]:text-[15px] [&_h1]:font-bold [&_h2]:text-[14px] [&_h2]:font-bold [&_h3]:font-semibold " +
  "[&_li]:ml-4 [&_ol>li]:list-decimal [&_ul>li]:list-disc [&_pre]:overflow-hidden [&_pre]:rounded [&_pre]:bg-ink/10 [&_pre]:p-1.5";

/** Only http and https links are links (REQ-TT-011-30); raw HTML is never rendered, it shows as text. */
const onlyWebLinks = (url: string) => (/^https?:\/\//i.test(url) ? url : "");

/** A note's text as markdown. */
export const NoteMarkdown = memo(function NoteMarkdown({ text }: { text: string }) {
  return (
    <div className={styles}>
      <Markdown
        remarkPlugins={[remarkGfm]}
        urlTransform={onlyWebLinks}
        components={{
          a: ({ href, children }) =>
            href ? (
              <a href={href} target="_blank" rel="noreferrer noopener" data-no-drag>
                {children}
              </a>
            ) : (
              <span>{children}</span>
            ),
          img: ({ alt }) => <span>{alt}</span>,
        }}
      >
        {text}
      </Markdown>
    </div>
  );
});
