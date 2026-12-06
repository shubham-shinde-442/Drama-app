// W2-41 N-ME: pure decisions of Me, D-settings, D-about, D-terms/D-privacy, D-reset, A-firstrun, A-loaderror and prefs. No renderer.
jest.mock("@react-native-async-storage/async-storage", () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} } }));
jest.mock("expo-notifications", () => ({}));
import * as fs from "node:fs";
import * as path from "node:path";
import * as assert from "node:assert/strict";
import shipped from "../data/catalog.json";
import { validateCatalog, allSeries } from "../core/catalog";
import { defaultDevice, type DeviceState } from "../core/device";
import { completeFirstRun, setReminder, setSetting, toggleLike, toggleMyList } from "../core/deviceActions";
import { initialNav, navReduce2, topOf, type NavEvent, type NavState } from "../core/navStack";
import { plan, reminderId } from "../core/remindPlan";
import type { CatalogV3 } from "../core/types";
import { t } from "../data/copy";
import { aboutRows, footerText, onOffText, preferenceRows, remindersText, rowName, runMeAction, showLanguageChoice } from "../screens/tabs/Me";
import { applyCaptionSize, captionLangText, captionPreview, captionSizeOptions, reminderRows } from "../screens/tabs/Settings";
import { isStoredPref, STORED_PREFS, withAutoplay } from "../screens/tabs/prefs";
import { defaultUiPrefs } from "../screens/tabs/logic";
import { ABOUT_REPORT_REASON, ABOUT_RULE_KEYS, openRealPersonReport } from "../screens/me/About";
import { applyReset, resetToastKey } from "../screens/me/ResetSheet";
import { firstRunLanguages, firstRunSkip, firstRunStart } from "../screens/me/FirstRunSheet";
import { loadErrorMode, retryHint } from "../screens/me/LoadError";
import * as Simple from "../screens/Simple";
import type { Dispatch } from "../screens/Root";

