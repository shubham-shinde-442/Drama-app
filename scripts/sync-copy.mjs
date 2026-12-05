#!/usr/bin/env node
// Copy the one copy source (app/data/copy.json) to the native mirror (native/src/data/copy.json), byte for byte.
// ADR-010 decision 4. Plain copy, no transform. Refuses to run if the source is not a JSON object of string values.
// Usage: node scripts/sync-copy.mjs
import { copyFileSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SRC = fileURLToPath(new URL("../app/data/copy.json", import.meta.url));
const DST = fileURLToPath(new URL("../native/src/data/copy.json", import.meta.url));

function fail(msg) {
  console.error(`sync-copy: ${msg}; native mirror not written.`);
  process.exit(1);
}

let data;
try {
  data = JSON.parse(readFileSync(SRC, "utf8"));
} catch (e) {
  fail(`${SRC} is not valid JSON (${e.message})`);
}
if (data === null || typeof data !== "object" || Array.isArray(data)) fail(`${SRC} must be a JSON object`);
const bad = Object.keys(data).filter((k) => typeof data[k] !== "string");
if (bad.length) fail(`non-string values for: ${bad.slice(0, 10).join(", ")}`);

copyFileSync(SRC, DST);
console.log(`sync-copy: ${Object.keys(data).length} keys -> native/src/data/copy.json`);
