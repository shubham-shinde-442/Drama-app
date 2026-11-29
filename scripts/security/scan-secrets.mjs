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
];
const GENERIC = /(?:secret|token|passw(?:or)?d|api[_-]?key|private[_-]?key)\s*[:=]\s*["']([A-Za-z0-9+\/_=-]{24,})["']/i;
const SKIP_EXT = /\.(png|jpg|jpeg|mp4|webp|gif|ico|woff2?|ttf|lock|pdf)$/i;

function entropy(s) {
  const f = {}; for (const c of s) f[c] = (f[c] || 0) + 1;
  return -Object.values(f).reduce((a, n) => a + (n / s.length) * Math.log2(n / s.length), 0);
}

export function scanText(text) {
  const hits = [];
  text.split("\n").forEach((line, i) => {
    if (line.length > 2000) return;
    for (const [rule, re] of RULES) if (re.test(line)) hits.push({ line: i + 1, rule });
    const m = GENERIC.exec(line);
    if (m && entropy(m[1]) >= 3.5) hits.push({ line: i + 1, rule: "generic-high-entropy" });
  });
  return hits;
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
    if (/^\.env($|\.)/.test(base) || /\.(pem|p8|p12)$/.test(base)) if (!allowed(allow, "secret-file", f, 0)) findings.push({ file: f, line: 0, rule: "secret-file-tracked" });
    let buf; try { buf = fs.readFileSync(path.join(repo, f)); } catch { continue; }
    if (buf.length > 5e6 || buf.includes(0)) continue;
    for (const h of scanText(buf.toString("utf8"))) if (!allowed(allow, h.rule, f, h.line)) findings.push({ file: f, ...h });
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
