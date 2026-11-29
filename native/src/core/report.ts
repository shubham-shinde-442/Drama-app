// "Report this episode": builds a mailto: link. The app sends nothing itself; the user's mail app does, after they review it.
// Mirrors app/core/report.js (same cases: shared/contract/report.cases.json).
/** PLACEHOLDER. Replace with the real takedown mailbox before release. `scripts/security/check-placeholders.mjs --release` fails while this is still the placeholder. */
export const REPORT_EMAIL = "report@example.invalid";
export type ReportReason = "offensive" | "realperson" | "copyright" | "other";
export const REPORT_REASONS: readonly ReportReason[] = ["offensive", "realperson", "copyright", "other"];
/** English labels used in the mail subject/body; must equal the on-screen copy (report_reason_<id>), a test checks it. */
export const REPORT_REASON_LABELS: Record<ReportReason, string> = { offensive: "Offensive or harmful", realperson: "Looks like a real person", copyright: "Copyright", other: "Other" };
export const MAX_MAILTO_LENGTH = 1800; // well under the ~2000 limit some mail clients apply
const EMAIL_RE = /^[A-Za-z0-9._+-]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
const SERIES_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/;

/**
 * mailto: URL with subject and body prefilled from the series id, episode number and reason only (no device or personal data).
 * Returns null when the address is not a plain address or the result would be longer than maxLength.
 * Untrusted-looking values are replaced, never passed through: bad series -> "unknown", bad episode -> "unknown", unknown reason -> "other".
 */
export function buildReportMailto({ email, series, episode, reason }: { email?: unknown; series?: unknown; episode?: unknown; reason?: unknown }, maxLength: number = MAX_MAILTO_LENGTH): string | null {
  if (typeof email !== "string" || !EMAIL_RE.test(email)) return null;
  const s = typeof series === "string" && SERIES_RE.test(series) ? series : "unknown";
  const n = typeof episode === "number" && Number.isInteger(episode) && episode >= 1 && episode <= 9999 ? String(episode) : "unknown";
  const r: ReportReason = (REPORT_REASONS as readonly unknown[]).includes(reason) ? (reason as ReportReason) : "other";
  const label = REPORT_REASON_LABELS[r];
  const subject = `Report: ${s} episode ${n} - ${label}`;
  const body = [`Series: ${s}`, `Episode: ${n}`, `Reason: ${label}`, "", "Details (optional):", ""].join("\r\n");
  const url = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return url.length <= maxLength ? url : null;
}
