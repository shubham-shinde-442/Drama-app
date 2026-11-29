// Web build (no dependencies). Usage: node scripts/build-web.mjs [--release] [--src app] [--out dist/web]
// Copies app/ to dist/web/ without tests/, hidden files (.DS_Store, dotfiles) and source maps.
// Refuses to build when media/ holds files the catalog does not reference.
// Writes dist/web/BUILD_MANIFEST.txt (file, size, sha256).
// --release: runs scripts/security/check-bundle.mjs --release on the output; exits non-zero on any problem
// (today: placeholder episodes). The manifest is written AFTER that check, because check-bundle's
// allow-list does not know BUILD_MANIFEST.txt.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function excluded(rel) {
  const parts = rel.split("/");
  if (parts[0] === "tests") return true;
  if (parts.some((p) => p.startsWith("."))) return true;
  return /\.map$/i.test(parts[parts.length - 1]);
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

export function unreferencedMedia(src, files) {
  const cat = JSON.parse(fs.readFileSync(path.join(src, "data/catalog.json"), "utf8"));
  const ref = new Set();
  for (const ep of cat.episodes || []) for (const k of ["video", "poster", "captions"]) if (ep[k]) ref.add(String(ep[k]));
  return files.filter((f) => f.startsWith("media/") && !ref.has(f));
}

export function build({ src, out, release = false, log = console.log }) {
  const files = walk(src);
  const bad = unreferencedMedia(src, files);
  if (bad.length) return { ok: false, code: 2, reason: `unreferenced media: ${bad.join(", ")}` };
  fs.rmSync(out, { recursive: true, force: true });
  for (const rel of files) {
    fs.mkdirSync(path.dirname(path.join(out, rel)), { recursive: true });
    fs.copyFileSync(path.join(src, rel), path.join(out, rel));
  }
  if (release) {
    const r = spawnSync(process.execPath, [path.join(ROOT, "scripts/security/check-bundle.mjs"), "--dir", out, "--release"], { encoding: "utf8" });
    log(r.stdout.trimEnd());
    if (r.stderr) log(r.stderr.trimEnd());
    if (r.status !== 0) { fs.rmSync(out, { recursive: true, force: true }); return { ok: false, code: 1, reason: "release gate failed (check-bundle --release)", files }; }
  }
  const lines = files.map((rel) => {
    const buf = fs.readFileSync(path.join(out, rel));
    return `${rel}\t${buf.length}\t${crypto.createHash("sha256").update(buf).digest("hex")}`;
  });
  fs.writeFileSync(path.join(out, "BUILD_MANIFEST.txt"), "file\tsize\tsha256\n" + lines.join("\n") + "\n");
  return { ok: true, code: 0, files };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const arg = (n, d) => (a.includes(n) ? a[a.indexOf(n) + 1] : d);
  const src = path.resolve(ROOT, arg("--src", "app"));
  const out = path.resolve(ROOT, arg("--out", "dist/web"));
  if (out === src || src.startsWith(out + path.sep) || ROOT === out) { console.error("unsafe --out"); process.exit(2); }
  let res;
  try { res = build({ src, out, release: a.includes("--release") }); }
  catch (e) { console.error(`build-web: ${e.message}`); process.exit(2); }
  if (!res.ok) { console.error(`build-web: FAILED: ${res.reason}`); process.exit(res.code); }
  console.log(`build-web: ${res.files.length} files -> ${path.relative(ROOT, out)} (manifest: BUILD_MANIFEST.txt)`);
}