const catalog = validateCatalog(shipped).catalog as CatalogV3;
const sid = allSeries(catalog)[0].id;
const NOW = Date.UTC(2026, 11, 5);
const BRACKET = /\[[A-Z]/;

/** A dispatch over the real nav reducer, recording the state. */
function navHarness() {
  let nav: NavState = navReduce2(initialNav(), { type: "tab", tab: "me" }, { catalog, now: NOW, entitlementsFor: () => ({ weeklyUntil: 0, episodes: [] }) }).state;
  const events: NavEvent[] = [];
  const dispatch: Dispatch = (e) => { events.push(e); const r = navReduce2(nav, e, { catalog, now: NOW, entitlementsFor: () => ({ weeklyUntil: 0, episodes: [] }) }); nav = r.state; return r; };
  return { dispatch, events, get nav() { return nav; } };
}

describe("Me (spec 2.18)", () => {
  test("preference values match saved settings; names are text + value", () => {
    let s = defaultDevice();
    let rows = preferenceRows(s);
    assert.deepEqual(rows.map((r) => r.id), ["captions", "speed", "reminders"]); // Language hidden: English only
    assert.equal(rowName(rows[0]), "Captions, On");
    assert.equal(rows[1].value, "1.0x");
    assert.equal(rows[2].value, "None");
    s = setSetting(setSetting(s, "captions", false), "speed", 1.5);
    s = setReminder(s, sid, 9, null, NOW);
    rows = preferenceRows(s);
    assert.equal(rowName(rows[0]), "Captions, Off");
    assert.equal(rows[1].value, "1.5x");
    assert.equal(rowName(rows[2]), "New-episode reminders, 1 set");
    assert.ok(rows.every((r) => r.action.type === "push" && r.action.screen === "settings"));
  });
  test("language rows appear only with 2+ app languages", () => {
    assert.equal(showLanguageChoice(["en"]), false);
    assert.equal(showLanguageChoice(["en", "es"]), true);
    assert.ok(preferenceRows(defaultDevice(), ["en", "es"]).some((r) => r.id === "language"));
  });
  test("helpers: on/off, reminder count, footer with and without version", () => {
    assert.equal(onOffText(true), "On");
    assert.equal(remindersText(0), "None");
    assert.equal(remindersText(3), "3 set");
    assert.equal(footerText("1.0.0"), "Version 1.0.0 · Suggested for ages 16+");
    const noVersion = footerText(null);
    assert.ok(noVersion === null || !/Version/.test(noVersion)); // me_age key missing -> hidden
  });
  test("about rows go to about/terms/privacy, report (no episode) and reset sheets; no money or account rows", () => {
    const h = navHarness();
    const a = aboutRows();
    for (const [row, screen] of [[a.aboutAi, "about"], [a.terms, "terms"], [a.privacy, "privacy"]] as const) {
      runMeAction(h.dispatch, row.action);
      assert.equal(topOf(h.nav).name, screen);
      h.dispatch({ type: "back" });
    }
    runMeAction(h.dispatch, a.report.action);
    assert.deepEqual(h.nav.sheet, { kind: "report" });
    h.dispatch({ type: "sheet", sheet: null });
    runMeAction(h.dispatch, a.reset.action);
    assert.deepEqual(h.nav.sheet, { kind: "reset" });
    assert.equal(a.reset.destructive, true);
    const labels = [...preferenceRows(defaultDevice()), ...Object.values(a)].map((r) => r.label).join(" ");
    assert.doesNotMatch(labels, /coin|wallet|VIP|sign in|log in|account/i);
    assert.doesNotMatch(labels, BRACKET);
  });
});

describe("D-settings (spec 2.19 + Q9)", () => {
  test("caption size options and saving", () => {
    assert.deepEqual(captionSizeOptions().map((o) => o.label), ["Small", "Medium", "Large"]);
    const s = applyCaptionSize(defaultDevice(), "large");
    assert.equal(s.settings.captionSize, "large");
    assert.equal(applyCaptionSize(s, "huge"), s);
  });
  test("autoplayNext is a device setting (default on) and the prefs mirror it", () => {
    assert.equal(defaultDevice().settings.autoplayNext, true);
    const off = setSetting(defaultDevice(), "autoplayNext", false);
    assert.equal(off.settings.autoplayNext, false);
    assert.equal(withAutoplay(defaultUiPrefs, false).autoAdvance, false);
    assert.deepEqual(STORED_PREFS, ["haptics", "autoHideControls"]);
    assert.equal(isStoredPref("autoAdvance"), false);
  });
  test("caption language value and preview (hidden while its key is missing, never a literal)", () => {
    assert.equal(captionLangText(defaultDevice().settings), "English");
    assert.equal(captionLangText(setSetting(defaultDevice(), "captions", false).settings), "Off");
    const p = captionPreview();
    assert.ok(p === null || p === t("settings_caption_preview"));
  });
  test("reminder rows: one per reminder with series title and EP n", () => {
    const s = setReminder(setReminder(defaultDevice(), sid, 9, null, NOW), sid, 10, null, NOW + 1);
    const rows = reminderRows(s, catalog);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].seriesTitle, allSeries(catalog)[0].title);
    assert.ok(rows.some((r) => r.episode === "EP 9"));
    assert.deepEqual(reminderRows(defaultDevice(), catalog), []);
  });
  test("Settings.tsx keeps tint-only surfaces and drops the haptics/auto-hide/auto-advance rows", () => {
    const src = fs.readFileSync(path.join(__dirname, "../screens/tabs/Settings.tsx"), "utf8");
    assert.doesNotMatch(src, /<(GlassCard|GlassSurface|BlurView)\b/);
    assert.doesNotMatch(src, /settings_haptics|settings_autohide|settings_autoadvance/);
  });
});

