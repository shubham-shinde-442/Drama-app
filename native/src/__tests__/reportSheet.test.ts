// W2-39 N-SHEET-RS: C-report (spec 2.14) and C-share (spec 2.15, Q8) decisions, tested without a renderer.
jest.mock("@react-native-async-storage/async-storage", () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} } }));
jest.mock("expo-notifications", () => ({}));
jest.mock("expo-clipboard", () => ({ setStringAsync: jest.fn(async () => true) }));
import { readFileSync } from "fs";
import { join } from "path";
import * as Clipboard from "expo-clipboard";
import { REPORT_EMAIL, REPORT_REASONS } from "../core/report";
import { t } from "../data/copy";
import copyJson from "../data/copy.json";
import {
  DEFAULT_REASON, copyReportAddress, initialReason, reasonOptions, reportEpisode, reportMailto, reportTitle, typedDetails,
} from "../screens/ReportSheet";
import { NATIVE_APP_URL, appBase, canShareNative, copyShareLink, shareLink } from "../screens/ShareSheet";

const copy = copyJson as Record<string, string>;
const read = (p: string) => readFileSync(join(__dirname, "..", p), "utf8");
const dec = (u: string | null) => decodeURIComponent(u ?? "");

describe("C-report", () => {
  test("five reasons in board order (+ Copyright, Q12), offensive checked by default, labels from copy", () => {
    expect(reasonOptions().map((o) => o.value)).toEqual(["offensive", "realperson", "technical", "copyright", "other"]);
    for (const o of reasonOptions()) expect(o.label).toBe(copy["report_reason_" + o.value]);
    expect(DEFAULT_REASON).toBe("offensive");
    expect(initialReason()).toBe("offensive");
    expect(initialReason("bogus")).toBe("offensive");
    for (const r of REPORT_REASONS) expect(initialReason(r)).toBe(r);
  });

  test("title: 'Report episode N' with an episode, 'Report a problem' without (Series detail / Me pass 0 or nothing)", () => {
    expect(reportTitle(2)).toBe("Report episode 2");
    expect(reportTitle(0)).toBe(copy.report_a_problem);
    expect(reportTitle(undefined)).toBe("Report a problem");
    expect(reportTitle(1.5)).toBe("Report a problem");
    expect(reportEpisode(9999)).toBe(9999);
    expect(reportEpisode(10000)).toBeNull();
  });

  test("Send: mailto carries series id, episode and reason only; no details line text unless typed", () => {
    const u = reportMailto({ seriesId: "room-12", n: 2, reason: "realperson" });
    expect(u!.startsWith(`mailto:${REPORT_EMAIL}?`)).toBe(true);
    expect(dec(u)).toMatch(/Series: room-12\r\nEpisode: 2\r\nReason: Looks like a real person/);
    expect(reportMailto({ seriesId: "room-12", n: 2, reason: "realperson", details: "   \n " })).toBe(u);
    expect(reportMailto({ seriesId: "room-12", n: 2, reason: "realperson", details: "" })).toBe(u);
    const withText = dec(reportMailto({ seriesId: "room-12", n: 2, reason: "other", details: "Face looks real & odd" }));
    expect(withText).toMatch(/Details \(optional\):\r\nFace looks real & odd$/);
    expect(typedDetails("  ")).toBeUndefined();
    expect(typedDetails("x")).toBe("x");
  });

  test("series-level report (episode 0): 'Report a problem' subject, no Episode line", () => {
    const u = dec(reportMailto({ seriesId: "room-12", n: 0, reason: "offensive" }));
    expect(u).toMatch(/subject=Report a problem: room-12 - Offensive or harmful content/);
    expect(u).not.toMatch(/Episode/);
  });

  test("bad address -> null (the sheet then announces the fallback line)", () => {
    expect(reportMailto({ seriesId: "room-12", n: 1, reason: "other" }, "not an address")).toBeNull();
  });

  test("Copy puts the address on the clipboard and returns 'Address copied'", async () => {
    const set = Clipboard.setStringAsync as jest.Mock;
    set.mockClear();
    await expect(copyReportAddress()).resolves.toBe("Address copied");
    expect(set).toHaveBeenCalledWith(REPORT_EMAIL);
    expect(copy.toast_address_copied).toBe("Address copied");
    await expect(copyReportAddress(async () => false)).resolves.toBe(t("report_fallback_line", { address: REPORT_EMAIL }));
    await expect(copyReportAddress(async () => { throw new Error("x"); })).resolves.toBe(t("report_fallback_line", { address: REPORT_EMAIL }));
  });

  test("source: mail via Linking only, clipboard via expo-clipboard, no network, keeps the adapter props", () => {
    const src = read("screens/ReportSheet.tsx");
    expect(src).toMatch(/Linking\.openURL/);
    expect(src).toMatch(/from "expo-clipboard"/);
    expect(src).not.toMatch(/fetch\(|XMLHttpRequest|WebSocket/);
    expect(src).toMatch(/visible: boolean; episodeN: number; onClose: \(\) => void/);
    expect(src).toMatch(/RadioGroup accessibilityLabel=\{t\("report_question"\)\}/); // radio group has a group label
  });
});

describe("C-share (Q8: no app URL on native -> nothing to share)", () => {
  test("today there is no app URL: Share is hidden and the sheet draws nothing", () => {
    expect(NATIVE_APP_URL).toBeNull();
    expect(canShareNative()).toBe(false);
    expect(shareLink("room-12", 2)).toBeNull();
    expect(read("screens/ShareSheet.tsx")).toMatch(/if \(!link\) return null;/);
  });

  test("only an https base counts; links follow the web hash routes", () => {
    for (const bad of [null, undefined, "", "http://x.test", "javascript:alert(1)", "https://", "https://a b.test"]) expect(appBase(bad as any)).toBeNull();
    expect(appBase("https://drama.test/app/")).toBe("https://drama.test/app");
    expect(shareLink("room-12", 2, "https://drama.test")).toBe("https://drama.test/#/watch/room-12/2");
    expect(shareLink("room-12", undefined, "https://drama.test")).toBe("https://drama.test/#/series/room-12");
    expect(shareLink("../x", 2, "https://drama.test")).toBeNull();
  });

  test("Copy link -> 'Link copied'; a failed copy shows no toast", async () => {
    await expect(copyShareLink("https://drama.test/#/series/room-12", async () => true)).resolves.toBe(copy.toast_link_copied);
    await expect(copyShareLink("x", async () => false)).resolves.toBeNull();
    await expect(copyShareLink("x", async () => { throw new Error("no"); })).resolves.toBeNull();
  });
});
