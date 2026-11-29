import { readFileSync } from "fs";
import { join } from "path";
import { MAX_MAILTO_LENGTH, REPORT_EMAIL, REPORT_REASONS, REPORT_REASON_LABELS, buildReportMailto } from "../core/report";
import copyJson from "../data/copy.json";

const f = JSON.parse(readFileSync(join(__dirname, "../../../shared/contract/report.cases.json"), "utf8"));
const copy = copyJson as Record<string, string>;
const web = JSON.parse(readFileSync(join(__dirname, "../../../app/data/copy.json"), "utf8"));
const read = (p: string) => readFileSync(join(__dirname, "..", p), "utf8");

test("shared contract: report.cases.json", () => {
  expect(f.cases.length).toBeGreaterThan(10);
  for (const c of f.cases) expect([c.name, buildReportMailto(c.input, c.maxLength)]).toEqual([c.name, c.url]);
});

test("reasons and labels match the shared list and the copy", () => {
  expect([...REPORT_REASONS]).toEqual(f.reasons.map((r: any) => r.id));
  for (const r of f.reasons) {
    expect(REPORT_REASON_LABELS[r.id as keyof typeof REPORT_REASON_LABELS]).toBe(r.label);
    expect(copy["report_reason_" + r.id]).toBe(r.label);
  }
});

test("hostile input never reaches the URL unencoded", () => {
  const url = buildReportMailto({ email: REPORT_EMAIL, series: "x", episode: 1, reason: "other" })!;
  expect(url.startsWith("mailto:" + REPORT_EMAIL + "?subject=")).toBe(true);
  expect(url).not.toMatch(/[\r\n <>"]/);
  expect(url.split("?").length).toBe(2);
  expect(url.split("&").length).toBe(2); // subject and body only
  for (const bad of ["a&b=c", "x\r\nBcc: e@x.co", "<script>", "../../etc", "é", "'; --"]) {
    const u = buildReportMailto({ email: REPORT_EMAIL, series: bad, episode: 1, reason: "other" })!;
    expect(decodeURIComponent(u)).not.toContain(bad);
    expect(u.split("&").length).toBe(2);
  }
});

test("has a length limit", () => {
  const u = buildReportMailto({ email: REPORT_EMAIL, series: "room-12", episode: 9999, reason: "realperson" })!;
  expect(u.length).toBeLessThan(MAX_MAILTO_LENGTH);
  expect(buildReportMailto({ email: REPORT_EMAIL, series: "room-12", episode: 9999, reason: "realperson" }, u.length - 1)).toBeNull();
});

test("mail carries only series, episode and reason (no device or personal data)", () => {
  const u = decodeURIComponent(buildReportMailto({ email: REPORT_EMAIL, series: "room-12", episode: 2, reason: "copyright" })!);
  expect(u).toMatch(/Series: room-12\r\nEpisode: 2\r\nReason: Copyright/);
  expect(u).not.toMatch(/device|uuid|ip address|model|os version/i);
});

test("report copy is identical on web and native, with no response-time promise", () => {
  const keys = Object.keys(copy).filter((k) => k.startsWith("report_"));
  expect(keys.length).toBeGreaterThanOrEqual(10);
  for (const k of keys) expect(web[k]).toBe(copy[k]);
  for (const k of keys) expect(copy[k]).not.toMatch(/within|hours|days|\bwe will (reply|respond)|guarantee|24/i);
});

test("UI: Report is on the player rail and the sheet uses Linking only", () => {
  const player = read("screens/Player.tsx"), sheet = read("screens/ReportSheet.tsx");
  expect(player).toMatch(/testID="rail-report"/);
  expect(player).toMatch(/accessibleName=\{t\("report_open"\)\}/);
  expect(sheet).toMatch(/Linking\.openURL/);
  expect(sheet).not.toMatch(/fetch\(|XMLHttpRequest|WebSocket/);
  expect(copy.report_open.startsWith(copy.report_btn)).toBe(true); // accessible name contains the visible text
});
