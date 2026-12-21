// Servidor de teste apenas para o build estático, restrito ao loopback.
import { createServer } from "node:http";
import { readFile, stat, realpath } from "node:fs/promises";
import { dirname, extname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath, URL } from "node:url";
import console from "node:console";

const root = await realpath(resolve(dirname(fileURLToPath(import.meta.url)), "../out"));
await stat(resolve(root, "index.html"));
const notFound = await readFile(resolve(root, "404.html"));
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};
const within = (candidate) => {
  const local = relative(root, candidate);
  return local !== ".." && !local.startsWith(".." + sep) && !isAbsolute(local);
};
const server = createServer(async (req, res) => {
  const send = (status, type, data) => {
    res.writeHead(status, {
      "Content-Type": type,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    });
    res.end(req.method === "HEAD" ? undefined : data);
  };
  if (!["GET", "HEAD"].includes(req.method)) {
    res.setHeader("Allow", "GET, HEAD");
    return send(405, mime[".txt"], "Method Not Allowed");
  }
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
    let file = resolve(root, "." + pathname);
    if (!within(file)) throw new Error("Invalid path");
    if ((await stat(file)).isDirectory()) file = resolve(file, "index.html");
    file = await realpath(file);
    if (!within(file) || !(await stat(file)).isFile()) throw new Error("Invalid file");
    send(200, mime[extname(file)] ?? "application/octet-stream", await readFile(file));
  } catch {
    send(404, mime[".html"], notFound);
  }
});
server.listen(8097, "127.0.0.1", () => console.log("Gavenx: http://127.0.0.1:8097/"));
