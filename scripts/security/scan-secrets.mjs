// Secret scan of git-tracked files. Prints file:line and rule only, NEVER the matched value.
// Usage: node scripts/security/scan-secrets.mjs [--allow scripts/security/secrets-allowlist.txt]
// Allow-list lines: "path" (whole file) or "path:line" or "rule:path". Comments start with #.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const RULES = [
  ["huggingface-token", /\bhf_[A-Za-z0-9]{30,}\b/],
  ["aws-access-key", /\b(AKIA|ASIA)[0-9A-Z]{16}\b/],
  ["private-key", /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/],
  ["github-token", /\b(ghp|gho|ghs|ghu)_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{50,}\b/],
  ["slack-token", /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ["api-key-sk", /\bsk-[A-Za-z0-9_-]{32,}\b/],
  ["google-api-key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["stripe-key", /\b[sr]k_live_[A-Za-z0-9]{20,}\b/],
  ["stripe-webhook-secret", /\bwhsec_[A-Za-z0-9+\/=]{24,}/],
  ["razorpay-key", /\brzp_(?:live|test)_[A-Za-z0-9]{14,}\b/],
  ["npm-token", /\bnpm_[A-Za-z0-9]{36,}\b/],
  ["jwt", /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
];
const NAME = "secret|token|passw(?:or)?d|api[_-]?key|private[_-]?key|access[_-]?key|auth[_-]?key";
const GENERIC = new RegExp(`(?:${NAME})\\s*[:=]\\s*["']([A-Za-z0-9+\\/_=-]{24,})["']`, "i");
// unquoted .env / .npmrc style: KEY=value as the whole line (value has letters AND digits, no ${...} reference)
const GENERIC_ENV = new RegExp(`^\\s*(?:export\\s+)?[\\w./:@-]*(?:${NAME})[\\w.-]*\\s*=\\s*([A-Za-z0-9+\\/_=.-]{20,})\\s*$`, "i");
const SKIP_EXT = /\.(png|jpg|jpeg|mp4|webp|gif|ico|woff2?|ttf|lock|pdf)$/i;
// key material flagged by file name alone (RT-03f): env files, PEM/keys, Apple .p8, PKCS#12, Java/Android keystores
const SECRET_FILE = /^\.env($|\.)|\.(pem|key|p8|p12|pfx|jks|keystore)$/i;
const WIN = 2000, OVERLAP = 256; // long lines are scanned in overlapping windows instead of skipped (RT-03a)

function entropy(s) {
  const f = {}; for (const c of s) f[c] = (f[c] || 0) + 1;
  return -Object.values(f).reduce((a, n) => a + (n / s.length) * Math.log2(n / s.length), 0);
}

function* windows(line) {
  if (line.length <= WIN) { yield line; return; }
  for (let i = 0; i < line.length; i += WIN - OVERLAP) { yield line.slice(i, i + WIN); if (i + WIN >= line.length) return; }
}
const secretish = (v) => entropy(v) >= 3.5 && /[0-9]/.test(v) && /[A-Za-z]/.test(v);

export function scanText(text) {
  const hits = [];
  text.split("\n").forEach((line, i) => {
    const found = new Set();
    for (const w of windows(line)) {
      for (const [rule, re] of RULES) if (re.test(w)) found.add(rule);
      const m = GENERIC.exec(w);
      if (m && entropy(m[1]) >= 3.5) found.add("generic-high-entropy");
    }
    const e = line.length <= WIN ? GENERIC_ENV.exec(line) : null;
    if (e && secretish(e[1])) found.add("generic-high-entropy");
    for (const rule of found) hits.push({ line: i + 1, rule });
  });
  return hits;
}

/** UTF-8 text, UTF-16 (BOM, or BOM-less with NUL in every other byte), or null for binary (RT-03e). */
export function decodeText(buf) {
  if (buf[0] === 0xff && buf[1] === 0xfe) return buf.subarray(2).toString("utf16le");
  if (buf[0] === 0xfe && buf[1] === 0xff) return Buffer.from(buf.subarray(2)).swap16().toString("utf16le");
  if (!buf.includes(0)) return buf.toString("utf8");
  if (buf.length >= 4 && buf.length % 2 === 0) {
    let le = 0, be = 0;
    for (let k = 0; k < buf.length; k += 2) { if (buf[k + 1] === 0 && buf[k] !== 0) le++; if (buf[k] === 0 && buf[k + 1] !== 0) be++; }
    const half = buf.length / 2;
    if (le >= half * 0.95) return buf.toString("utf16le");
    if (be >= half * 0.95) return Buffer.from(buf).swap16().toString("utf16le");
  }
  return null;
}

const SELF = "scripts/security/scan-secrets.mjs";
function loadAllow(file) {
  if (!file || !fs.existsSync(file)) return [];
  return fs.readFileSync(file, "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
}
function allowed(allow, rule, f, line) {
  return allow.some((a) => a === f || a === `${f}:${line}` || a === `${rule}:${f}` || a === `${rule}:${f}:${line}`);
}

export function scanRepo(repo, allow = []) {
  const ls = (args) => execFileSync("git", ["-C", repo, ...args], { maxBuffer: 1 << 28 }).toString().split("\0").filter(Boolean);
  // tracked files plus untracked-but-not-ignored ones (what a `git add .` would pick up)
  const files = [...new Set([...ls(["ls-files", "-z"]), ...ls(["ls-files", "-z", "-o", "--exclude-standard"])])];
  const findings = [];
  const tracked = new Set(files);
  for (const f of files) {
    if (f === SELF || SKIP_EXT.test(f)) continue;
    const base = path.basename(f);
    if (SECRET_FILE.test(base)) if (!allowed(allow, "secret-file", f, 0)) findings.push({ file: f, line: 0, rule: "secret-file-tracked" });
    let buf; try { buf = fs.readFileSync(path.join(repo, f)); } catch { continue; }
    if (buf.length > 5e6) continue;
    const text = decodeText(buf);
    if (text === null) continue;
    for (const h of scanText(text)) if (!allowed(allow, h.rule, f, h.line)) findings.push({ file: f, ...h });
  }
  return { findings, scanned: tracked.size };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const repo = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
  const a = process.argv.slice(2);
  const ai = a.indexOf("--allow");
  const allow = loadAllow(ai >= 0 ? a[ai + 1] : path.join(repo, "scripts/security/secrets-allowlist.txt"));
  const { findings, scanned } = scanRepo(repo, allow);
  for (const f of findings) console.log(`${f.file}:${f.line} ${f.rule}`);
  console.log(`scan-secrets: ${scanned} files, ${findings.length} finding(s) (values never printed)`);
  process.exit(findings.length ? 1 : 0);
}
