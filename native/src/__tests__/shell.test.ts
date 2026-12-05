// W2-06 NAT-SHELL: pure parts of the shell (registry coverage, tab items from copy, toast timing, layout class, start-up toasts).
// jest has no native AsyncStorage module; Root -> AppContext -> services/persist imports it (nothing here touches storage).
jest.mock("@react-native-async-storage/async-storage", () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} } }));
jest.mock("expo-notifications", () => ({})); // importing the real module logs an Expo Go push warning; the shell test never schedules
import * as assert from "node:assert/strict";
import * as fs from "fs";
import * as path from "path";
import copy from "../data/copy.json";
import { TABS, HOME_SUBS } from "../core/navStack";
import { SCREENS, SHEETS, TAB_ROOTS } from "../screens/Root";
import { shellTabItems, TAB_LABEL_KEYS } from "../components/glass/GlassTabBar";
import { TOAST_ACTION_MS, TOAST_MS, hasToastAction, toastMs } from "../components/ui";
import { TABLET_MIN_WIDTH, dueReminderToasts, layoutClass } from "../state/AppContext";
import { HOME_SUB_LABEL_KEYS, visibleHomeSub } from "../screens/home/HomeTab";

const C = copy as Record<string, string>;
// Every name of the navStack Screen / Sheet unions (core/navStack.ts). tsc also enforces the registry's completeness.
const SCREEN_NAMES = ["genre", "shelf", "search", "series", "watch", "settings", "about", "terms", "privacy", "auth"];
const SHEET_KINDS = ["episodes", "report", "share", "playback", "reset", "firstrun"];

describe("registry", () => {
  test("every pushed Screen name has a component", () => {
    assert.deepEqual(Object.keys(SCREENS).sort(), [...SCREEN_NAMES].sort());
    for (const k of SCREEN_NAMES) assert.equal(typeof (SCREENS as Record<string, unknown>)[k], "function", k);
  });
  test("every Screen name in navStack.ts is registered (source scan, catches a new union member)", () => {
    const src = fs.readFileSync(path.join(__dirname, "../core/navStack.ts"), "utf8");
    const union = src.slice(src.indexOf("export type Screen ="), src.indexOf("export type Sheet ="));
    const names = [...union.matchAll(/name: "(\w+)"/g)].map((m) => m[1]).filter((n) => n !== "root");
    assert.deepEqual(names.sort(), Object.keys(SCREENS).sort());
    const sheets = src.slice(src.indexOf("export type Sheet ="), src.indexOf("export type Paywall"));
    assert.deepEqual([...sheets.matchAll(/kind: "(\w+)"/g)].map((m) => m[1]).sort(), Object.keys(SHEETS).sort());
  });
  test("every Sheet kind has a component", () => {
    assert.deepEqual(Object.keys(SHEETS).sort(), [...SHEET_KINDS].sort());
  });
  test("every tab has a root screen", () => {
    assert.deepEqual(Object.keys(TAB_ROOTS), [...TABS]);
  });
});

describe("tab bar", () => {
  test("4 tabs in order Home, For You, My List, Me, labels from copy", () => {
    const items = shellTabItems();
    assert.deepEqual(items.map((i) => i.key), ["home", "foryou", "mylist", "me"]);
    assert.deepEqual(items.map((i) => i.label), ["Home", "For You", "My List", "Me"]);
    for (const it of items) assert.equal(it.label, C[TAB_LABEL_KEYS[it.key]]);
  });
  test("tab bar and Home strings exist in copy (no key falls through as text)", () => {
    for (const k of ["nav_main_aria", "home_sections_aria", "search_open_aria", "search_hint", "toast_episode_out", ...Object.values(HOME_SUB_LABEL_KEYS)]) assert.equal(typeof C[k], "string", k);
    assert.deepEqual(Object.keys(HOME_SUB_LABEL_KEYS), [...HOME_SUBS]);
  });
  test("Ranking hidden without ranking data falls back to Popular", () => {
    assert.equal(visibleHomeSub("ranking", ["popular", "new", "categories"]), "popular");
    assert.equal(visibleHomeSub("new", ["popular", "new", "categories"]), "new");
  });
});

describe("toast", () => {
  test("5 s plain, 8 s with an action", () => {
    assert.equal(TOAST_MS, 5000); assert.equal(TOAST_ACTION_MS, 8000);
    assert.equal(toastMs({ text: "Removed" }), 5000);
    assert.equal(toastMs({ text: "Removed", actionLabel: "Undo", onAction: () => {} }), 8000);
    assert.equal(toastMs(null), 5000);
  });
  test("an action needs both a label and a handler", () => {
    assert.equal(hasToastAction({ text: "x", actionLabel: "Undo" }), false);
    assert.equal(hasToastAction({ text: "x", onAction: () => {} }), false);
    assert.equal(hasToastAction({ text: "x", actionLabel: "Undo", onAction: () => {} }), true);
  });
  test("due reminders give one 'Episode {n} is out' toast each, in order", () => {
    assert.deepEqual(dueReminderToasts([{ n: 3 }, { n: 4 }]), [{ text: "Episode 3 is out" }, { text: "Episode 4 is out" }]);
    assert.deepEqual(dueReminderToasts([]), []);
  });
});

describe("layout class", () => {
  test("phone < 768, tablet >= 768", () => {
    assert.equal(TABLET_MIN_WIDTH, 768);
    assert.equal(layoutClass(393), "phone");
    assert.equal(layoutClass(767), "phone");
    assert.equal(layoutClass(768), "tablet");
    assert.equal(layoutClass(1440), "tablet");
    assert.equal(layoutClass(NaN), "phone");
  });
});