describe("D-about, D-terms, D-privacy (spec 2.20-2.22)", () => {
  test("about rules text and report link preselects 'Looks like a real person'", () => {
    assert.deepEqual(ABOUT_RULE_KEYS.map((k) => t(k)), ["No real people’s faces or voices.", "No copyrighted characters.", "Watermarks from tools are never removed."]);
    const h = navHarness();
    openRealPersonReport(h.dispatch);
    assert.deepEqual(h.nav.sheet, { kind: "report", reason: ABOUT_REPORT_REASON });
    assert.equal(t("report_reason_" + ABOUT_REPORT_REASON), "Looks like a real person");
  });
  test("native privacy uses privacy_b4 (not the web variants); terms bullets verbatim; no bracket text", () => {
    const p = Simple.legalModel("privacy");
    assert.equal(p.title, "Privacy");
    assert.equal(p.bullets[3], "Reminders are set by your phone. No email or number is collected.");
    assert.ok(!p.bullets.includes(t("privacy_b4_web")) && !p.bullets.includes(t("privacy_b6_web")));
    assert.equal(p.controls, t("privacy_controls"));
    const tm = Simple.legalModel("terms");
    assert.equal(tm.title, "Terms of use");
    assert.equal(tm.bullets[0], "Watching is free. There is nothing to buy in this version.");
    assert.equal(tm.controls, null);
    for (const m of [p, tm]) assert.doesNotMatch(JSON.stringify(m), BRACKET);
  });
  test("Simple.tsx no longer has EndScreen / CatalogError", () => {
    assert.equal((Simple as Record<string, unknown>).EndScreen, undefined);
    assert.equal((Simple as Record<string, unknown>).CatalogError, undefined);
  });
});

describe("D-reset (spec 2.23)", () => {
  const busy = (): DeviceState => {
    let s = completeFirstRun(defaultDevice());
    s = toggleLike(s, sid, 1);
    s = toggleMyList(s, sid);
    s = setReminder(s, sid, 9, NOW + 86_400_000, NOW);
    return setSetting(s, "captions", false);
  };
  test("unticked keeps likes and My List; ticked clears them; settings, reminders reset; first run not reopened", () => {
    const a = applyReset(busy(), false);
    assert.equal(a.likes.length, 1);
    assert.equal(a.myList.length, 1);
    assert.deepEqual(a.reminders, []);
    assert.equal(a.settings.captions, true);
    assert.equal(a.firstRunDone, true);
    const b = applyReset(busy(), true);
    assert.deepEqual(b.likes, []);
    assert.deepEqual(b.myList, []);
  });
  test("toasts use the existing keys", () => {
    assert.equal(t(resetToastKey(false)), "Progress reset.");
    assert.equal(t(resetToastKey(true)), "Progress, likes and My List cleared.");
  });
  test("after reset the reminder plan cancels every scheduled reminder notification", () => {
    const ids = [reminderId(sid, 9), reminderId(sid, 10)];
    const p = plan(applyReset(busy(), false), catalog, NOW, ids, true);
    assert.deepEqual([...p.cancel].sort(), [...ids].sort());
    assert.deepEqual(p.schedule, []);
  });
});

describe("A-firstrun (spec 2.2)", () => {
  test("Start saves captions + language and sets firstRunDone; Skip only sets firstRunDone", () => {
    const st = firstRunStart(defaultDevice(), { captions: false, captionLang: "en" });
    assert.equal(st.firstRunDone, true);
    assert.equal(st.settings.captions, false);
    const sk = firstRunSkip(defaultDevice());
    assert.equal(sk.firstRunDone, true);
    assert.equal(sk.settings.captions, true);
  });
  test("language group: only languages with a name, so no [LANGUAGE 2]", () => {
    assert.deepEqual(firstRunLanguages(["en"]), [{ value: "en", label: "English" }]);
    assert.deepEqual(firstRunLanguages(["en", "zz"]).map((o) => o.value), ["en"]);
  });
  test("FirstRunSheet never asks for permissions", () => {
    const src = fs.readFileSync(path.join(__dirname, "../screens/me/FirstRunSheet.tsx"), "utf8");
    assert.doesNotMatch(src, /askPermission|requestPermissions|expo-notifications/);
  });
});

describe("A-loaderror (spec 2.3)", () => {
  test("null = loading skeleton, string = error; exact strings", () => {
    assert.equal(loadErrorMode(null), "loading");
    assert.equal(loadErrorMode("bad catalog"), "error");
    assert.equal(retryHint(), "We couldn’t load the app. Check your connection.");
    assert.equal(t("error_retry"), "Try again");
  });
});
