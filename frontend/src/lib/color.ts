/** Text colour (dark or light) that stays readable on the given #rrggbb background. */
export function readableInk(hex: string): string {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#1a1a1a" : "#ffffff";
}

export const SWATCHES = [
  "#ff6b57", "#e29a2b", "#c9a227", "#4d8f7f", "#2f7d5b", "#2d8fb8",
  "#4c6ef5", "#7c5cd6", "#5b3a6b", "#c2578c", "#6b7a76", "#16302b",
];
