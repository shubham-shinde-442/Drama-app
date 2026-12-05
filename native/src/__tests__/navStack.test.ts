import assert from "../testing/assert";
import * as fs from "fs";
import * as path from "path";
import { initialNav, navReduce2, showTabBar, topOf, paywallVisible, MAX_STACK, TABS, type NavState, type NavEvent, type Screen } from "../core/navStack";
import { defaultEntitlements } from "../core/entitlements";
import { sampleCatalog } from "../testing/helpers";

const NOW = 1_700_000_000_000;
const base = sampleCatalog() as any;
// v3 catalog: "room-12" is demo money (free 1-2, 3 locked, 4 soon, 5 locked); "night" has money off.
const cat3 = (mon: string = "demo"): any => ({
  schema: 3,
  series: [
    { ...base.series, monetization: mon, episodes: base.episodes },
    { id: "night", title: "Night", freeEpisodes: 1, monetization: "off", episodes: base.episodes },
  ],
});
const R = "room-12";
type Ent = { weeklyUntil: number; episodes: number[] };
const ctx = (ent: Ent = defaultEntitlements(), mon = "demo", accounts = false) => ({ catalog: cat3(mon), now: NOW, accounts, entitlementsFor: () => ent });
const run = (s: NavState, e: any, ent?: Ent) => navReduce2(s, e, ctx(ent));
const runOff = (s: NavState, e: any, ent?: Ent) => navReduce2(s, e, ctx(ent, "off"));
const seq = (events: any[], c = ctx()) => events.reduce((s: NavState, e) => navReduce2(s, e, c).state, initialNav());
const W = (seriesId: string, n: number): Screen => ({ name: "watch", seriesId, n });
const onWatch = (n: number, seriesId = R) => seq([{ type: "open", seriesId, n }], ctx({ weeklyUntil: NOW + 1e9, episodes: [] }));

