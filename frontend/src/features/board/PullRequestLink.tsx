import { GitPullRequest } from "lucide-react";
import { pullRequestLabel } from "@/lib/links";

/** A pull request URL shown by its short name (owner/repo#12) and opened in a new tab. */
export function PullRequestLink({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer noopener"
      title={url}
      className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs hover:bg-surface-2"
    >
      <GitPullRequest size={12} className="shrink-0" />
      <span className="truncate">{pullRequestLabel(url)}</span>
    </a>
  );
}
