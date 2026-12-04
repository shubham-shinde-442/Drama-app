// RT-12 / RT-13 regression tests for docs/app/tools/serve.mjs (the local dev server).
// Each test starts its own server on a random high port (never 8090, the owner's server) and stops it.
// Every temp dir and child process is tracked and removed/killed in after(), even when a test fails.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("../../", import.meta.url));
const SERVE = process.env.SERVE_UNDER_TEST || path.join(repo, "docs/app/tools/serve.mjs");
const dirs = [], procs = new Set();
const tmp = () => { const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "serve-"))); dirs.push(d); return d; };
/** spawn + track; the process leaves the set when it exits. */
const track = (p) => { procs.add(p); p.once("exit", () => procs.delete(p)); return p; };
const stop = (p) => new Promise((res) => { if (p.exitCode !== null || p.signalCode !== null) return res(); p.once("exit", () => res()); p.kill(); });
after(async () => {
  await Promise.all([...procs].map(stop));
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true });
});
const w = (d, f, c = "x") => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), c); };

async function withServer(root, fn) {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const p = track(spawn(process.execPath, [SERVE, String(port), root], { stdio: ["ignore", "pipe", "inherit"] }));
  try {
    await new Promise((res, rej) => { p.stdout.once("data", res); p.once("error", rej); p.once("exit", () => rej(new Error("server exited"))); });
    const get = (u, headers = {}, method = "GET") => new Promise((res, rej) => {
      const q = http.request({ host: "127.0.0.1", port, path: u, headers, method }, (r) => {
        let b = ""; r.on("data", (c) => (b += c)); r.on("error", () => {}); r.on("close", () => res({ s: r.statusCode, h: r.headers, b }));
      });
      q.on("error", rej); q.end();
    });
    await fn(get, port);
  } finally { await stop(p); }
}

test("RT-13: dotfiles, .env, .git, tests/ and source maps are 404 (also with odd case/encoding)", async () => {
  const root = tmp();
  w(root, "index.html", "<p>ok</p>"); w(root, ".env", "SECRET=1"); w(root, ".git/config", "cfg"); w(root, "core/.hidden.js", "h");
  w(root, "tests/state.test.mjs", "test"); w(root, "app.js.map", "{}"); w(root, "app.js", "ok"); w(root, "core/x.JS.MAP", "{}");
  await withServer(root, async (get) => {
    assert.equal((await get("/index.html")).s, 200);
    assert.equal((await get("/app.js")).s, 200);
    for (const u of ["/.env", "/%2eenv", "/.git/config", "/core/.hidden.js", "/tests/state.test.mjs", "/TESTS/state.test.mjs", "/Tests/", "/app.js.map", "/core/x.JS.MAP", "/core/../.env"]) {
      const r = await get(u); assert.equal(r.s, 404, `${u} -> ${r.s}`); assert.ok(!/SECRET|cfg|test|\{\}/.test(r.b), u);
    }
  });
});

test("RT-13: a symlink inside root to a hidden or tests file is refused; type comes from the real file", async () => {
  const root = tmp();
  w(root, "index.html", "<p>ok</p>"); w(root, ".env", "SECRET=1"); w(root, "upload.txt", "<script>alert(1)</script>");
  fs.symlinkSync(path.join(root, ".env"), path.join(root, "env.js"));
  fs.symlinkSync(path.join(root, "upload.txt"), path.join(root, "evil.html"));
  await withServer(root, async (get) => {
    const e = await get("/env.js"); assert.equal(e.s, 404); assert.ok(!e.b.includes("SECRET"));
    const r = await get("/evil.html");
    assert.notEqual(r.h["content-type"], "text/html; charset=utf-8");
    assert.equal(r.h["x-content-type-options"], "nosniff");
    const up = await get("/INDEX.HTML");
    if (up.s === 200) assert.match(up.h["content-type"], /^text\/html/); // case-insensitive file systems
  });
});

