// Release gate for owner-supplied placeholders. Usage: node scripts/security/check-placeholders.mjs [--release]
// Without --release: lists placeholders still present and exits 0. With --release: exits 1 while any is present.
// Not yet wired into run-all.sh (that file is not part of this change); run it next to check-bundle.mjs with --release.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
/** One REPORT_EMAIL constant per client. */
export const TARGETS = [
  { file: "app/core/report.js", name: "REPORT_EMAIL" },
  { file: "native/src/core/report.ts", name: "REPORT_EMAIL" },
];
export const isPlaceholder = (v) => /(^|[@.])invalid$/i.test(v) || /@example\.(invalid|com|org|net)$/i.test(v) || v === "";

/** read(file) -> text. Returns [{file, name, value, placeholder}]; value null = constant not found (counts as a problem). */
export function checkPlaceholders(read, targets = TARGETS) {
  return targets.map(({ file, name }) => {
    const m = String(read(file)).match(new RegExp(`export const ${name}\\s*(?::\\s*string\\s*)?=\\s*"([^"]*)"`));
    return { file, name, value: m ? m[1] : null, placeholder: !m || isPlaceholder(m[1]) };
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const release = process.argv.includes("--release");
  const res = checkPlaceholders((f) => fs.readFileSync(path.join(ROOT, f), "utf8"));
  for (const r of res) console.log(`${r.placeholder ? (release ? "FAIL" : "WARN") : "ok  "} ${r.file} ${r.name} = ${r.value === null ? "(not found)" : JSON.stringify(r.value)}`);
  const bad = res.some((r) => r.placeholder);
  if (bad && release) { console.error("placeholder(s) still present: set the real report address before a release build"); process.exit(1); }
  if (bad) console.log("(placeholders are fine for dev; they fail with --release)");
}
