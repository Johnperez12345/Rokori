import { readFile, stat } from "node:fs/promises";
import { createServer, IncomingMessage } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import handler from "../netlify/functions/api.mjs";
import { migrate } from "./migrate.js";

if (!("URLPattern" in globalThis)) throw new Error("Node 24+ is required (URLPattern). Set NODE_VERSION=24.");

const PORT = Number(process.env.PORT ?? 8889);
const DIST = join(process.cwd(), "dist");
const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon",
  ".ttf": "font/ttf", ".woff": "font/woff", ".woff2": "font/woff2", ".map": "application/json",
};

async function toRequest(req: IncomingMessage): Promise<Request> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(", ") : v);
  const method = req.method ?? "GET";
  const body = method === "GET" || method === "HEAD" || !chunks.length ? undefined : (Buffer.concat(chunks) as unknown as BodyInit);
  return new Request(`http://${req.headers.host ?? "localhost"}${req.url}`, { method, headers, body });
}

async function fileOrNull(path: string) {
  try {
    return (await stat(path)).isFile() ? await readFile(path) : null;
  } catch {
    return null;
  }
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://x");
    if (url.pathname === "/health") return void res.writeHead(200).end("ok");
    if (url.pathname.startsWith("/api/")) {
      const r = await handler(await toRequest(req));
      res.writeHead(r.status, Object.fromEntries(r.headers));
      return void res.end(Buffer.from(await r.arrayBuffer()));
    }
    const safe = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
    const full = join(DIST, safe);
    let data = full.startsWith(DIST + sep) ? await fileOrNull(full) : null;
    let type = MIME[extname(full)] ?? "application/octet-stream";
    if (!data) {
      data = await fileOrNull(join(DIST, "index.html")); // SPA fallback
      type = MIME[".html"];
    }
    if (!data) return void res.writeHead(404).end("Web build not found. API is running at /api.");
    res.writeHead(200, { "content-type": type }).end(data);
  } catch (e) {
    console.error(e);
    res.writeHead(500).end("Server error");
  }
});

migrate()
  .then(() => server.listen(PORT, () => console.log(`Listening on ${PORT}`)))
  .catch((e) => {
    console.error("Migration failed", e);
    process.exit(1);
  });