test("RT-13: security headers from headers.example are sent; Range and HEAD still work", async () => {
  const root = tmp(); w(root, "index.html", "<p>ok</p>"); w(root, "media/v.mp4", "0123456789");
  await withServer(root, async (get) => {
    const r = await get("/");
    assert.equal(r.s, 200);
    assert.match(r.h["content-security-policy"], /default-src 'none'/);
    assert.match(r.h["content-security-policy"], /frame-ancestors 'none'/);
    assert.equal(r.h["x-content-type-options"], "nosniff");
    assert.equal(r.h["referrer-policy"], "no-referrer");
    assert.match(r.h["permissions-policy"], /camera=\(\)/);
    assert.equal(r.h["cross-origin-opener-policy"], "same-origin");
    assert.equal(r.h["strict-transport-security"], undefined, "no HSTS on plain-http localhost");
    // the CSP header equals the app's meta CSP plus frame-ancestors (SECURITY_HEADERS.md)
    const meta = fs.readFileSync(path.join(repo, "app/index.html"), "utf8").match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
    assert.equal(r.h["content-security-policy"], `${meta}; frame-ancestors 'none'`);
    const part = await get("/media/v.mp4", { Range: "bytes=2-4" });
    assert.equal(part.s, 206); assert.equal(part.b, "234"); assert.equal(part.h["content-range"], "bytes 2-4/10");
    assert.equal(part.h["x-content-type-options"], "nosniff");
    const tail = await get("/media/v.mp4", { Range: "bytes=-3" }); assert.equal(tail.b, "789");
    assert.equal((await get("/media/v.mp4", { Range: "bytes=20-" })).s, 416);
    const head = await get("/media/v.mp4", {}, "HEAD"); assert.equal(head.s, 200); assert.equal(head.h["content-length"], "10"); assert.equal(head.b, "");
  });
});

test("RT-12: openInside refuses a file swapped for an outside symlink between the check and the open", async () => {
  const { openInside } = await import(SERVE);
  const outside = tmp(); w(outside, "secret.txt", "TOP SECRET");
  const root = tmp(); w(root, "race.txt", "harmless"); w(root, "d/f.txt", "inner");
  const swap = () => { fs.rmSync(path.join(root, "race.txt")); fs.symlinkSync(path.join(outside, "secret.txt"), path.join(root, "race.txt")); };
  const r = await openInside(root, path.join(root, "race.txt"), { afterCheck: swap });
  assert.equal(r.fh, undefined); assert.ok([403, 404].includes(r.status), String(r.status));
  // a directory swapped for a symlink to outside
  fs.mkdirSync(path.join(outside, "d")); w(outside, "d/f.txt", "TOP SECRET");
  const swapDir = () => { fs.rmSync(path.join(root, "d"), { recursive: true }); fs.symlinkSync(path.join(outside, "d"), path.join(root, "d")); };
  const r2 = await openInside(root, path.join(root, "d/f.txt"), { afterCheck: swapDir });
  assert.equal(r2.fh, undefined); assert.ok([403, 404].includes(r2.status), String(r2.status));
  // the normal case opens the file
  w(root, "ok.txt", "fine");
  const ok = await openInside(root, path.join(root, "ok.txt"));
  assert.ok(ok.fh); assert.equal(ok.st.size, 4); await ok.fh.close();
});

test("RT-12: no outside bytes leak while a file flips between a file and an outside symlink", async () => {
  const outside = tmp(); w(outside, "secret.txt", "TOP SECRET");
  const root = tmp(); w(root, "index.html", "ok");
  const flip = track(spawn(process.execPath, ["-e", `
    const fs = require("fs"); const [f, t] = process.argv.slice(1); const end = Date.now() + 2500;
    while (Date.now() < end) { try { fs.rmSync(f, { force: true }); fs.writeFileSync(f, "harmless\\n"); fs.rmSync(f, { force: true }); fs.symlinkSync(t, f); } catch {} }
    fs.rmSync(f, { force: true });`, path.join(root, "race.txt"), path.join(outside, "secret.txt")]));
  let leaked = 0, reqs = 0;
  try {
    await withServer(root, async (get) => {
      const t0 = Date.now();
      while (Date.now() - t0 < 2000) {
        const rs = await Promise.all(Array.from({ length: 8 }, () => get("/race.txt").catch(() => ({ b: "" }))));
        reqs += rs.length; leaked += rs.filter((r) => r.b.includes("TOP SECRET")).length;
      }
    });
  } finally { await stop(flip); }
  assert.ok(reqs > 50, `only ${reqs} requests`);
  assert.equal(leaked, 0, `${leaked}/${reqs} responses leaked the outside file`);
});
