import { useEffect, useRef, useState } from "react";
import { echarts, type ChartOption } from "./echarts";

/** The theme tokens a canvas cannot read from CSS, resolved where the chart sits. */
export interface Palette {
  ink: string;
  soft: string;
  line: string;
  accent: string;
  claude: string;
  danger: string;
  surface: string;
  surface2: string;
  ok: string;
  prio: Record<string, string>;
}

const readPalette = (el: HTMLElement): Palette => {
  const css = getComputedStyle(el);
  const get = (name: string) => css.getPropertyValue(name).trim();
  return {
    ink: get("--ink"),
    soft: get("--ink-soft"),
    line: get("--line"),
    accent: get("--accent"),
    claude: get("--claude"),
    danger: get("--prio-urgent"),
    surface: get("--surface"),
    surface2: get("--surface-2"),
    ok: get("--ok"),
    prio: Object.fromEntries(["low", "medium", "high", "urgent"].map((p) => [p, get(`--prio-${p}`)])),
  };
};

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export type ChartInstance = ReturnType<typeof echarts.init>;

export interface PointClick {
  seriesName?: string;
  name?: string;
  dataIndex: number;
}

/**
 * One ECharts canvas. `build` turns the theme palette into the chart option; the chart is drawn
 * without animation when the system asks for reduced motion, and redrawn when the theme changes.
 */
export function Chart({
  label,
  build,
  onPoint,
  onInit,
  height = 240,
  width,
  lowRes = false,
}: {
  label: string;
  build: (palette: Palette) => ChartOption;
  onPoint?: (point: PointClick) => void;
  /** Called once with the chart instance, for pages that handle the pointer themselves. */
  onInit?: (chart: ChartInstance) => void;
  height?: number;
  /** Fixed width in px; omitted, the chart fills its container. */
  width?: number;
  /** Draw at one canvas pixel per CSS pixel: very tall charts would otherwise need a huge canvas. */
  lowRes?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<ChartInstance | null>(null);
  const click = useRef(onPoint);
  click.current = onPoint;
  const init = useRef(onInit);
  init.current = onInit;
  const [theme, setTheme] = useState(0);
  const [animated, setAnimated] = useState(!reducedMotion());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const instance = echarts.init(el, undefined, {
      renderer: "canvas",
      ...(lowRes ? { devicePixelRatio: 1 } : {}),
    });
    chart.current = instance;
    init.current?.(instance);
    instance.on("click", (p) => click.current?.(p as unknown as PointClick));
    const resize = new ResizeObserver(() => instance.resize());
    resize.observe(el);
    const themeWatch = new MutationObserver(() => setTheme((n) => n + 1));
    themeWatch.observe(document.documentElement, { attributes: true });
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => setAnimated(!media.matches);
    media.addEventListener("change", motion);
    // A printed chart is drawn once, still (TT-022): the browser fires these around its print dialog.
    const still = () => setAnimated(false);
    window.addEventListener("beforeprint", still);
    window.addEventListener("afterprint", motion);
    return () => {
      media.removeEventListener("change", motion);
      window.removeEventListener("beforeprint", still);
      window.removeEventListener("afterprint", motion);
      themeWatch.disconnect();
      resize.disconnect();
      instance.dispose();
      chart.current = null;
    };
  }, [lowRes]);

  useEffect(() => {
    if (!chart.current || !box.current) return;
    chart.current.setOption({ ...build(readPalette(box.current)), animation: animated }, true);
    setReady(true);
  }, [build, animated, theme]);

  return (
    <div
      ref={box}
      role="img"
      aria-label={label}
      data-animation={animated ? "on" : "off"}
      data-ready={ready}
      style={{ height, width }}
      className={width ? undefined : "w-full"}
    />
  );
}
