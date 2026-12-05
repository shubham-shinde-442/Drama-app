// Deploy-bundle gate (Phase A). Usage: node scripts/security/check-bundle.mjs [--dir app] [--release]
// Fails (exit 1) on: files outside the allow-list, source maps, secret-like file names,
// media files not referenced by a RELEASED catalog episode (validateCatalog; coming-soon rows reference nothing), and (with --release) TEST ONLY/placeholder media or tests/ in the bundle.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { releasedMedia } from "./release-media.mjs";

const ALLOWED_TOP = new Set(["index.html", "app.js", "player.js", "dialog.js", "style.css", "tokens.css", "sw.js", "icon.svg", "manifest.webmanifest"]);
const ALLOWED_DIRS = { core: /\.js$/, data: /^(catalog|copy)\.json$/, icons: /\.png$/, ui: /\.(js|css)$/, media: /\.(mp4|jpg|vtt)$/, fonts: /^((Outfit|DMSans)-Variable\.woff2|OFL-(Outfit|DMSans)\.txt)$/, tests: /\.(mjs|js)$/ };
const SECRET_NAME = /(^\.env)|(\.(pem|key|p8|p12|pfx|keystore|jks)$)|(^id_(rsa|ed25519|ecdsa))|((^|[-_.])(token|secret|credential)s?[-_.]?\w*\.(json|txt|env|ya?ml|ini)$)/i;

function walk(dir, base = "") {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...walk(path.join(dir, e.name), rel));
    else out.push({ rel, symlink: e.isSymbolicLink() });
  }
  return out;
}

export function checkBundle(dir, { release = false } = {}) {
  const problems = [];
  const add = (file, msg) => problems.push({ file, msg });
  const files = walk(dir);
  for (const { rel, symlink } of files) {
    const parts = rel.split("/");
    const name = parts[parts.length - 1];
    if (symlink) add(rel, "symlink in bundle");
    if (/\.map$/i.test(name)) add(rel, "source map");
    if (name === ".DS_Store") { if (release) add(rel, "OS metadata file"); continue; }
    if (name.startsWith(".")) add(rel, "hidden file");
    else if (SECRET_NAME.test(name)) add(rel, "secret-like file name");
    if (parts.length === 1) {
      if (!ALLOWED_TOP.has(name)) add(rel, "not in allow-list");
    } else if (parts.length === 2 && ALLOWED_DIRS[parts[0]]) {
      if (!ALLOWED_DIRS[parts[0]].test(name)) add(rel, "not in allow-list");
    } else add(rel, "not in allow-list");
  }
  if (release && files.some((f) => f.rel.startsWith("tests/"))) add("tests/", "tests must not ship in a release bundle (exclude from deploy)");
  // catalog references
  let catalog = null;
  try { catalog = JSON.parse(fs.readFileSync(path.join(dir, "data/catalog.json"), "utf8")); }
  catch { add("data/catalog.json", "missing or invalid catalog"); }
  let referenced = new Set();
  if (catalog) {
    const m = releasedMedia(catalog);
    if (!m.ok) add("data/catalog.json", `catalog invalid: ${m.errors.slice(0, 3).join("; ")}`);
    referenced = m.referenced;
    for (const f of referenced) if (!fs.existsSync(path.join(dir, f))) add(f, "catalog references missing file");
    if (release && m.ok) for (const s of m.catalog.series) for (const ep of s.episodes) if (ep.placeholder) add(`${s.id} episode ${ep.n}`, "placeholder/TEST ONLY media in release");
    if (release && JSON.stringify(catalog).match(/TEST ONLY/i)) add("data/catalog.json", "TEST ONLY marker in catalog");
  }
  for (const { rel } of files) if (rel.startsWith("media/") && !referenced.has(rel)) add(rel, "media not referenced by catalog");
  return { problems, fileCount: files.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const di = a.indexOf("--dir");
  const dir = path.resolve(di >= 0 ? a[di + 1] : fileURLToPath(new URL("../../app", import.meta.url)));
  const release = a.includes("--release");
  const { problems, fileCount } = checkBundle(dir, { release });
  for (const p of problems) console.log(`FAIL ${p.file}: ${p.msg}`);
  console.log(`check-bundle: ${fileCount} files, ${problems.length} problem(s)${release ? " (release mode)" : ""}`);
  process.exit(problems.length ? 1 : 0);
}
