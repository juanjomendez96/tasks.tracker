import path from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import manifest from "./package.json" with { type: "json" };

// In dev the browser talks to Vite, which proxies /api to the api container (no CORS needed).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { __APP_VERSION__: JSON.stringify(manifest.version) },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  server: {
    port: 5173,
    // Reach the dev UI as <mac-name>.local from the home network, or over Tailscale.
    allowedHosts: [".local", "juanjos-macbook-pro.tailbf18c1.ts.net"],
    proxy: { "/api": { target: process.env.API_URL ?? "http://api:8000", changeOrigin: true } },
  },
});