// ---- ported from nav.test.ts (intent) ----
test("open a free episode -> push watch, restore set, no effects", () => {
  const r = run(initialNav(), { type: "open", seriesId: R, n: 1 });
  assert.deepEqual(topOf(r.state), W(R, 1)); assert.deepEqual(r.state.restore, { seriesId: R, n: 1 }); assert.deepEqual(r.effects, []);
  assert.equal(r.state.stacks.home.length, 2);
});
test("open a locked episode (money on) -> paywall, stack unchanged", () => {
  const r = run(initialNav(), { type: "open", seriesId: R, n: 3 });
  assert.equal(topOf(r.state).name, "root"); assert.equal(r.state.paywall!.n, 3); assert.equal(r.state.paywall!.from, "home");
  assert.equal(paywallVisible(r.state), true);
});
test("open soon -> announce toast_soon only, same state", () => {
  const s = initialNav();
  const r = run(s, { type: "open", seriesId: R, n: 4 });
  assert.deepEqual(r.effects, [{ type: "announce", key: "toast_soon" }]); assert.equal(r.state, s);
});
test("open unknown episode / unknown series / bad payload -> same state", () => {
  const s = initialNav();
  for (const e of [{ type: "open", seriesId: R, n: 99 }, { type: "open", seriesId: "nope", n: 1 }, { type: "open", seriesId: R, n: 0 }, { type: "open", n: 1 }]) {
    const r = run(s, e); assert.equal(r.state, s); assert.deepEqual(r.effects, []);
  }
});
test("ended: next free -> replace top watch + toast", () => {
  const s = seq([{ type: "open", seriesId: R, n: 1 }]);
  const r = run(s, { type: "ended", seriesId: R, n: 1 });
  assert.deepEqual(r.state.stacks.home, [{ name: "root" }, W(R, 2)]);
  assert.deepEqual(r.effects, [{ type: "announce", key: "toast_episode_changed", vars: { n: 2 } }]);
  assert.deepEqual(r.state.restore, { seriesId: R, n: 2 });
});
test("ended: next locked (money on) -> paywall from player", () => {
  const s = seq([{ type: "open", seriesId: R, n: 2 }]);
  const r = run(s, { type: "ended", seriesId: R, n: 2 });
  assert.equal(r.state.paywall!.from, "player"); assert.equal(r.state.paywall!.n, 3); assert.deepEqual(r.state.restore, { seriesId: R, n: 3 });
  assert.deepEqual(topOf(r.state), W(R, 2));
});
test("ended: coming soon / end of series -> player stays (caught-up state) with the toast", () => {
  const ent = { weeklyUntil: NOW + 5000, episodes: [] };
  const s3 = onWatch(3);
  const a = run(s3, { type: "ended", seriesId: R, n: 3 }, ent);
  assert.equal(a.state, s3); assert.deepEqual(a.effects, [{ type: "announce", key: "toast_more_soon" }]);
  const s5 = onWatch(5);
  const b = run(s5, { type: "ended", seriesId: R, n: 5 }, ent);
  assert.equal(b.state, s5); assert.deepEqual(b.effects, [{ type: "announce", key: "toast_end_of_series" }]);
});
test("closePaywall: from player -> leaves the player (AC-28); from home -> stays", () => {
  const p = run(seq([{ type: "open", seriesId: R, n: 2 }]), { type: "ended", seriesId: R, n: 2 }).state;
  const c = run(p, { type: "closePaywall" }).state;
  assert.equal(c.paywall, null); assert.equal(topOf(c).name, "root");
  const h = run(initialNav(), { type: "open", seriesId: R, n: 3 }).state;
  const d = run(h, { type: "closePaywall" }).state;
  assert.equal(d.paywall, null); assert.deepEqual(d.stacks, initialNav().stacks);
});
test("unlock: grants, lands in the requested episode; without a paywall it is inert", () => {
  const p = run(initialNav(), { type: "open", seriesId: R, n: 3 }).state;
  const w = run(p, { type: "unlock", kind: "week" });
  assert.deepEqual(topOf(w.state), W(R, 3)); assert.equal(w.state.paywall, null);
  assert.deepEqual(w.effects, [{ type: "grantWeekly", seriesId: R }, { type: "announce", key: "toast_unlocked_week", vars: { n: 3 } }]);
  assert.deepEqual(run(p, { type: "unlock", kind: "coins" }).effects[0], { type: "grantEpisode", seriesId: R, n: 3 });
  const s = initialNav(); const none = run(s, { type: "unlock", kind: "week" });
  assert.equal(none.state, s); assert.deepEqual(none.effects, []);
});
test("unlock from the player paywall replaces the player with the unlocked episode", () => {
  const p = run(seq([{ type: "open", seriesId: R, n: 2 }]), { type: "ended", seriesId: R, n: 2 }).state;
  assert.deepEqual(run(p, { type: "unlock", kind: "week" }).state.stacks.home, [{ name: "root" }, W(R, 3)]);
});
test("legal from the paywall hides it; Back returns to the paywall (NQ-17)", () => {
  const p = run(initialNav(), { type: "open", seriesId: R, n: 3 }).state;
  const l = run(p, { type: "push", screen: { name: "terms" } }).state;
  assert.equal(topOf(l).name, "terms"); assert.equal(paywallVisible(l), false); assert.ok(l.paywall);
  const l2 = run(l, { type: "push", screen: { name: "privacy" } }).state;
  const b1 = run(l2, { type: "back" }).state; assert.equal(topOf(b1).name, "terms");
  const b2 = run(b1, { type: "back" }).state; assert.equal(paywallVisible(b2), true); assert.equal(b2.paywall!.n, 3);
});
test("auth: reachable only with accounts on", () => {
  const s = initialNav();
  assert.equal(run(s, { type: "push", screen: { name: "auth", mode: "login" } }).state, s);
  assert.deepEqual(topOf(navReduce2(s, { type: "push", screen: { name: "auth", mode: "login" } }, ctx(undefined, "demo", true)).state), { name: "auth", mode: "login" });
});
test("hardware back: paywall first, then the pushed screen, else unhandled", () => {
  const p = run(seq([{ type: "open", seriesId: R, n: 2 }]), { type: "ended", seriesId: R, n: 2 }).state;
  const a = run(p, { type: "back" }); assert.equal(a.handled, true); assert.equal(a.state.paywall, null);
  const s = seq([{ type: "open", seriesId: R, n: 1 }]);
  const b = run(s, { type: "back" }); assert.equal(b.handled, true); assert.equal(topOf(b.state).name, "root");
  const i = initialNav(); const c = run(i, { type: "back" }); assert.equal(c.handled, false); assert.equal(c.state, i);
});
test("series: push detail; back returns; episode from the detail pushes the player above it", () => {
  const a = run(initialNav(), { type: "push", screen: { name: "series", seriesId: R } });
  assert.deepEqual(topOf(a.state), { name: "series", seriesId: R }); assert.deepEqual(a.effects, []);
  const o = run(a.state, { type: "open", seriesId: R, n: 1 }).state;
  assert.deepEqual(o.stacks.home, [{ name: "root" }, { name: "series", seriesId: R }, W(R, 1)]);
  const b = run(o, { type: "back" }); assert.deepEqual(topOf(b.state), { name: "series", seriesId: R });
});

