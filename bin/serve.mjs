// Local smoke server. Keep the exact same response headers as the Pages build.
import { createServer } from "node:http";
import { readFileSync, readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { extname } from "node:path";

export async function serve(port = 0, root = "dist") {
  const mime = {
    ".js": "text/javascript; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".webmanifest": "application/manifest+json",
  };
  const headers = Object.fromEntries(
    readFileSync(root + "/_headers", "utf8")
      .trim()
      .split(/\r?\n/)
      .slice(1)
      .filter(Boolean)
      .map((x) => {
        const key = x.indexOf(":");
        return [x.slice(0, key).trim(), x.slice(key + 1).trim()];
      }),
  );
  const assets = new Map();
  for (const p of readdirSync(root)) {
    if (Object.hasOwn(mime, extname(p))) assets.set("/" + p, readFileSync(root + "/" + p));
  }
  const server = createServer((req, res) => {
    const path = req.url.split("?")[0],
      name = path === "/" ? "/index.html" : path;
    if ((req.method !== "GET" && req.method !== "HEAD") || !assets.has(name)) {
      res.writeHead(404, headers);
      res.end();
      return;
    }
    const data = assets.get(name);
    res.writeHead(200, { ...headers, "Content-Type": mime[extname(name)], "Content-Length": data.byteLength });
    res.end(req.method === "HEAD" ? undefined : data);
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  const url = "http://127.0.0.1:" + server.address().port + "/";
  return { url, stop: () => server.close() };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { url } = await serve(Number(process.env.PORT || 47892));
  console.log("Kstat 本地预览", url);
}
