import test from "node:test";
import assert from "node:assert/strict";
import { buildIcs, escapeText, foldLine, icsFileName } from "../core/ics.js";

const NOW = Date.UTC(2026, 11, 5, 9, 30, 0); // 20261205T093000Z
const base = { seriesId: "room-12", seriesTitle: "ROOM 12", n: 4, episodeTitle: "The Lock", releaseDate: "2026-12-20", appName: "DramaClips", now: NOW };
const crlf = (lines) => lines.join("\r\n") + "\r\n";

test("golden: date-only release -> all-day VEVENT, CRLF, deterministic UID and DTSTAMP", () => {
  assert.equal(buildIcs(base), crlf([
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//DramaClips//Reminders//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    "UID:room-12-4@dramaclips.invalid",
    "DTSTAMP:20261205T093000Z",
    "DTSTART;VALUE=DATE:20261220",
    "DTEND;VALUE=DATE:20261221",
    "SUMMARY:ROOM 12 · The Lock",
    "DESCRIPTION:DramaClips",
    "TRANSP:TRANSPARENT",
    "END:VEVENT",
    "END:VCALENDAR",
  ]));
  assert.equal(buildIcs(base), buildIcs({ ...base }), "same input, same bytes");
});

test("golden: date-time with offset -> UTC DTSTART, no DTEND; summary override", () => {
  const out = buildIcs({ ...base, releaseDate: "2026-12-31T20:00:00+05:30", summary: "ROOM 12 · Episode 4" });
  assert.equal(out, crlf([
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DramaClips//Reminders//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", "UID:room-12-4@dramaclips.invalid", "DTSTAMP:20261205T093000Z",
    "DTSTART:20261231T143000Z",
    "SUMMARY:ROOM 12 · Episode 4", "DESCRIPTION:DramaClips", "TRANSP:TRANSPARENT", "END:VEVENT", "END:VCALENDAR",
  ]));
});

test("all-day DTEND crosses month and year ends", () => {
  assert.match(buildIcs({ ...base, releaseDate: "2026-12-31" }), /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\n/);
  assert.match(buildIcs({ ...base, releaseDate: "2028-02-28" }), /DTEND;VALUE=DATE:20280229\r\n/);
});

test("every line ends in CRLF; no bare LF or CR", () => {
  const out = buildIcs({ ...base, episodeTitle: "a\nb\r\nc" });
  assert.ok(out.endsWith("\r\n"));
  assert.doesNotMatch(out.replace(/\r\n/g, ""), /[\r\n]/);
});

test("text escaping (RFC 5545 3.3.11)", () => {
  assert.equal(escapeText("A, B; C\\ D\nE"), "A\\, B\\; C\\\\ D\\nE");
  assert.equal(escapeText("x\r\ny\rz"), "x\\ny\\nz");
  assert.equal(escapeText("tab\there\u0007"), "tabhere");
  assert.equal(escapeText(null), "");
  assert.match(buildIcs({ ...base, seriesTitle: "Love, Lies; Lots" }), /\r\nSUMMARY:Love\\, Lies\\; Lots · The Lock\r\n/);
});

test("75-octet folding: lines never exceed 75 bytes, never split a UTF-8 character, unfold restores the line", () => {
  const long = "SUMMARY:" + "Ünïcødé 😀 ".repeat(20);
  const folded = foldLine(long);
  const lines = folded.split("\r\n");
  assert.ok(lines.length > 1);
  for (const l of lines) {
    assert.ok(Buffer.byteLength(l, "utf8") <= 75, `${Buffer.byteLength(l)} bytes`);
    assert.ok(!l.includes("�"));
  }
  lines.slice(1).forEach((l) => assert.equal(l[0], " "));
  assert.equal(folded.replace(/\r\n /g, ""), long);
  assert.equal(foldLine("x".repeat(75)), "x".repeat(75), "exactly 75 octets stays one line");
  assert.equal(foldLine("x".repeat(76)), "x".repeat(75) + "\r\n x");

  const out = buildIcs({ ...base, seriesTitle: "Ä".repeat(100) });
  for (const l of out.split("\r\n")) assert.ok(Buffer.byteLength(l, "utf8") <= 75);
});

test("no date, bad date, bad id/n or no now -> null (no file)", () => {
  assert.equal(buildIcs({ ...base, releaseDate: null }), null);
  assert.equal(buildIcs({ ...base, releaseDate: undefined }), null);
  assert.equal(buildIcs({ ...base, releaseDate: "2026-02-30" }), null);
  assert.equal(buildIcs({ ...base, releaseDate: "2026-12-20T10:00:00" }), null, "date-time without offset is rejected");
  assert.equal(buildIcs({ ...base, seriesId: "Room 12" }), null);
  assert.equal(buildIcs({ ...base, n: 0 }), null);
  assert.equal(buildIcs({ ...base, n: 1.5 }), null);
  assert.equal(buildIcs({ ...base, now: undefined }), null);
  assert.equal(buildIcs(), null);
});

test("URL only for https; PRODID stays a safe token; DESCRIPTION omitted without an app name", () => {
  assert.doesNotMatch(buildIcs(base), /\r\nURL:/);
  assert.doesNotMatch(buildIcs({ ...base, url: "http://x.test/" }), /\r\nURL:/);
  assert.match(buildIcs({ ...base, url: "https://x.test/s/room-12" }), /\r\nURL:https:\/\/x\.test\/s\/room-12\r\n/);
  const noApp = buildIcs({ ...base, appName: "" });
  assert.doesNotMatch(noApp, /DESCRIPTION/);
  assert.match(noApp, /\r\nPRODID:-\/\/DramaClips\/\/Reminders\/\/EN\r\n/);
  assert.match(buildIcs({ ...base, appName: "A\r\nB//C" }), /\r\nPRODID:-\/\/ABC\/\/Reminders\/\/EN\r\n/);
});

test("file name", () => {
  assert.equal(icsFileName("room-12", 4), "dramaclips-room-12-ep4.ics");
  assert.equal(icsFileName("../x", 4), null);
  assert.equal(icsFileName("room-12", 0), null);
});
