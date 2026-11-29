// Web build (no dependencies). Usage: node scripts/build-web.mjs [--release] [--src app] [--out dist/web]
// Copies app/ to dist/web/ without tests/, hidden files (.DS_Store, dotfiles), source maps, test-only modules
// (core/fakes.js) and JS modules nothing imports (walk from app.js, sw.js and the sw.js SHELL list).
// --out must be a folder INSIDE <repo>/dist (RT-01): never /, the repo, app/, native/, an ancestor, or a symlink out.
// Refuses to build when media/ holds files no RELEASED episode references (coming-soon rows reference nothing, RT-02).
// Writes dist/web/BUILD_MANIFEST.txt (file, size, sha256).
// --release: runs scripts/security/check-bundle.mjs --release on the output; exits non-zero on any problem
// (today: placeholder episodes). The manifest is written AFTER that check, because check-bundle's
// allow-list does not know BUILD_MANIFEST.txt.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { releasedMedia } from "./security/release-media.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Modules that exist only for tests. Shipping them is refused even if something imports them.
export const TEST_ONLY = new Set(["core/fakes.js"]);

export function excluded(rel) {
  const parts = rel.split("/");
  if (parts[0] === "tests") return true;
  if (parts.some((p) => p.startsWith("."))) return true;
  return /\.map$/i.test(parts[parts.length - 1]);
}

/** realpath of the longest existing prefix of p, plus the not-yet-existing rest. */
function realish(p) {
  const rest = [];
  let cur = path.resolve(p);
  for (;;) {
    try { return path.join(fs.realpathSync(cur), ...rest); }
    catch (e) { if (e.code !== "ENOENT") throw e; }
    const up = path.dirname(cur);
    if (up === cur) return path.join(cur, ...rest);
    rest.unshift(path.basename(cur)); cur = up;
  }
}

/** RT-01: returns the real output path, or throws "unsafe --out". out must be strictly inside distRoot. */
export function safeOutDir(distRoot, out) {
  const fail = (why) => { throw new Error(`unsafe --out ${out}: ${why}`); };
  let dist;
  try { if (fs.lstatSync(distRoot).isSymbolicLink()) fail("the dist folder is a symlink"); dist = fs.realpathSync(distRoot); }
  catch (e) { if (e.code !== "ENOENT") throw e; dist = realish(distRoot); }
  const real = realish(out);
  if (!real.startsWith(dist + path.sep)) fail(`must be a folder inside ${dist}`);
  let st = null;
  try { st = fs.lstatSync(real); } catch (e) { if (e.code !== "ENOENT") throw e; }
  if (st) {
    if (!st.isDirectory()) fail("exists and is not a folder");
    const entries = fs.readdirSync(real);
    if (entries.length && !entries.includes("BUILD_MANIFEST.txt")) fail("folder is not empty and is not a previous build (no BUILD_MANIFEST.txt); remove it yourself");
  }
  return real;
}

function walk(dir, base = "") {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (excluded(rel)) continue;
    if (e.isSymbolicLink()) throw new Error(`symlink not allowed: ${rel}`);
    if (e.isDirectory()) out.push(...walk(path.join(dir, e.name), rel));
    else out.push(rel);
  }
  return out;
}

/** The sw.js SHELL list (paths relative to src). */
export function shellOf(src) {
  const m = /const SHELL = (\[[\s\S]*?\]);/.exec(fs.readFileSync(path.join(src, "sw.js"), "utf8"));
  if (!m) throw new Error("sw.js: SHELL list not found");
  return [...m[1].matchAll(/"([^"]*)"/g)].map((x) => x[1]).filter((s) => s !== "./");
}

