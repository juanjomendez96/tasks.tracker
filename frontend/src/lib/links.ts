import type { LinkKind } from "./types";

/** Every way a task can relate to another, in the order they are listed and grouped. */
export const LINK_KINDS: { kind: LinkKind; label: string }[] = [
  { kind: "relates_to", label: "relates to" },
  { kind: "blocks", label: "blocks" },
  { kind: "blocked_by", label: "is blocked by" },
  { kind: "causes", label: "causes" },
  { kind: "caused_by", label: "is caused by" },
  { kind: "duplicates", label: "duplicates" },
  { kind: "duplicated_by", label: "is duplicated by" },
  { kind: "follows_up", label: "follows up" },
  { kind: "followed_up_by", label: "is followed up by" },
];

export const sentenceCase = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Short readable name for a pull request link, e.g. owner/repo#12. Falls back to host and path. */
export function pullRequestLabel(url: string): string {
  const github = url.match(/^https?:\/\/(?:www\.)?github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)/);
  if (github) return `${github[1]}#${github[2]}`;
  const gitlab = url.match(/^https?:\/\/[^/]*gitlab[^/]*\/(.+?)\/-\/merge_requests\/(\d+)/);
  if (gitlab) return `${gitlab[1]}!${gitlab[2]}`;
  try {
    const parsed = new URL(url);
    return `${parsed.host}${parsed.pathname}`.replace(/\/$/, "");
  } catch {
    return url;
  }
}

export const isWebUrl = (value: string) => /^https?:\/\/\S+$/.test(value.trim());
