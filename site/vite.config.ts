import { readFileSync } from "node:fs";
import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { tokenCss } from "./src/tokens.ts";

const root = import.meta.dirname;
const repo = path.resolve(root, "..");

// The footer states the release the page describes (REQ-TT-077-02).
const { version } = JSON.parse(readFileSync(path.join(repo, "frontend/package.json"), "utf8")) as { version: string };

// The app's own colour tokens (REQ-TT-077-07): the :root blocks of frontend/src/theme.css, as they are.
const themeCss = readFileSync(path.join(repo, "frontend/src/theme.css"), "utf8");
function appTokens(): Plugin {
  const id = "virtual:app-tokens.css";
  return {
    name: "app-tokens",
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load: (loaded) => (loaded === `\0${id}` ? tokenCss(themeCss) : undefined),
  };
}

// Vite gives the Open Graph image the same hashed path as the hero preload.
const pagesUrl = "https://juanjomendez96.github.io/tasks.tracker/";
const socialImage: Plugin = {
  name: "pages-social-image",
  generateBundle: {
    order: "post",
    handler(_options, bundle) {
      const index = bundle["index.html"];
      if (index?.type !== "asset" || typeof index.source !== "string") return;
      index.source = index.source.replace(
        /(<meta property="og:image" content=")([^"]+)(")/,
        (_tag, start: string, asset: string, end: string) => start + new URL(asset, pagesUrl).href + end,
      );
    },
  },
};

export default defineConfig({
  // Relative: the same build works at a domain root and under any sub-path (REQ-TT-077-10).
  base: "./",
  plugins: [react(), appTokens(), socialImage],
  define: { __APP_VERSION__: JSON.stringify(version) },
  server: { fs: { allow: [repo] } },
  build: { target: "es2022", assetsInlineLimit: 0, cssCodeSplit: false },
});
