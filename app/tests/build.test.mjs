import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { build, safeOutDir } from "../../scripts/build-web.mjs";

const SRC = path.resolve(import.meta.dirname, "..");
const REPO = path.resolve(SRC, "..");
const tmp = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "buildweb-")));
const quiet = { log: () => {} };
// every build in this file writes into a throw-away "dist" root (RT-01: out must be inside distRoot)
const outIn = () => { const distRoot = tmp(); return { distRoot, out: path.join(distRoot, "web") }; };

function listAll(d, b = "") {
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listAll(path.join(d, e.name), `${b}${e.name}/`) : [`${b}${e.name}`]);
}
// app/ copy without the 17 MB of media and without tests/; tiny stand-in media files instead
function miniApp(dir = tmp()) {
  fs.cpSync(SRC, dir, { recursive: true, filter: (s) => { const r = path.relative(SRC, s); return !(r.startsWith("media" + path.sep) || r === "tests" || r.startsWith("tests" + path.sep)); } });
  fs.mkdirSync(path.join(dir, "media"), { recursive: true });
  for (const n of [1, 2, 3]) for (const x of ["mp4", "jpg", "vtt"]) fs.writeFileSync(path.join(dir, `media/ep${n}.${x}`), "x");
  return dir;
}
const editCatalog = (src, fn) => {
  const f = path.join(src, "data/catalog.json");
  const c = JSON.parse(fs.readFileSync(f, "utf8")); fn(c); fs.writeFileSync(f, JSON.stringify(c));
};

test("clean build excludes tests/ and ships index.html", () => {
  const { out, distRoot } = outIn();
  const r = build({ src: SRC, out, distRoot, ...quiet });
  assert.equal(r.ok, true, r.reason);
  const all = listAll(out);
  assert.ok(all.includes("index.html"));
  assert.ok(all.includes("BUILD_MANIFEST.txt"));
  assert.equal(all.filter((f) => f.startsWith("tests/")).length, 0);
});

test("planted .DS_Store, dotfile and .map are excluded", () => {
  const src = miniApp();
  fs.writeFileSync(path.join(src, ".DS_Store"), "x");
  fs.writeFileSync(path.join(src, "media/.DS_Store"), "x");
  fs.writeFileSync(path.join(src, ".env"), "x");
  fs.writeFileSync(path.join(src, "app.js.map"), "{}");
  const { out, distRoot } = outIn();
  assert.equal(build({ src, out, distRoot, ...quiet }).ok, true);
  const all = listAll(out);
  assert.ok(!all.some((f) => /(^|\/)\./.test(f) || f.endsWith(".map")), all.join());
});

test("manifest hashes and sizes match the output", () => {
  const { out, distRoot } = outIn();
  build({ src: SRC, out, distRoot, ...quiet });
  const rows = fs.readFileSync(path.join(out, "BUILD_MANIFEST.txt"), "utf8").trim().split("\n").slice(1);
  assert.ok(rows.length > 10);
  for (const row of rows) {
    const [f, size, sha] = row.split("\t");
    const buf = fs.readFileSync(path.join(out, f));
    assert.equal(Number(size), buf.length, f);
    assert.equal(sha, crypto.createHash("sha256").update(buf).digest("hex"), f);
  }
});

test("refuses to build with unreferenced media", () => {
  const src = miniApp();
  fs.writeFileSync(path.join(src, "media/orphan.mp4"), "x");
  const { out, distRoot } = outIn();
  const r = build({ src, out, distRoot, ...quiet });
  assert.equal(r.ok, false);
  assert.match(r.reason, /orphan\.mp4/);
  assert.equal(fs.existsSync(out), false);
});

// ---- RT-01: --out must stay inside <repo>/dist ----
test("RT-01 safeOutDir: refuses /, the repo, app/, native/, dist itself, ancestors and anything outside dist", () => {
  const root = tmp();
  for (const d of ["dist", "app", "native", ".git"]) fs.mkdirSync(path.join(root, d));
  const dist = path.join(root, "dist");
  for (const bad of ["/", root, path.dirname(root), path.join(root, "app"), path.join(root, "native"), path.join(root, ".git"),
    dist, path.join(root, "dist-other"), path.join(root, "dist/../native"), path.join(root, "../victim"), os.homedir()]) {
    assert.throws(() => safeOutDir(dist, bad), /unsafe --out/, bad);
  }
  assert.equal(safeOutDir(dist, path.join(dist, "web")), path.join(fs.realpathSync(dist), "web"));
  assert.equal(safeOutDir(dist, path.join(dist, "a/b")), path.join(fs.realpathSync(dist), "a/b"));
});