const IMPORT_RE = /(?:^|[;\s])(?:import|export)\s*(?:[\w*{}\s,$]+?\bfrom\s*)?["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\)/g;
/** JS modules reachable by static/dynamic string imports from the entry points. Throws on missing or out-of-src targets. */
export function reachableModules(src, entries) {
  const seen = new Set();
  const stack = entries.filter((e) => e.endsWith(".js"));
  while (stack.length) {
    const rel = stack.pop();
    if (seen.has(rel)) continue;
    if (TEST_ONLY.has(rel)) throw new Error(`test-only module is imported by the app: ${rel}`);
    const abs = path.join(src, rel);
    if (!fs.existsSync(abs)) throw new Error(`imported module is missing: ${rel}`);
    seen.add(rel);
    const code = fs.readFileSync(abs, "utf8").replace(/^\s*\/\/.*$/gm, "");
    for (const m of code.matchAll(IMPORT_RE)) {
      const spec = m[1] || m[2];
      if (!spec.startsWith(".")) throw new Error(`${rel}: bare or absolute import not allowed: ${spec}`);
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(rel), spec));
      if (target.startsWith("../") || target === "..") throw new Error(`${rel}: import points outside ${path.basename(src)}/: ${spec}`);
      stack.push(target);
    }
  }
  return seen;
}

/** Files to ship: non-JS files as walked, JS only when reachable. -> {files, dropped} */
export function selectFiles(src, all) {
  const shell = shellOf(src);
  const reach = reachableModules(src, ["app.js", "sw.js", ...shell]);
  const files = [], dropped = [];
  for (const f of all) (!/\.m?js$/i.test(f) || reach.has(f) ? files : dropped).push(f);
  const missing = shell.filter((s) => !files.includes(s));
  if (missing.length) throw new Error(`sw.js SHELL lists files that would not ship: ${missing.join(", ")}`);
  return { files, dropped };
}

export function unreferencedMedia(src, files) {
  const m = releasedMedia(JSON.parse(fs.readFileSync(path.join(src, "data/catalog.json"), "utf8")));
  if (!m.ok) throw new Error(`catalog invalid: ${m.errors.slice(0, 3).join("; ")}`);
  return files.filter((f) => f.startsWith("media/") && !m.referenced.has(f));
}

export function build({ src, out, release = false, distRoot = path.join(ROOT, "dist"), log = console.log }) {
  const dest = safeOutDir(distRoot, out); // throws "unsafe --out" before anything is touched
  let files, dropped;
  try {
    ({ files, dropped } = selectFiles(src, walk(src)));
    const bad = unreferencedMedia(src, files);
    if (bad.length) return { ok: false, code: 2, reason: `unreferenced media (no released episode uses it): ${bad.join(", ")}` };
  } catch (e) { return { ok: false, code: 2, reason: e.message }; }
  fs.rmSync(dest, { recursive: true, force: true });
  for (const rel of files) {
    fs.mkdirSync(path.dirname(path.join(dest, rel)), { recursive: true });
    fs.copyFileSync(path.join(src, rel), path.join(dest, rel));
  }
  if (release) {
    const r = spawnSync(process.execPath, [path.join(ROOT, "scripts/security/check-bundle.mjs"), "--dir", dest, "--release"], { encoding: "utf8" });
    log(r.stdout.trimEnd());
    if (r.stderr) log(r.stderr.trimEnd());
    if (r.status !== 0) { fs.rmSync(dest, { recursive: true, force: true }); return { ok: false, code: 1, reason: "release gate failed (check-bundle --release)", files }; }
  }
  const lines = files.map((rel) => {
    const buf = fs.readFileSync(path.join(dest, rel));
    return `${rel}\t${buf.length}\t${crypto.createHash("sha256").update(buf).digest("hex")}`;
  });
  fs.writeFileSync(path.join(dest, "BUILD_MANIFEST.txt"), "file\tsize\tsha256\n" + lines.join("\n") + "\n");
  return { ok: true, code: 0, files, dropped };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const arg = (n, d) => (a.includes(n) ? a[a.indexOf(n) + 1] : d);
  const src = path.resolve(ROOT, arg("--src", "app"));
  const out = path.resolve(ROOT, arg("--out", "dist/web"));
  let res;
  try { res = build({ src, out, release: a.includes("--release") }); }
  catch (e) { console.error(`build-web: ${e.message}`); process.exit(2); }
  if (!res.ok) { console.error(`build-web: FAILED: ${res.reason}`); process.exit(res.code); }
  console.log(`build-web: ${res.files.length} files -> ${path.relative(ROOT, out)} (manifest: BUILD_MANIFEST.txt)`);
  if (res.dropped.length) console.log(`build-web: left out ${res.dropped.length} module(s) nothing imports or test-only: ${res.dropped.join(", ")}`);
}