// ---- money off ----
test("off: a would-be locked episode plays; no paywall ever", () => {
  const r = runOff(initialNav(), { type: "open", seriesId: R, n: 3 });
  assert.deepEqual(topOf(r.state), W(R, 3)); assert.equal(r.state.paywall, null); assert.deepEqual(r.effects, []);
  assert.deepEqual(runOff(initialNav(), { type: "open", seriesId: R, n: 4 }).effects, [{ type: "announce", key: "toast_soon" }]);
});
test("off: ended goes straight to the next episode, then caught-up toast", () => {
  const s2 = seq([{ type: "open", seriesId: R, n: 2 }], ctx(undefined, "off"));
  const a = runOff(s2, { type: "ended", seriesId: R, n: 2 });
  assert.deepEqual(topOf(a.state), W(R, 3)); assert.equal(a.state.paywall, null);
  assert.deepEqual(runOff(a.state, { type: "ended", seriesId: R, n: 3 }).effects, [{ type: "announce", key: "toast_more_soon" }]);
});
test("off: per series flag — the money-off series never paywalls even when another series has money on", () => {
  const r = run(initialNav(), { type: "open", seriesId: "night", n: 3 });
  assert.equal(r.state.paywall, null); assert.deepEqual(topOf(r.state), W("night", 3));
});
test("off: stale paywall + unlock/closePaywall are inert and grant nothing", () => {
  const p = run(initialNav(), { type: "open", seriesId: R, n: 3 }).state; // opened while money was on
  for (const e of [{ type: "unlock", kind: "week" }, { type: "unlock", kind: "coins" }, { type: "closePaywall" }]) {
    const r = runOff(p, e); assert.equal(r.state, p); assert.deepEqual(r.effects, []);
  }
});
test("off: a stale paywall never traps Back", () => {
  const p = run(initialNav(), { type: "open", seriesId: R, n: 3 }).state;
  const r = runOff(p, { type: "back" }); assert.equal(r.handled, true); assert.equal(r.state.paywall, null);
});
test("both modes: same open with paywall or without (parametrized)", () => {
  for (const [mon, walls] of [["demo", true], ["live", true], ["off", false]] as const) {
    const r = navReduce2(initialNav(), { type: "open", seriesId: R, n: 3 }, ctx(undefined, mon));
    assert.equal(!!r.state.paywall, walls, mon); assert.equal(topOf(r.state).name, walls ? "root" : "watch", mon);
  }
});
test("off: no event emits a grant", () => {
  const p = run(initialNav(), { type: "open", seriesId: R, n: 3 }).state;
  for (const e of [{ type: "open", seriesId: R, n: 3 }, { type: "ended", seriesId: R, n: 2 }, { type: "unlock", kind: "week" }]) {
    for (const s of [initialNav(), p]) assert.deepEqual(runOff(s, e).effects.filter((f: any) => f.type.startsWith("grant")), []);
  }
});