test("RT-01 safeOutDir: a symlink inside dist that points outside is refused", () => {
  const root = tmp(); const dist = path.join(root, "dist"); fs.mkdirSync(dist);
  const victim = tmp(); fs.writeFileSync(path.join(victim, "precious.txt"), "owner data");
  fs.symlinkSync(victim, path.join(dist, "web"));
  assert.throws(() => safeOutDir(dist, path.join(dist, "web")), /unsafe --out/);
  assert.throws(() => safeOutDir(dist, path.join(dist, "web/sub")), /unsafe --out/);
  // dist itself a symlink to somewhere else
  const root2 = tmp(); fs.symlinkSync(victim, path.join(root2, "dist"));
  assert.throws(() => safeOutDir(path.join(root2, "dist"), path.join(root2, "dist/web")), /unsafe --out/);
  assert.equal(fs.readFileSync(path.join(victim, "precious.txt"), "utf8"), "owner data");
});

test("RT-01 safeOutDir: an existing non-empty folder that is not a previous build is refused", () => {
  const dist = tmp();
  fs.mkdirSync(path.join(dist, "notes")); fs.writeFileSync(path.join(dist, "notes/todo.txt"), "keep");
  assert.throws(() => safeOutDir(dist, path.join(dist, "notes")), /not a previous build/);
  fs.writeFileSync(path.join(dist, "file.txt"), "x");
  assert.throws(() => safeOutDir(dist, path.join(dist, "file.txt")), /unsafe --out/);
  fs.mkdirSync(path.join(dist, "empty"));
  assert.doesNotThrow(() => safeOutDir(dist, path.join(dist, "empty")));
});

test("RT-01 build(): never deletes a folder outside distRoot; rebuilding over a previous build works", () => {
  const { distRoot, out } = outIn();
  const victim = tmp(); fs.writeFileSync(path.join(victim, "precious.txt"), "owner data");
  const src = miniApp();
  assert.throws(() => build({ src, out: victim, distRoot, ...quiet }), /unsafe --out/);
  assert.ok(fs.existsSync(path.join(victim, "precious.txt")));
  assert.equal(build({ src, out, distRoot, ...quiet }).ok, true);
  fs.writeFileSync(path.join(out, "stale.txt"), "old");
  assert.equal(build({ src, out, distRoot, ...quiet }).ok, true);
  assert.equal(fs.existsSync(path.join(out, "stale.txt")), false);
});

