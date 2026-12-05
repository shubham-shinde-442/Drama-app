// Report sheet: builds a mailto: link. The app sends nothing itself; the user's mail app does, after they review it.
// Mirrors app/core/report.js (same cases: shared/contract/report.cases.json).
/** PLACEHOLDER. Replace with the real takedown mailbox before release. `scripts/security/check-placeholders.mjs --release` fails while this is still the placeholder. */
export const REPORT_EMAIL = "report@example.invalid";
export type ReportReason = "offensive" | "realperson" | "technical" | "copyright" | "other";
/** On-screen order (spec 2.14 + Q12: the board's 4 reasons plus Copyright, kept as a takedown route). */
export const REPORT_REASONS: readonly ReportReason[] = ["offensive", "realperson", "technical", "copyright", "other"];
/** English labels used in the mail subject/body; must equal the on-screen copy (report_reason_<id>), a test checks it. */
export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  offensive: "Offensive or harmful content",
  realperson: "Looks like a real person",
  technical: "Video, sound or captions problem",
  copyright: "Copyright",
  other: "Something else",
};
export const MAX_MAILTO_LENGTH = 1800; // well under the ~2000 limit some mail clients apply
export const MAX_DETAILS_LENGTH = 500; // code points of typed details kept (then trimmed further if the URL would be too long)
const EMAIL_RE = /^[A-Za-z0-9._+-]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
const SERIES_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/;
// Control characters (tab and newline kept), bidi marks/overrides/isolates and BOM are removed.
const STRIP_RE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F‎‏‪-‮⁦-⁩﻿]/g;
// Surrogate pairs are kept, lone surrogates dropped (encodeURIComponent throws on them). No lookbehind (Hermes).
const SURROGATE_RE = /[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g;

export type ReportInput = { email?: unknown; seriesId?: unknown; series?: unknown; n?: unknown; episode?: unknown; reason?: unknown; details?: unknown };

/** Typed details as code points: CR/CRLF -> LF, unsafe characters removed, trimmed, at most MAX_DETAILS_LENGTH. Not a string -> []. */
export function cleanDetails(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  const s = raw.replace(/\r\n?/g, "\n").replace(STRIP_RE, "").replace(SURROGATE_RE, (m) => (m.length === 2 ? m : "")).trim();
  return Array.from(s).slice(0, MAX_DETAILS_LENGTH);
}

/**
 * mailto: URL with subject and body prefilled from the series id, episode number, reason and the details the viewer typed (no device or personal data).
 * Input: { email, seriesId (or series), n (or episode), reason, details? }. No episode (n missing or null) -> a "Report a problem" mail about the series.
 * Returns null when the address is not a plain address or the mail without details would be longer than maxLength;
 * typed details are shortened until the URL fits.
 * Untrusted-looking values are replaced, never passed through: bad series -> "unknown", bad episode -> "unknown", unknown reason -> "other".
 */
export function buildReportMailto(input: ReportInput, maxLength: number = MAX_MAILTO_LENGTH): string | null {
  const i: ReportInput = input || {};
  const { email, reason, details } = i;
  if (typeof email !== "string" || !EMAIL_RE.test(email)) return null;
  const rawSeries = i.seriesId !== undefined ? i.seriesId : i.series;
  const rawN = i.n !== undefined ? i.n : i.episode;
  const s = typeof rawSeries === "string" && SERIES_RE.test(rawSeries) ? rawSeries : "unknown";
  const noEpisode = rawN === undefined || rawN === null;
  const n = typeof rawN === "number" && Number.isInteger(rawN) && rawN >= 1 && rawN <= 9999 ? String(rawN) : "unknown";
  const r: ReportReason = (REPORT_REASONS as readonly unknown[]).includes(reason) ? (reason as ReportReason) : "other";
  const label = REPORT_REASON_LABELS[r];
  const subject = noEpisode ? `Report a problem: ${s} - ${label}` : `Report: ${s} episode ${n} - ${label}`;
  const head = noEpisode ? [`Series: ${s}`, `Reason: ${label}`] : [`Series: ${s}`, `Episode: ${n}`, `Reason: ${label}`];
  const build = (cps: string[]) => {
    const body = [...head, "", "Details (optional):", cps.join("").trimEnd().replace(/\n/g, "\r\n")].join("\r\n");
    return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };
  const cps = cleanDetails(details);
  const full = build(cps);
  if (full.length <= maxLength) return full;
  if (build([]).length > maxLength) return null;
  let lo = 0, hi = cps.length - 1; // largest prefix that fits
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (build(cps.slice(0, mid)).length <= maxLength) lo = mid; else hi = mid - 1;
  }
  return build(cps.slice(0, lo));
}