// ---- tabs and stacks ----
test("initial state: Home tab, Popular, one root per tab, no layers, tab bar shown", () => {
  const s = initialNav();
  assert.equal(s.tab, "home"); assert.equal(s.homeSub, "popular"); assert.equal(s.sheet, null); assert.equal(s.paywall, null);
  assert.deepEqual(TABS, ["home", "foryou", "mylist", "me"]);
  for (const t of TABS) assert.deepEqual(s.stacks[t], [{ name: "root" }]);
  assert.equal(showTabBar(s), true);
});
test("switching tabs keeps each tab's own stack", () => {
  const s = seq([{ type: "push", screen: { name: "series", seriesId: R } }, { type: "tab", tab: "me" }, { type: "push", screen: { name: "settings" } }, { type: "tab", tab: "home" }]);
  assert.equal(s.tab, "home"); assert.deepEqual(topOf(s), { name: "series", seriesId: R });
  assert.deepEqual(s.stacks.me, [{ name: "root" }, { name: "settings" }]);
});
test("re-tapping the active tab pops to its root, keeps the Home sub-tab, scrolls to top", () => {
  const s = seq([{ type: "homeSub", sub: "categories" }, { type: "push", screen: { name: "genre", genre: "thriller" } }, { type: "push", screen: { name: "series", seriesId: R } }]);
  const r = run(s, { type: "tab", tab: "home" });
  assert.deepEqual(r.state.stacks.home, [{ name: "root" }]); assert.equal(r.state.homeSub, "categories");
  assert.deepEqual(r.effects, [{ type: "scrollTop", tab: "home" }]);
});
test("re-tapping the active tab at its root: same state, scroll to top", () => {
  const s = initialNav(); const r = run(s, { type: "tab", tab: "home" });
  assert.equal(r.state, s); assert.deepEqual(r.effects, [{ type: "scrollTop", tab: "home" }]);
});
test("re-tap does not touch other tabs' stacks", () => {
  const s = seq([{ type: "tab", tab: "me" }, { type: "push", screen: { name: "about" } }, { type: "tab", tab: "home" }, { type: "push", screen: { name: "search" } }]);
  const r = run(s, { type: "tab", tab: "home" }).state;
  assert.deepEqual(r.stacks.me, [{ name: "root" }, { name: "about" }]);
});
test("homeSub: replace (no stack entry); unknown sub ignored; same sub = same state", () => {
  const s = run(initialNav(), { type: "homeSub", sub: "new" }).state;
  assert.equal(s.homeSub, "new"); assert.deepEqual(s.stacks.home, [{ name: "root" }]);
  assert.equal(run(s, { type: "homeSub", sub: "new" }).state, s);
  assert.equal(run(s, { type: "homeSub", sub: "rewards" }).state, s);
  assert.equal(run(s, { type: "back" }).handled, false); // sub-tabs add no history
});
test("invalid tab / invalid screen pushes / root push -> same state", () => {
  const s = initialNav();
  for (const e of [{ type: "tab", tab: "rewards" }, { type: "push", screen: { name: "root" } }, { type: "push", screen: { name: "watch", seriesId: R } }, { type: "push", screen: { name: "genre" } }, { type: "push", screen: null }, { type: "push", screen: { name: "paywall" } }]) {
    assert.equal(run(s, e).state, s);
  }
});
test("unknown actions return the same state object", () => {
  const s = seq([{ type: "push", screen: { name: "search" } }]);
  for (const e of [{ type: "nope" }, { type: "legal", kind: "terms" }, { type: "again" }, null, undefined, 42]) {
    const r = navReduce2(s, e as unknown as NavEvent, ctx()); assert.equal(r.state, s); assert.deepEqual(r.effects, []);
  }
});
test("pushing the same screen as the top does not duplicate it", () => {
  const s = seq([{ type: "push", screen: { name: "search" } }]);
  assert.equal(run(s, { type: "push", screen: { name: "search" } }).state, s);
});
test("stack depth is capped at MAX_STACK; the root is kept and the oldest pushed screens drop", () => {
  let s = initialNav();
  for (let i = 1; i <= MAX_STACK + 5; i++) s = run(s, { type: "push", screen: { name: "series", seriesId: "s" + i } }).state;
  assert.equal(s.stacks.home.length, MAX_STACK); assert.deepEqual(s.stacks.home[0], { name: "root" });
  assert.deepEqual(topOf(s), { name: "series", seriesId: "s" + (MAX_STACK + 5) });
  assert.deepEqual(s.stacks.home[1], { name: "series", seriesId: "s7" });
});
test("open from a series on For You pushes on the For You stack", () => {
  const s = seq([{ type: "tab", tab: "foryou" }, { type: "open", seriesId: R, n: 1 }]);
  assert.deepEqual(s.stacks.foryou, [{ name: "root" }, W(R, 1)]); assert.deepEqual(s.stacks.home, [{ name: "root" }]);
});

// ---- back order ----
test("back order: sheet -> pushed screen -> Home root -> unhandled", () => {
  let s = seq([{ type: "tab", tab: "mylist" }, { type: "open", seriesId: R, n: 1 }, { type: "sheet", sheet: { kind: "episodes", seriesId: R, currentN: 1 } }]);
  const steps: Array<[string, string, boolean]> = [];
  for (let i = 0; i < 4; i++) { const r = run(s, { type: "back" }); s = r.state; steps.push([s.tab, topOf(s).name + (s.sheet ? "+sheet" : ""), r.handled!]); }
  assert.deepEqual(steps, [["mylist", "watch", true], ["mylist", "root", true], ["home", "root", true], ["home", "root", false]]);
});
test("back on another tab's root goes to Home without changing the Home stack", () => {
  const s = seq([{ type: "push", screen: { name: "search" } }, { type: "tab", tab: "me" }]);
  const r = run(s, { type: "back" }); assert.equal(r.state.tab, "home"); assert.deepEqual(topOf(r.state), { name: "search" });
});

