import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { build } from "../../scripts/build-web.mjs";

const SRC = path.resolve(import.meta.dirname, "..");
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "buildweb-"));
const quiet = { log: () => {} };

function listAll(d, b = "") {
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listAll(path.join(d, e.name), `${b}${e.name}/`) : [`${b}${e.name}`]);
}

test("clean build excludes tests/ and ships index.html", () => {
  const out = path.join(tmp(), "web");
  const r = build({ src: SRC, out, ...quiet });
  assert.equal(r.ok, true);
  const all = listAll(out);
  assert.ok(all.includes("index.html"));
  assert.ok(all.includes("BUILD_MANIFEST.txt"));
  assert.equal(all.filter((f) => f.startsWith("tests/")).length, 0);
});

test("planted .DS_Store, dotfile and .map are excluded", () => {
  const src = tmp();
  fs.cpSync(SRC, src, { recursive: true });
  fs.writeFileSync(path.join(src, ".DS_Store"), "x");
  fs.writeFileSync(path.join(src, "media/.DS_Store"), "x");
  fs.writeFileSync(path.join(src, ".env"), "x");
  fs.writeFileSync(path.join(src, "app.js.map"), "{}");
  const out = path.join(tmp(), "web");
  assert.equal(build({ src, out, ...quiet }).ok, true);
  const all = listAll(out);
  assert.ok(!all.some((f) => /(^|\/)\./.test(f) || f.endsWith(".map")), all.join());
});

test("manifest hashes and sizes match the output", () => {
  const out = path.join(tmp(), "web");
  build({ src: SRC, out, ...quiet });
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
  const src = tmp();
  fs.cpSync(SRC, src, { recursive: true });
  fs.writeFileSync(path.join(src, "media/orphan.mp4"), "x");
  const out = path.join(tmp(), "web");
  const r = build({ src, out, ...quiet });
  assert.equal(r.ok, false);
  assert.match(r.reason, /orphan\.mp4/);
  assert.equal(fs.existsSync(out), false);
});
