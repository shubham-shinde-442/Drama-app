import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = (p) => fileURLToPath(new URL("../" + p, import.meta.url));
const manifest = JSON.parse(readFileSync(root("manifest.webmanifest"), "utf8"));
const sw = readFileSync(root("sw.js"), "utf8");

function pngSize(file) {
  const b = readFileSync(file);
  assert.equal(b.toString("latin1", 1, 4), "PNG");
  return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`;
}

test("every manifest icon exists, has its declared size and is precached", () => {
  for (const i of manifest.icons) {
    assert.ok(existsSync(root(i.src)), i.src + " missing");
    if (i.type === "image/png") assert.equal(pngSize(root(i.src)), i.sizes, i.src);
    assert.ok(sw.includes(`"${i.src}"`), i.src + " not in SW precache");
  }
});

test("manifest has 192 and 512 PNG 'any' icons and a 512 maskable one", () => {
  const has = (sz, purpose) => manifest.icons.some((i) => i.type === "image/png" && i.sizes === sz && i.purpose === purpose);
  assert.ok(has("192x192", "any") && has("512x512", "any") && has("512x512", "maskable"));
});

test("apple-touch-icon is 180x180 and precached", () => {
  assert.equal(pngSize(root("icons/apple-touch-icon.png")), "180x180");
  assert.ok(sw.includes('"icons/apple-touch-icon.png"'));
});

// Every module reachable from app.js must be precached, or an offline launch fails to load it.
test("service worker precaches every statically imported module", async () => {
  const { readFileSync } = await import("node:fs");
  const { dirname, join, relative } = await import("node:path");
  const root = new URL("..", import.meta.url).pathname;
  const shell = new Set([...readFileSync(join(root, "sw.js"), "utf8").matchAll(/"([^"]+\.js)"/g)].map((m) => m[1]));
  const seen = new Set();
  const walk = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    const src = readFileSync(join(root, file), "utf8");
    for (const m of src.matchAll(/(?:import|export)[^'"]*?from\s*["'](\.[^"']+)["']/g)) walk(relative(root, join(root, dirname(file), m[1])));
    for (const m of src.matchAll(/\bimport\s*\(\s*["'](\.[^"']+)["']\s*\)/g)) walk(relative(root, join(root, dirname(file), m[1]))); // W2-03 screen registry
  };
  walk("app.js");
  const missing = [...seen].filter((f) => !shell.has(f));
  assert.deepEqual(missing, []);
});

test("W2-03: SHELL precaches both fonts, every ui/ file and every stylesheet index.html links", () => {
  const shell = JSON.parse(sw.match(/const SHELL = (\[[\s\S]*?\]);/)[1].replace(/\s+/g, " "));
  for (const f of ["fonts/Outfit-Variable.woff2", "fonts/DMSans-Variable.woff2", "core/ics.js", "ui/reminders.js"]) assert.ok(shell.includes(f), f);
  for (const f of readdirSync(root("ui"))) assert.ok(shell.includes("ui/" + f), "ui/" + f);
  const html = readFileSync(root("index.html"), "utf8");
  for (const m of html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)) assert.ok(shell.includes(m[1]), m[1]);
  assert.match(sw, /CACHE = PREFIX \+ "v9"/);
});
