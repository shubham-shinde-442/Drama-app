import test from "node:test";
import assert from "node:assert/strict";
import { parseVtt, activeCue, activeCueText } from "../core/vtt.js";

const basic = "WEBVTT\n\n00:00:01.000 --> 00:00:03.500\nHello there\n\n00:00:04.000 --> 00:00:06.000\nSecond\nline two\n";
test("basic parse", () => {
  assert.deepEqual(parseVtt(basic), [
    { start: 1, end: 3.5, text: "Hello there" },
    { start: 4, end: 6, text: "Second\nline two" },
  ]);
});
test("BOM and CRLF and lone CR", () => {
  assert.equal(parseVtt("﻿" + basic).length, 2);
  assert.equal(parseVtt(basic.replace(/\n/g, "\r\n")).length, 2);
  assert.equal(parseVtt(basic.replace(/\n/g, "\r")).length, 2);
  assert.equal(parseVtt(basic.replace(/\n/g, "\r\n"))[1].text, "Second\nline two");
});
test("missing hours, with hours, long hours", () => {
  const c = parseVtt("WEBVTT\n\n01:02.500 --> 01:04.000\nA\n\n01:00:00.000 --> 01:00:01.250\nB\n");
  assert.deepEqual(c.map((x) => [x.start, x.end]), [[62.5, 64], [3600, 3601.25]]);
});
test("cue ids and cue settings", () => {
  const c = parseVtt("WEBVTT\n\nintro\n00:00:01.000 --> 00:00:02.000 align:start position:10% line:90%\nHi\n\n2\n00:00:03.000 --> 00:00:04.000\nYo\n");
  assert.deepEqual(c, [{ start: 1, end: 2, text: "Hi" }, { start: 3, end: 4, text: "Yo" }]);
});
test("NOTE, STYLE, REGION blocks are skipped", () => {
  const t = "WEBVTT\n\nNOTE this is a comment\n00:00:09.000 --> 00:00:10.000\nnot a cue\n\nSTYLE\n::cue { color: red }\n\nREGION\nid:r1\n\n00:00:01.000 --> 00:00:02.000\nReal\n\nNOTE\nanother\n";
  assert.deepEqual(parseVtt(t), [{ start: 1, end: 2, text: "Real" }]);
});
test("header may carry a title; header block is not a cue", () => {
  assert.equal(parseVtt("WEBVTT - my captions\nKind: captions\nLanguage: en\n\n00:00:01.000 --> 00:00:02.000\nOk\n").length, 1);
});
test("tags stripped, entities decoded", () => {
  const c = parseVtt("WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n<v Roger><b>Hi</b> <c.yellow>you</c> &amp; me &lt;3 <00:00:01.500>now\n");
  assert.equal(c[0].text, "Hi you & me <3 now");
});
test("extra blank lines, trailing whitespace, no final newline", () => {
  const c = parseVtt("WEBVTT\n\n\n\n00:00:01.000 --> 00:00:02.000  \nA  \n\n\n\n00:00:02.000 --> 00:00:03.000\nB");
  assert.deepEqual(c.map((x) => x.text), ["A", "B"]);
});
test("unsorted cues are sorted by start", () => {
  const c = parseVtt("WEBVTT\n\n00:00:05.000 --> 00:00:06.000\nlate\n\n00:00:01.000 --> 00:00:02.000\nearly\n");
  assert.deepEqual(c.map((x) => x.text), ["early", "late"]);
});
test("bad cues skipped, good ones kept", () => {
  const t = "WEBVTT\n\n00:00:03.000 --> 00:00:02.000\nend before start\n\n00:00:xx.000 --> 00:00:02.000\nbad ts\n\n00:00:01.000 --> 00:00:02.000\n\n\n00:00:05.000 --> 00:00:06.000\nGood\n";
  assert.deepEqual(parseVtt(t), [{ start: 5, end: 6, text: "Good" }]);
});
test("bad input -> empty list, never throws", () => {
  for (const x of [null, undefined, 5, {}, [], "", "   ", "hello", "WEBVTTX\n\n00:00:01.000 --> 00:00:02.000\nA", "<html>404</html>", "00:00:01.000 --> 00:00:02.000\nno header", "{\"a\":1}"]) {
    assert.deepEqual(parseVtt(x), [], String(x));
  }
});
test("comma decimal separator tolerated; short fractions", () => {
  assert.deepEqual(parseVtt("WEBVTT\n\n00:00:01,500 --> 00:00:02,5\nA\n"), [{ start: 1.5, end: 2.5, text: "A" }]);
});
test("activeCue: start inclusive, end exclusive", () => {
  const cues = parseVtt(basic);
  assert.equal(activeCue(cues, 0.99), null);
  assert.equal(activeCue(cues, 1).text, "Hello there");
  assert.equal(activeCue(cues, 3.499).text, "Hello there");
  assert.equal(activeCue(cues, 3.5), null);
  assert.equal(activeCue(cues, 5).text, "Second\nline two");
  assert.equal(activeCue(cues, 6), null);
  assert.equal(activeCue(cues, 100), null);
});
test("activeCue: bad inputs", () => {
  assert.equal(activeCue([], 1), null); assert.equal(activeCue(null, 1), null);
  assert.equal(activeCue(parseVtt(basic), NaN), null); assert.equal(activeCue(parseVtt(basic), -1), null);
});
test("activeCue: overlapping cues -> latest started wins", () => {
  const cues = parseVtt("WEBVTT\n\n00:00:01.000 --> 00:00:05.000\nlong\n\n00:00:02.000 --> 00:00:03.000\nshort\n");
  assert.equal(activeCue(cues, 2.5).text, "short");
  assert.equal(activeCue(cues, 4).text, "long");
});
test("activeCueText returns '' when none", () => {
  const cues = parseVtt(basic);
  assert.equal(activeCueText(cues, 1.5), "Hello there"); assert.equal(activeCueText(cues, 50), "");
});

test("X-6 tag stripping is linear: 80k '<' parses fast and keeps the text", () => {
  const t0 = performance.now();
  const c = parseVtt("WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n" + "<".repeat(80000) + "\n");
  assert.ok(performance.now() - t0 < 300, "took " + (performance.now() - t0));
  assert.equal(c[0].text.length, 80000);
  assert.equal(parseVtt("WEBVTT\n\n00:00:01.000 --> 00:00:02.000\na <b>b</b> < c <i>d\n")[0].text, "a b d");
});
