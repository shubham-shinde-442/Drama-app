// Pure iCalendar (RFC 5545) builder for web reminders (ADR-010 decision 6, spec 2.5 / Q2). No DOM, no clock: `now` is injected
// so the output is deterministic (golden tests). One VEVENT; all-day for a date-only release, UTC date-time otherwise.
// Lines end in CRLF, TEXT values are escaped, lines are folded at 75 octets (UTF-8, never inside a character).
import { isId, releaseTime } from "./catalog.js";

const CRLF = "\r\n";
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const pad = (x, w = 2) => String(x).padStart(w, "0");
const str = (v) => (typeof v === "string" ? v : "");

/** RFC 5545 3.3.11 TEXT escaping; other control characters are dropped. */
export function escapeText(v) {
  return str(v).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "")
    .replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

const utf8Len = (ch) => { const c = ch.codePointAt(0); return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; };
/** RFC 5545 3.1 folding: at most 75 octets per line (continuation lines start with one space, which counts). */
export function foldLine(line) {
  const out = [];
  let cur = "", len = 0;
  for (const ch of line) {
    const b = utf8Len(ch);
    if (len + b > 75) { out.push(cur); cur = " "; len = 1; }
    cur += ch; len += b;
  }
  out.push(cur);
  return out.join(CRLF);
}

/** UTC basic format: 20261205T093000Z. */
function utcStamp(ms) {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}
function dateOnly(ms) {
  const d = new Date(ms);
  return `${pad(d.getUTCFullYear(), 4)}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
}

/** "dramaclips-<seriesId>-ep<n>.ics" (ADR-010 decision 6). Invalid input -> null. */
export function icsFileName(seriesId, n) {
  return isId(seriesId) && Number.isInteger(n) && n >= 1 ? `dramaclips-${seriesId}-ep${n}.ics` : null;
}

/**
 * buildIcs({ seriesId, seriesTitle, n, episodeTitle, releaseDate, appName, now, summary?, url? }) -> string | null.
 * releaseDate: catalog "YYYY-MM-DD" (all-day event) or an ISO date-time with an offset (timed event, UTC). now: epoch ms (DTSTAMP).
 * summary: the event title (the UI passes a translated one); default "<seriesTitle> · <episodeTitle or n>".
 * url: only an https URL is written (no app URL yet -> no URL line). Returns null without a valid id, n, date or now.
 */
export function buildIcs({ seriesId, seriesTitle, n, episodeTitle, releaseDate, appName, now, summary, url } = {}) {
  const file = icsFileName(seriesId, n);
  const at = releaseTime(releaseDate);
  if (!file || !Number.isFinite(at) || !Number.isSafeInteger(now) || now < 0) return null;
  const title = str(summary).trim() || [str(seriesTitle).trim(), str(episodeTitle).trim() || String(n)].filter(Boolean).join(" · ");
  const app = str(appName).trim();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${(app || "DramaClips").replace(/[^\w .-]/g, "")}//Reminders//EN`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${seriesId}-${n}@dramaclips.invalid`,
    `DTSTAMP:${utcStamp(now)}`,
  ];
  if (DATE_ONLY.test(releaseDate)) {
    lines.push(`DTSTART;VALUE=DATE:${dateOnly(at)}`, `DTEND;VALUE=DATE:${dateOnly(at + 24 * 3600 * 1000)}`);
  } else {
    lines.push(`DTSTART:${utcStamp(at)}`);
  }
  lines.push(`SUMMARY:${escapeText(title)}`);
  if (app) lines.push(`DESCRIPTION:${escapeText(app)}`);
  if (/^https:\/\/[^\s]+$/.test(str(url))) lines.push(`URL:${url}`);
  lines.push("TRANSP:TRANSPARENT", "END:VEVENT", "END:VCALENDAR");
  return lines.map(foldLine).join(CRLF) + CRLF;
}
