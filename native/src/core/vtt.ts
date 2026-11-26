export interface Cue { start: number; end: number; text: string }
// Minimal tolerant WebVTT parser + active cue lookup. Pure.
const TS = /^(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?$/;
function ts(s: string): number {
  const m = TS.exec(s);
  if (!m) return NaN;
  const [, h, mi, se, fr] = m;
  if (Number(se) > 59 || (h !== undefined && Number(mi) > 59)) return NaN;
  return Number(h || 0) * 3600 + Number(mi) * 60 + Number(se) + (fr ? Number(fr.padEnd(3, "0")) / 1000 : 0);
}
/** Linear-time tag stripper: drops <...> spans; an unclosed "<" stays as text. */
function stripTags(s: string): string {
  let out = "", i = 0;
  while (i < s.length) {
    const lt = s.indexOf("<", i);
    if (lt < 0) { out += s.slice(i); break; }
    const gt = s.indexOf(">", lt + 1);
    if (gt < 0) { out += s.slice(i); break; } // no closing ">" anywhere after: the rest is plain text
    out += s.slice(i, lt); i = gt + 1;
  }
  return out;
}
const clean = (s: string): string => stripTags(s).replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** WebVTT text -> [{start,end,text}] sorted by start. Bad input -> []. Never throws. */
export function parseVtt(input: unknown): Cue[] {
  if (typeof input !== "string") return [];
  const text = input.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  if (!/^WEBVTT(?:[ \t\n]|$)/.test(text)) return [];
  const blocks = text.split(/\n{2,}/).slice(1); // block 0 is the header
  const cues: Cue[] = [];
  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.replace(/[ \t]+$/, "")).filter((l, i, a) => !(l === "" && (i === 0 || i === a.length - 1)));
    if (!lines.length || /^(NOTE|STYLE|REGION)(?:[ \t]|$)/.test(lines[0])) continue;
    const ti = lines.findIndex((l) => l.includes("-->"));
    if (ti < 0 || ti > 1) continue;
    const m = /^(\S+)[ \t]+-->[ \t]+(\S+)/.exec(lines[ti]);
    if (!m) continue;
    const start = ts(m[1]), end = ts(m[2]);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    const body = clean(lines.slice(ti + 1).join("\n")).trim();
    if (body) cues.push({ start, end, text: body });
  }
  return cues.sort((a, b) => a.start - b.start);
}

/** Cue showing at time t (start inclusive, end exclusive); with overlaps the latest-started wins. */
export function activeCue(cues: unknown, t: unknown): Cue | null {
  if (!Array.isArray(cues) || typeof t !== "number" || !Number.isFinite(t) || t < 0) return null;
  let hit: Cue | null = null;
  for (const c of cues as Cue[]) { if (c.start > t) break; if (t < c.end) hit = c; }
  return hit;
}
export const activeCueText = (cues: unknown, t: unknown): string => { const c = activeCue(cues, t); return c ? c.text : ""; };
