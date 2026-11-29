// Local dev server with HTTP Range support (python http.server has none; video seeking needs it).
// Usage: node docs/app/tools/serve.mjs [port] [dir]. Binds to 127.0.0.1 only. No dependencies. Dev tool, not a host.
// - 404 for dotfiles (.env, .git, .DS_Store), tests/ and source maps, like the release build (RT-13).
// - Content-Type comes from the REAL file (after symlinks), lower-cased extension.
// - Sends the security headers of scripts/security/headers.example ("/*" block, no HSTS on http) so CSP problems show locally.
// - No TOCTOU (RT-12): the realpath-checked file is opened once (O_NOFOLLOW), then the path is re-resolved and its
//   dev/inode must equal the open fd's, and the body is streamed from that fd.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".mp4": "video/mp4", ".vtt": "text/vtt; charset=utf-8" };

/** Header lines of the "/*" block of headers.example (comments skipped; HSTS never on plain http). */
export function securityHeaders(file = path.join(HERE, "../../../scripts/security/headers.example")) {
  const out = {};
  let inAll = false;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (/^\S/.test(line)) { inAll = line.trim() === "/*"; continue; }
    const m = /^\s+([A-Za-z-]+):\s*(.+)$/.exec(line);
    if (inAll && m && !line.trim().startsWith("#") && m[1].toLowerCase() !== "strict-transport-security") out[m[1]] = m[2].trim();
  }
  return out;
}

/** true when a root-relative path (either the request or the resolved file) must not be served. */
export function hiddenPath(rel) {
  const parts = rel.split(/[\\/]+/).filter(Boolean);
  if (parts.some((p) => p.startsWith("."))) return true;
  if (parts.length && parts[0].toLowerCase() === "tests") return true;
  return /\.map$/i.test(parts[parts.length - 1] || "");
}

const inside = (root, p) => p.startsWith(root + path.sep);
/**
 * Resolve, check and open `file` (absolute, under root). -> {fh, st, real} or {status}.
 * hooks.afterCheck runs between the realpath check and the open (test seam for RT-12).
 */
export async function openInside(root, file, hooks = {}) {
  let real;
  try { real = await fs.promises.realpath(file); } catch { return { status: 404 }; }
  if (!inside(root, real)) return { status: 403 };
  if (hiddenPath(path.relative(root, real))) return { status: 404 };
  if (hooks.afterCheck) await hooks.afterCheck();
  let fh;
  try { fh = await fs.promises.open(real, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW); } catch { return { status: 404 }; }
  try {
    const st = await fh.stat();
    // the opened file must still be the one at a path inside root (an intermediate dir may have been swapped)
    const again = await fs.promises.realpath(real).catch(() => null);
    const st2 = again && inside(root, again) ? await fs.promises.stat(again).catch(() => null) : null;
    if (!st.isFile() || !st2 || st2.dev !== st.dev || st2.ino !== st.ino) { await fh.close(); return { status: 404 }; }
    return { fh, st, real };
  } catch { await fh.close().catch(() => {}); return { status: 404 }; }
}

export function createServer(root, sec = securityHeaders()) {
  return http.createServer(async (req, res) => {
    const end = (code, extra = {}, body) => res.writeHead(code, { ...sec, ...extra }).end(body);
    let p;
    try { p = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { end(400); return; }
    if (p.includes("\0")) { end(400); return; }
    if (p.endsWith("/")) p += "index.html";
    const file = path.join(root, path.normalize(p));
    if (!inside(root, file)) { end(403); return; }
    if (hiddenPath(path.relative(root, file))) { end(404, {}, "Not found"); return; }
    const o = await openInside(root, file);
    if (!o.fh) { end(o.status, {}, o.status === 404 ? "Not found" : undefined); return; }
    const { fh, st, real } = o;
    const head = { ...sec, "Content-Type": types[path.extname(real).toLowerCase()] || "application/octet-stream", "Accept-Ranges": "bytes", "Cache-Control": "no-cache" };
    const send = (opts) => {
      if (req.method === "HEAD") { fh.close().catch(() => {}); res.end(); return; }
      fh.createReadStream({ ...opts, autoClose: true }).on("error", () => res.destroy()).pipe(res);
    };
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    if (m && (m[1] || m[2])) {
      const s = m[1] === "" ? Math.max(0, st.size - Number(m[2])) : Number(m[1]);
      const e = m[1] === "" || m[2] === "" ? st.size - 1 : Math.min(Number(m[2]), st.size - 1);
      if (s > e || s >= st.size) { fh.close().catch(() => {}); end(416, { "Content-Range": `bytes */${st.size}` }); return; }
      res.writeHead(206, { ...head, "Content-Range": `bytes ${s}-${e}/${st.size}`, "Content-Length": e - s + 1 });
      send({ start: s, end: e });
    } else {
      res.writeHead(200, { ...head, "Content-Length": st.size });
      send({});
    }
  });
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2] || 8080);
  const root = fs.realpathSync(path.resolve(process.argv[3] || "app"));
  createServer(root).listen(port, "127.0.0.1", () => console.log(`serving ${root} on http://127.0.0.1:${port}`));
}
