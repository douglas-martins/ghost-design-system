// Static server for the gallery, so the Playwright MCP (and people) can open it.
// Usage: node scripts/serve.mjs [port]   (default 4173, bound to 127.0.0.1 only)
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";

const ROOT = resolve("dist");
const PORT = Number(process.argv[2] ?? process.env.PORT ?? 4173);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".js": "text/javascript",
};

createServer(async (req, res) => {
  let path = decodeURIComponent((req.url ?? "/").split(/[?#]/)[0]);
  if (path.endsWith("/")) path += "index.html";
  const file = normalize(join(ROOT, path));
  // The separator keeps out sibling folders whose name starts the same, such as dist-old.
  if (!file.startsWith(ROOT + sep)) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res
      .writeHead(200, {
        "content-type": TYPES[extname(file)] ?? "application/octet-stream",
        "cache-control": "no-store",
      })
      .end(body);
  } catch {
    res.writeHead(404).end("Not found. Run `node scripts/build.mjs` first?");
  }
}).listen(PORT, "127.0.0.1", () =>
  console.log(`Gallery at http://localhost:${PORT}/ (serving ${ROOT})`),
);
