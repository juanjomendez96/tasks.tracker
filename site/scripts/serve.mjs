#!/usr/bin/env node
// Serves site/dist for `make site-preview` and the site's browser tests: at "/" and also under
// "/some/sub/path/", to prove the build works at any address (REQ-TT-077-10). PORT=0 or unset picks a free port.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { createGzip } from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");
const prefix = "/some/sub/path";
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".json": "application/json",
};

const compressible = new Set([".html", ".js", ".css", ".svg", ".json"]);

if (!existsSync(path.join(dist, "index.html"))) {
  console.error("No site/dist yet: run `make site` first.");
  process.exit(1);
}

const server = createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://x").pathname);
  } catch {
    res.writeHead(400, { "content-type": "text/plain" }).end("Bad request");
    return;
  }
  if (pathname === prefix || pathname.startsWith(`${prefix}/`)) pathname = pathname.slice(prefix.length) || "/";
  if (pathname.endsWith("/")) pathname += "index.html";
  const file = path.join(dist, path.normalize(pathname));
  if (!file.startsWith(dist + path.sep) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { "content-type": "text/plain" }).end("Not found");
    return;
  }
  const ext = path.extname(file);
  const headers = {
    "content-type": types[ext] ?? "application/octet-stream",
    // Hashed files under assets/ never change; like a real static host, compress the text types.
    "cache-control": pathname.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
  };
  const stream = createReadStream(file).on("error", () => res.destroy());
  if (compressible.has(ext) && /\bgzip\b/.test(req.headers["accept-encoding"] ?? "")) {
    res.writeHead(200, { ...headers, "content-encoding": "gzip", vary: "accept-encoding" });
    stream.pipe(createGzip()).pipe(res);
  } else {
    res.writeHead(200, headers);
    stream.pipe(res);
  }
});

server.listen(Number(process.env.PORT ?? 0), "127.0.0.1", () => {
  const { port } = server.address();
  console.log(`Tasks Tracker site: http://127.0.0.1:${port}/  (also http://127.0.0.1:${port}${prefix}/)`);
});
