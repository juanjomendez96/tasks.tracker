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
  };
};

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
  height = 240,
}: {
  label: string;
  build: (palette: Palette) => ChartOption;
  onPoint?: (point: PointClick) => void;
  height?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<ReturnType<typeof echarts.init> | null>(null);
  const click = useRef(onPoint);
  click.current = onPoint;
  const [theme, setTheme] = useState(0);
  const [animated, setAnimated] = useState(!reducedMotion());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const instance = echarts.init(el, undefined, { renderer: "canvas" });
    chart.current = instance;
    instance.on("click", (p) => click.current?.(p as unknown as PointClick));
    const resize = new ResizeObserver(() => instance.resize());
    resize.observe(el);
    const themeWatch = new MutationObserver(() => setTheme((n) => n + 1));
    themeWatch.observe(document.documentElement, { attributes: true });
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => setAnimated(!media.matches);
    media.addEventListener("change", motion);
    return () => {
      media.removeEventListener("change", motion);
      themeWatch.disconnect();
      resize.disconnect();
      instance.dispose();
      chart.current = null;
    };
  }, []);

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
      style={{ height }}
      className="w-full"
    />
  );
}
