// Local dev server with HTTP Range support (python http.server has none; video seeking needs it).
// Usage: node docs/app/tools/serve.mjs [port] [dir]. Binds to 127.0.0.1 only. No dependencies.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const port = Number(process.argv[2] || 8080);
const root = fs.realpathSync(path.resolve(process.argv[3] || "app"));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".mp4": "video/mp4", ".vtt": "text/vtt; charset=utf-8" };
http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { res.writeHead(400).end(); return; }
  if (p.includes("\0")) { res.writeHead(400).end(); return; }
  if (p.endsWith("/")) p += "index.html";
  const file = path.join(root, path.normalize(p));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  // realpath check: a symlink inside root must not expose files outside it
  fs.realpath(file, (rerr, real) => {
  if (rerr) { res.writeHead(404).end("Not found"); return; }
  if (!real.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.stat(real, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404).end("Not found"); return; }
    const head = { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Accept-Ranges": "bytes", "Cache-Control": "no-cache" };
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    if (m && (m[1] || m[2])) {
      let s = m[1] === "" ? Math.max(0, st.size - Number(m[2])) : Number(m[1]);
      let e = m[1] === "" || m[2] === "" ? st.size - 1 : Math.min(Number(m[2]), st.size - 1);
      if (s > e || s >= st.size) { res.writeHead(416, { "Content-Range": `bytes */${st.size}` }).end(); return; }
      res.writeHead(206, { ...head, "Content-Range": `bytes ${s}-${e}/${st.size}`, "Content-Length": e - s + 1 });
      if (req.method === "HEAD") return res.end();
      fs.createReadStream(file, { start: s, end: e }).on("error", () => res.destroy()).pipe(res);
    } else {
      res.writeHead(200, { ...head, "Content-Length": st.size });
      if (req.method === "HEAD") return res.end();
      fs.createReadStream(file).on("error", () => res.destroy()).pipe(res);
    }
  });
  });
}).listen(port, "127.0.0.1", () => console.log(`serving ${root} on http://127.0.0.1:${port}`));
