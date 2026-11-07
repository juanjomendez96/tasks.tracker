/**
 * Markdown as plain text for a short preview (TT-058): no emphasis, heading or code marks, links as their
 * text, list items as "• item" on their own lines, blank lines dropped. Not a parser: good enough for a
 * three-line preview, never for the full text (that is `MarkdownBlock`).
 */
export function plainText(markdown: string): string {
  return markdown
    .replace(/```[^\n]*\n?/g, "") // code fences (their content stays)
    .split("\n")
    .map((line) =>
      line
        .replace(/^\s{0,3}#{1,6}\s+/, "") // headings
        .replace(/^\s*>\s?/, "") // quotes
        .replace(/^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, "• ") // list items and task boxes
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1") // images
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // links
        .replace(/(\*\*|__)(.+?)\1/g, "$2") // bold
        .replace(/\*(\S(?:.*?\S)?)\*/g, "$1") // italics
        .replace(/(^|\W)_(\S(?:.*?\S)?)_(?!\w)/g, "$1$2") // italics, never inside snake_case
        .replace(/~~(.+?)~~/g, "$1") // strikethrough
        .replace(/`([^`]+)`/g, "$1") // inline code
        .trim(),
    )
    .filter((line) => line && !/^([-*_])\1{2,}$/.test(line)) // blank lines and rules
    .join("\n");
}
