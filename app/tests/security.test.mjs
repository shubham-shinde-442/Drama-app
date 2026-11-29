import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkBundle } from "../../scripts/security/check-bundle.mjs";
import { scanText, scanRepo } from "../../scripts/security/scan-secrets.mjs";

const repo = fileURLToPath(new URL("../../", import.meta.url));
const SERIES = { title: "S", aiLabel: "AI", freeEpisodes: 1 };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "sec-"));
const w = (d, f, c = "x") => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), c); };

function bundle(extra = {}, catalog) {
  const d = tmp();
  for (const f of ["index.html", "app.js", "sw.js"]) w(d, f);
  w(d, "data/catalog.json", JSON.stringify(catalog || { schema: 2, series: SERIES, episodes: [{ n: 1, title: "a", video: "media/a.mp4", poster: "media/a.jpg", captions: "media/a.vtt" }, { n: 2 }] }));
  for (const f of ["a.mp4", "a.jpg", "a.vtt"]) w(d, "media/" + f);
  for (const [f, c] of Object.entries(extra)) w(d, f, c);
  return d;
}
const msgs = (r) => r.problems.map((p) => `${p.file}: ${p.msg}`).join("\n");

test("bundle: clean bundle passes", () => assert.equal(checkBundle(bundle()).problems.length, 0));
test("bundle: the real app/ passes in dev mode", () => {
  const r = checkBundle(path.join(repo, "app"));
  assert.equal(r.problems.length, 0, msgs(r));
});
test("bundle: unknown file, source map, env and key files are rejected", () => {
  const r = checkBundle(bundle({ "notes.txt": "", "app.js.map": "", ".env": "", "core/deploy.pem": "", "data/secret.json": "" }));
  const m = msgs(r);
  for (const f of ["notes.txt", "app.js.map", ".env", "core/deploy.pem", "data/secret.json"]) assert.match(m, new RegExp(f.replace(".", "\\.")));
  assert.match(m, /source map/);
});
test("bundle: unreferenced media is rejected", () => {
  assert.match(msgs(checkBundle(bundle({ "media/future-ep9.mp4": "" }))), /media\/future-ep9\.mp4: media not referenced/);
});
test("bundle: catalog pointing at a missing file is rejected", () => {
  const d = bundle({}, { schema: 2, series: SERIES, episodes: [{ n: 1, title: "a", video: "media/nope.mp4", captions: "burned" }] });
  assert.match(msgs(checkBundle(d)), /missing file/);
});
test("bundle: --release rejects placeholder media, tests/ and TEST ONLY", () => {
  const d = bundle({ "tests/x.test.mjs": "" }, { schema: 2, series: SERIES, episodes: [{ n: 1, title: "TEST ONLY", placeholder: true, video: "media/a.mp4", poster: "media/a.jpg", captions: "media/a.vtt" }] });
  assert.equal(checkBundle(d).problems.some((p) => /placeholder/.test(p.msg)), false);
  const m = msgs(checkBundle(d, { release: true }));
  assert.match(m, /placeholder/); assert.match(m, /tests must not ship/); assert.match(m, /TEST ONLY/);
});
test("bundle: symlinks are rejected", () => {
  const d = bundle(); fs.symlinkSync("/etc/hosts", path.join(d, "core-link.js"));
  assert.match(msgs(checkBundle(d)), /symlink/);
});

test("bundle RT-02: media referenced only by a coming-soon row is not counted, even in --release", () => {
  const cat = { schema: 2, series: { title: "S", aiLabel: "AI", freeEpisodes: 1 }, episodes: [
    { n: 1, title: "a", video: "media/a.mp4", poster: "media/a.jpg", captions: "media/a.vtt" },
    { n: 2, title: "Coming soon", captions: "media/b.vtt", poster: "media/b.jpg" }] };
  const d = bundle({ "media/b.vtt": "WEBVTT\n\nSPOILER", "media/b.jpg": "j" }, cat);
  for (const release of [false, true]) {
    const m = msgs(checkBundle(d, { release }));
    assert.match(m, /media\/b\.vtt: media not referenced/); assert.match(m, /media\/b\.jpg: media not referenced/);
  }
});
test("bundle RT-02: an invalid catalog is reported", () => {
  assert.match(msgs(checkBundle(bundle({}, { episodes: [{ n: 1, video: "media/a.mp4" }] }))), /catalog invalid/);
});

test("secrets: detects known token shapes without returning values", () => {
  const fake = ["hf_", "a".repeat(34)].join("");
  const aws = ["AKIA", "ABCDEFGHIJKLMNOP"].join("");
  const pk = ["-----BEGIN ", "PRIVATE KEY-----"].join("");
  const hits = scanText([`x = "${fake}"`, `k=${aws}`, pk, "api_key = \"" + "Zx9qL2mV8bT4nR7wY1cD5hJ0" + "\""].join("\n"));
  assert.deepEqual(hits.map((h) => h.rule), ["huggingface-token", "aws-access-key", "private-key", "generic-high-entropy"]);
  for (const h of hits) assert.deepEqual(Object.keys(h).sort(), ["line", "rule"]);
});
test("secrets: ordinary text and low-entropy assignments are not flagged", () => {
  assert.equal(scanText("token = \"aaaaaaaaaaaaaaaaaaaaaaaaaaaa\"\nconst hf = 1; // hf_ prefix\n--color-token: red").length, 0);
});
test("secrets: the repo itself has no findings", () => {
  const allowFile = path.join(repo, "scripts/security/secrets-allowlist.txt");
  const allow = fs.readFileSync(allowFile, "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  const r = scanRepo(repo, allow);
  assert.equal(r.findings.length, 0, r.findings.map((f) => `${f.file}:${f.line} ${f.rule}`).join("\n"));
});

test("serve.mjs: does not follow a symlink out of the root", async () => {
  const outside = tmp(); w(outside, "secret.txt", "TOP-SECRET");
  const root = tmp(); w(root, "index.html", "<p>ok</p>");
  fs.symlinkSync(path.join(outside, "secret.txt"), path.join(root, "leak.txt"));
  fs.symlinkSync(outside, path.join(root, "leakdir"));
  const port = 20000 + Math.floor(Math.random() * 20000);
  const p = spawn(process.execPath, [path.join(repo, "docs/app/tools/serve.mjs"), String(port), root], { stdio: ["ignore", "pipe", "inherit"] });
  try {
    await new Promise((res, rej) => { p.stdout.once("data", res); p.once("error", rej); p.once("exit", () => rej(new Error("server exited"))); });
    const get = (u) => new Promise((res, rej) => http.get({ host: "127.0.0.1", port, path: u }, (r) => { let b = ""; r.on("data", (c) => (b += c)); r.on("end", () => res({ s: r.statusCode, b })); }).on("error", rej));
    const ok = await get("/index.html"); assert.equal(ok.s, 200);
    for (const u of ["/leak.txt", "/leakdir/secret.txt", "/..%2f" + path.basename(outside) + "/secret.txt", "/%2e%2e/secret.txt", "/..%5csecret.txt"]) {
      const r = await get(u); assert.ok([403, 404].includes(r.s), `${u} -> ${r.s}`); assert.ok(!r.b.includes("TOP-SECRET"), u);
    }
  } finally { p.kill(); }
});