// ---- sheets ----
test("sheet open / close; closing with no sheet is the same state", () => {
  const s = run(initialNav(), { type: "sheet", sheet: { kind: "firstrun" } }).state;
  assert.deepEqual(s.sheet, { kind: "firstrun" });
  const c = run(s, { type: "sheet", sheet: null }).state; assert.equal(c.sheet, null);
  assert.equal(run(c, { type: "sheet", sheet: null }).state, c);
});
test("invalid sheets are ignored", () => {
  const s = initialNav();
  for (const sh of [{ kind: "paywall" }, { kind: "episodes" }, { kind: "share" }, { kind: "episodes", seriesId: R, currentN: -1 }, "reset"]) assert.equal(run(s, { type: "sheet", sheet: sh }).state, s);
});
test("a new sheet replaces the open one (one sheet layer)", () => {
  const s = seq([{ type: "sheet", sheet: { kind: "playback" } }, { type: "sheet", sheet: { kind: "report", seriesId: R, n: 2 } }]);
  assert.deepEqual(s.sheet, { kind: "report", seriesId: R, n: 2 });
});
test("Episodes sheet tile: replaces the player with that episode and closes the sheet", () => {
  const s = seq([{ type: "open", seriesId: R, n: 1 }, { type: "sheet", sheet: { kind: "episodes", seriesId: R, currentN: 1 } }]);
  const r = run(s, { type: "open", seriesId: R, n: 2 }).state;
  assert.equal(r.sheet, null); assert.deepEqual(r.stacks.home, [{ name: "root" }, W(R, 2)]);
});
test("Episodes sheet tile on a soon episode: toast, sheet stays open", () => {
  const s = seq([{ type: "open", seriesId: R, n: 1 }, { type: "sheet", sheet: { kind: "episodes", seriesId: R } }]);
  const r = run(s, { type: "open", seriesId: R, n: 4 }); assert.equal(r.state, s); assert.deepEqual(r.effects, [{ type: "announce", key: "toast_soon" }]);
});
test("switching tab or pushing closes the sheet", () => {
  const s = seq([{ type: "sheet", sheet: { kind: "reset" } }]);
  assert.equal(run(s, { type: "tab", tab: "me" }).state.sheet, null);
  assert.equal(run(s, { type: "push", screen: { name: "about" } }).state.sheet, null);
});

// ---- tab bar ----
test("showTabBar: tab roots and Search only", () => {
  const cases: Array<[Screen, boolean]> = [
    [{ name: "search" }, true], [{ name: "series", seriesId: R }, false], [{ name: "genre", genre: "x" }, false], [{ name: "shelf", id: "a" }, false],
    [{ name: "settings" }, false], [{ name: "about" }, false], [{ name: "terms" }, false], [{ name: "privacy" }, false],
  ];
  for (const [screen, want] of cases) assert.equal(showTabBar(run(initialNav(), { type: "push", screen }).state), want, screen.name);
  assert.equal(showTabBar(onWatch(1)), false);
  for (const t of TABS) assert.equal(showTabBar(run(initialNav(), { type: "tab", tab: t }).state), true, t);
});
test("showTabBar: hidden under the paywall, back after closing it", () => {
  const p = run(initialNav(), { type: "open", seriesId: R, n: 3 }).state;
  assert.equal(showTabBar(p), false); assert.equal(showTabBar(run(p, { type: "closePaywall" }).state), true);
});
test("re-tap with a paywall pinned to a popped level drops the paywall", () => {
  const p = run(seq([{ type: "open", seriesId: R, n: 2 }]), { type: "ended", seriesId: R, n: 2 }).state;
  const pushed = run(p, { type: "push", screen: { name: "terms" } }).state;
  const r = run(pushed, { type: "tab", tab: "home" }).state;
  assert.equal(r.paywall, null); assert.deepEqual(r.stacks.home, [{ name: "root" }]);
});

// ---- purity ----
test("the reducer never mutates its input", () => {
  const s = seq([{ type: "open", seriesId: R, n: 1 }, { type: "sheet", sheet: { kind: "playback" } }]);
  const before = JSON.stringify(s);
  for (const e of [{ type: "back" }, { type: "tab", tab: "home" }, { type: "ended", seriesId: R, n: 1 }, { type: "push", screen: { name: "search" } }]) run(s, e);
  assert.equal(JSON.stringify(s), before);
});
test("navStack.ts is pure: no React or React Native imports", () => {
  const src = fs.readFileSync(path.join(__dirname, "../core/navStack.ts"), "utf8");
  assert.equal(/from\s+["'](react|react-native|expo-router)["']/.test(src), false);
});