// CLI runs a COPY of the scripts in a sandbox repo, so a regression can never touch this repo
function sandboxRepo() {
  const root = tmp();
  fs.cpSync(path.join(REPO, "scripts/build-web.mjs"), path.join(root, "scripts/build-web.mjs"));
  fs.cpSync(path.join(REPO, "scripts/security"), path.join(root, "scripts/security"), { recursive: true });
  miniApp(path.join(root, "app"));
  fs.mkdirSync(path.join(root, "native/src"), { recursive: true }); fs.writeFileSync(path.join(root, "native/src/App.tsx"), "source");
  return root;
}
test("RT-01 CLI: --out native, --out ../sibling and --out . are refused with exit 2 and delete nothing", () => {
  const root = sandboxRepo();
  const sib = path.join(path.dirname(root), path.basename(root) + "-victim");
  fs.mkdirSync(sib); fs.writeFileSync(path.join(sib, "precious.txt"), "owner data");
  for (const o of ["native", `../${path.basename(sib)}`, ".", "app", "dist"]) {
    const r = spawnSync(process.execPath, [path.join(root, "scripts/build-web.mjs"), "--out", o], { encoding: "utf8" });
    assert.equal(r.status, 2, `${o}: ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, /unsafe --out/);
  }
  assert.ok(fs.existsSync(path.join(root, "native/src/App.tsx")));
  assert.ok(fs.existsSync(path.join(root, "app/index.html")));
  assert.ok(fs.existsSync(path.join(sib, "precious.txt")));
  const ok = spawnSync(process.execPath, [path.join(root, "scripts/build-web.mjs")], { encoding: "utf8" });
  assert.equal(ok.status, 0, ok.stderr);
  assert.ok(fs.existsSync(path.join(root, "dist/web/index.html")));
});

// ---- RT-02: only RELEASED (playable) episodes may reference shipped media ----
test("RT-02 build(): captions/poster on a coming-soon row count as unreferenced and are refused", () => {
  const src = miniApp();
  editCatalog(src, (c) => { c.series[0].episodes[3] = { n: 4, title: "Coming soon", captions: "media/ep4.vtt", poster: "media/ep4.jpg" }; });
  fs.writeFileSync(path.join(src, "media/ep4.vtt"), "WEBVTT\n\n00:00.000 --> 00:05.000\nSPOILER\n");
  fs.writeFileSync(path.join(src, "media/ep4.jpg"), "j");
  const { out, distRoot } = outIn();
  const r = build({ src, out, distRoot, ...quiet });
  assert.equal(r.ok, false);
  assert.match(r.reason, /media\/ep4\.vtt/); assert.match(r.reason, /media\/ep4\.jpg/);
  assert.equal(fs.existsSync(out), false);
});
test("RT-02 build(): an invalid catalog is refused (the app would not play it either)", () => {
  const src = miniApp();
  editCatalog(src, (c) => { delete c.series[0].title; });
  const { out, distRoot } = outIn();
  const r = build({ src, out, distRoot, ...quiet });
  assert.equal(r.ok, false); assert.match(r.reason, /catalog/);
});
test("RT-02 build(): local sources[] of a released episode are referenced (not refused)", () => {
  const src = miniApp();
  editCatalog(src, (c) => { c.series[0].episodes[0].sources = [{ src: "media/ep1-720.mp4", type: "video/mp4" }]; });
  fs.writeFileSync(path.join(src, "media/ep1-720.mp4"), "v");
  const { out, distRoot } = outIn();
  const r = build({ src, out, distRoot, ...quiet });
  assert.equal(r.ok, true, r.reason);
  assert.ok(fs.existsSync(path.join(out, "media/ep1-720.mp4")));
});

// ---- integration note 1: test-only and unreferenced modules must not ship ----
test("build ships only modules reachable from app.js / sw.js SHELL: no fakes, sync, ports, accounts", () => {
  const { out, distRoot } = outIn();
  const r = build({ src: SRC, out, distRoot, ...quiet });
  assert.equal(r.ok, true, r.reason);
  const all = listAll(out);
  for (const f of ["core/fakes.js", "core/sync.js", "core/ports.js", "core/accounts.js"]) assert.ok(!all.includes(f), f);
  for (const f of ["app.js", "player.js", "dialog.js", "core/catalog.js", "core/report.js", "core/entitlements.js", "sw.js"]) assert.ok(all.includes(f), f);
  // every SHELL entry exists in the output (the service worker install would fail otherwise)
  const sw = fs.readFileSync(path.join(SRC, "sw.js"), "utf8");
  const shell = JSON.parse(sw.match(/const SHELL = (\[[\s\S]*?\]);/)[1].replace(/\s+/g, " "));
  for (const s of shell) if (s !== "./") assert.ok(all.includes(s), `SHELL ${s}`);
});
test("build drops a planted unreferenced module and refuses when the app imports the test-only fakes", () => {
  const src = miniApp();
  fs.writeFileSync(path.join(src, "core/extra.js"), "export const x = 1;\n");
  let { out, distRoot } = outIn();
  assert.equal(build({ src, out, distRoot, ...quiet }).ok, true);
  assert.ok(!fs.existsSync(path.join(out, "core/extra.js")));
  fs.appendFileSync(path.join(src, "app.js"), '\nimport { x } from "./core/fakes.js";\n');
  ({ out, distRoot } = outIn());
  const r = build({ src, out, distRoot, ...quiet });
  assert.equal(r.ok, false); assert.match(r.reason, /test-only/);
});
test("build refuses when an import points at a missing module or outside src", () => {
  const src = miniApp();
  fs.appendFileSync(path.join(src, "app.js"), '\nimport "./core/nope.js";\n');
  let { out, distRoot } = outIn();
  let r = build({ src, out, distRoot, ...quiet });
  assert.equal(r.ok, false); assert.match(r.reason, /nope\.js/);
  const src2 = miniApp();
  fs.appendFileSync(path.join(src2, "app.js"), '\nimport "../scripts/x.js";\n');
  ({ out, distRoot } = outIn());
  r = build({ src: src2, out, distRoot, ...quiet });
  assert.equal(r.ok, false); assert.match(r.reason, /outside/);
});

test("v3 releasedMedia: every series' poster, heroArt and released episodes are referenced; coming-soon rows are not", async () => {
  const { releasedMedia } = await import("../../scripts/security/release-media.mjs");
  const m = releasedMedia({ schema: 3, app: { name: "APP NAME" }, series: [
    { id: "a", title: "A", aiLabel: "AI", freeEpisodes: 0, poster: "media/a.jpg", heroArt: "media/a-hero.jpg", episodes: [{ n: 1, title: "1", video: "media/a1.mp4", captions: "media/a1.vtt" }] },
    { id: "b", title: "B", aiLabel: "AI", freeEpisodes: 0, poster: "media/b.jpg", episodes: [{ n: 1, title: "1", video: "media/b1.mp4", captions: "burned" }, { n: 2, title: "Soon", poster: "media/b2.jpg", captions: "media/b2.vtt" }] },
  ] });
  assert.equal(m.ok, true, m.errors.join());
  assert.deepEqual([...m.referenced].sort(), ["media/a-hero.jpg", "media/a.jpg", "media/a1.mp4", "media/a1.vtt", "media/b.jpg", "media/b1.mp4"]);
});
