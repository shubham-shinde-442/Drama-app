// RT-03 regression tests for scripts/security/scan-secrets.mjs. Every fake secret is assembled at runtime,
// so this file holds no literal token shape (and the repo scan stays clean).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { scanText, scanRepo } from "../../scripts/security/scan-secrets.mjs";

const AL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const rnd = (n, seed = 13) => Array.from({ length: n }, (_, i) => AL[(i * 7919 + seed) % AL.length]).join("");
const j = (...p) => p.join("");
const hf = j("hf", "_", rnd(34));
const rules = (t) => scanText(t).map((h) => h.rule);
const flagged = (t) => scanText(t).length > 0;

test("control: an HF token on a short line is found", () => assert.ok(flagged(`x = "${hf}"`)));

test("RT-03a: a token on a very long (minified) line is found, also across a window boundary", () => {
  assert.ok(flagged("var a=1;".repeat(260) + `x="${hf}"`));
  for (const pad of [1990, 1995, 2000, 3995, 9000]) assert.ok(flagged("a".repeat(pad) + " " + hf + " ;"), `pad ${pad}`);
  const hits = scanText("q;".repeat(5000) + hf + ";" + hf);
  assert.equal(hits.length, 1, "one finding per rule per line"); assert.equal(hits[0].line, 1);
});

test("RT-03b: Stripe live secret/restricted keys and webhook secrets are found", () => {
  assert.deepEqual(rules(`const S = "${j("sk", "_live_", rnd(40))}"`), ["stripe-key"]);
  assert.deepEqual(rules(`R=${j("rk", "_live_", rnd(30))}`).slice(0, 1), ["stripe-key"]);
  assert.deepEqual(rules(`WEBHOOK = "${j("whsec", "_", rnd(32))}"`), ["stripe-webhook-secret"]);
});

test("RT-03c: JWTs (e.g. a Supabase service-role key) are found", () => {
  const jwt = j("eyJ", rnd(30), ".", "eyJ", rnd(60, 5), ".", rnd(43, 7));
  assert.ok(rules(`SUPABASE_SERVICE_ROLE_KEY="${jwt}"`).includes("jwt"));
  assert.ok(rules(`token: "${jwt}"`).includes("jwt"));
});

test("RT-03d: unquoted KEY=value (.env, .npmrc) with a secret-ish name is found", () => {
  assert.ok(flagged(`//registry.npmjs.org/:_authToken=${j("npm", "_", rnd(36))}`));
  assert.ok(rules(`API_KEY=${rnd(40)}`).includes("generic-high-entropy"));
  assert.ok(rules(`export STRIPE_SECRET=${rnd(32, 3)}`).includes("generic-high-entropy"));
  assert.ok(rules(`DB_PASSWORD = ${rnd(28, 9)}`).includes("generic-high-entropy"));
});

test("RT-03 false positives: ordinary code, docs and low-entropy values stay quiet", () => {
  const ok = [
    'token = "aaaaaaaaaaaaaaaaaaaaaaaaaaaa"',
    "const hf = 1; // hf_ prefix",
    "--color-token: red",
    "API_KEY=${API_KEY_FROM_ENVIRONMENT_VARIABLE}",
    "API_KEY=changeme",
    "SECRET_NAME=your-secret-name-goes-here-please",
    "const token = await getTokenFromSecureStorage(context);",
    "if (passwordInput.value.length > 0) passwordField = document.getElementById('password-field-element');",
    "apiKey: process.env.EXPO_PUBLIC_SOMETHING_VERY_LONG_NAME,",
    "eyJ is how a JWT starts; see docs.",
    "Use sk_live_ keys only on the server (Stripe).",
    "x".repeat(5000),
    "whsec_ prefix marks webhook secrets",
  ];
  for (const t of ok) assert.deepEqual(scanText(t), [], t.slice(0, 80));
});

test("RT-03 findings never carry the matched value", () => {
  for (const h of scanText(`a="${hf}"\nAPI_KEY=${rnd(40)}\n${j("whsec", "_", rnd(32))}`)) assert.deepEqual(Object.keys(h).sort(), ["line", "rule"]);
});

function repo(files) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "scanrepo-"));
  execFileSync("git", ["-C", d, "init", "-q"]);
  for (const [f, c] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), c); }
  return d;
}
const bom = (s, enc) => enc === "le" ? Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(s, "utf16le")])
  : Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from(s, "utf16le").swap16()]);

test("RT-03e/f: repo scan decodes UTF-16 files and flags keystores by name", () => {
  const d = repo({
    "notes-le.txt": bom(`hello\nx = "${hf}"\n`, "le"),
    "notes-be.txt": bom(`x = "${hf}"\n`, "be"),
    "nobom.txt": Buffer.from(`x = "${hf}"\n`, "utf16le"),
    "release.jks": Buffer.from([0, 1, 2, 3, 0xfe, 0xed]),
    "upload.pfx": Buffer.from([0x30, 0x82, 0, 0]),
    "a/upload.keystore": Buffer.from([0, 0]),
    "b/cert.p12": Buffer.from([0]),
    "c/AuthKey_ABC.p8": "x",
    "d/server.key": "x",
    "e/server.pem": "x",
    "ctl.txt": `x = "${hf}"\n`,
    "clean.txt": "nothing here\n",
    "image.bin": Buffer.from([0, 1, 2, 3, 4, 5, 0, 0, 9]),
  });
  const { findings } = scanRepo(d);
  const by = (f) => findings.filter((x) => x.file === f).map((x) => x.rule);
  assert.deepEqual(by("notes-le.txt"), ["huggingface-token"]);
  assert.equal(findings.find((x) => x.file === "notes-le.txt").line, 2);
  assert.deepEqual(by("notes-be.txt"), ["huggingface-token"]);
  assert.deepEqual(by("nobom.txt"), ["huggingface-token"]);
  for (const f of ["release.jks", "upload.pfx", "a/upload.keystore", "b/cert.p12", "c/AuthKey_ABC.p8", "d/server.key", "e/server.pem"]) assert.deepEqual(by(f), ["secret-file-tracked"], f);
  assert.deepEqual(by("ctl.txt"), ["huggingface-token"]);
  assert.deepEqual(by("clean.txt"), []); assert.deepEqual(by("image.bin"), []);
});

test("RT-03: allow-list still suppresses whole files, lines and rule:path entries", () => {
  const d = repo({ "a.txt": `x="${hf}"\n`, "b.txt": `ok\nAPI_KEY=${rnd(40)}\n`, "release.jks": Buffer.from([0]), "c.txt": `y="${hf}"\n` });
  const { findings } = scanRepo(d, ["a.txt", "b.txt:2", "secret-file:release.jks", "huggingface-token:c.txt"]);
  assert.deepEqual(findings, []);
  assert.equal(scanRepo(d, []).findings.length, 4);
});
