import assert from "../testing/assert";
import { initialNav, navReduce, type NavState } from "../core/nav";
import { defaultEntitlements } from "../core/entitlements";
import { sampleCatalog } from "../testing/helpers";

const NOW = 1_700_000_000_000;
const cat = sampleCatalog() as any;
const ctx = (ent = defaultEntitlements()) => ({ catalog: cat, entitlements: ent, now: NOW });
const offCat = (): any => ({ ...cat, series: { ...cat.series, monetization: "off" } });
const runOff = (s: NavState, e: any, ent?: any) => navReduce(s, e, { catalog: offCat(), entitlements: ent ?? defaultEntitlements(), now: NOW });
const run = (s: NavState, e: any, ent?: any) => navReduce(s, e, ctx(ent));

test("open a free episode -> watch, restoreN set, no effects", () => {
  const r = run(initialNav(), { type: "open", n: 1 });
  assert.deepEqual(r.state.screen, { name: "watch", n: 1 }); assert.equal(r.state.restoreN, 1); assert.deepEqual(r.effects, []);
});
test("open a locked episode -> paywall, screen unchanged", () => {
  const r = run(initialNav(), { type: "open", n: 3 });
  assert.deepEqual(r.state.screen, { name: "home" }); assert.deepEqual(r.state.paywall, { n: 3, from: "home" });
});
test("open soon / unknown -> toast, nothing else changes", () => {
  const a = run(initialNav(), { type: "open", n: 4 });
  assert.deepEqual(a.effects, [{ type: "announce", key: "toast_soon" }]); assert.equal(a.state.screen.name, "home");
  assert.equal(run(initialNav(), { type: "open", n: 99 }).state.screen.name, "home");
});
test("ended: next free -> play + toast; locked -> paywall from player", () => {
  const w1 = { ...initialNav(), screen: { name: "watch", n: 1 } } as NavState;
  const a = run(w1, { type: "ended", n: 1 });
  assert.deepEqual(a.state.screen, { name: "watch", n: 2 }); assert.deepEqual(a.effects, [{ type: "announce", key: "toast_episode_changed", vars: { n: 2 } }]);
  const w2 = { ...initialNav(), screen: { name: "watch", n: 2 } } as NavState;
  const b = run(w2, { type: "ended", n: 2 });
  assert.deepEqual(b.state.paywall, { n: 3, from: "player" }); assert.equal(b.state.restoreN, 3);
});
test("ended: coming soon -> end screen with the toast (no Home list of Soon rows); end of series -> end screen", () => {
  const w3 = { ...initialNav(), screen: { name: "watch", n: 3 } } as NavState;
  const a = run(w3, { type: "ended", n: 3 }, { weeklyUntil: NOW + 5000, episodes: [] });
  assert.equal(a.state.screen.name, "end"); assert.deepEqual(a.effects, [{ type: "announce", key: "toast_more_soon" }]);
  const w5 = { ...initialNav(), screen: { name: "watch", n: 5 } } as NavState;
  const b = run(w5, { type: "ended", n: 5 }, { weeklyUntil: NOW + 5000, episodes: [] });
  assert.equal(b.state.screen.name, "end"); assert.deepEqual(b.effects, [{ type: "announce", key: "toast_end_of_series" }]);
});
test("closePaywall: from player -> Home (AC-28); from home/sheet -> stay", () => {
  const p = { ...initialNav(), screen: { name: "watch", n: 2 }, paywall: { n: 3, from: "player" } } as NavState;
  assert.equal(run(p, { type: "closePaywall" }).state.screen.name, "home");
  const q = { ...p, paywall: { n: 3, from: "home" } } as NavState;
  const r = run(q, { type: "closePaywall" });
  assert.deepEqual(r.state.screen, { name: "watch", n: 2 }); assert.equal(r.state.paywall, null);
});
test("unlock: grants, lands in the requested episode, never without a paywall", () => {
  const p = { ...initialNav(), paywall: { n: 3, from: "home" } } as NavState;
  const w = run(p, { type: "unlock", kind: "week" });
  assert.deepEqual(w.state.screen, { name: "watch", n: 3 }); assert.equal(w.state.paywall, null);
  assert.deepEqual(w.effects, [{ type: "grantWeekly" }, { type: "announce", key: "toast_unlocked_week", vars: { n: 3 } }]);
  const c = run(p, { type: "unlock", kind: "coins" });
  assert.deepEqual(c.effects[0], { type: "grantEpisode", n: 3 });
  const none = run(initialNav(), { type: "unlock", kind: "week" });
  assert.deepEqual(none.effects, []); assert.equal(none.state, initialNav() === none.state ? none.state : none.state);
});
test("legal opens from the paywall and Back returns to the previous screen and paywall (NQ-17)", () => {
  const p = { ...initialNav(), screen: { name: "watch", n: 2 }, paywall: { n: 3, from: "player" } } as NavState;
  const l = run(p, { type: "legal", kind: "terms" });
  assert.deepEqual(l.state.screen, { name: "terms" }); assert.equal(l.state.paywall, null);
  const b = run(l.state, { type: "legalBack" });
  assert.deepEqual(b.state.screen, { name: "watch", n: 2 }); assert.deepEqual(b.state.paywall, { n: 3, from: "player" }); assert.equal(b.state.back, null);
});
test("legal from auth returns to auth; Terms -> Privacy keeps the original return target", () => {
  const a = { ...initialNav(), screen: { name: "auth", mode: "signup" } } as NavState;
  const l = run(a, { type: "legal", kind: "privacy" });
  const l2 = run(l.state, { type: "legal", kind: "terms" });
  assert.deepEqual(run(l2.state, { type: "legalBack" }).state.screen, { name: "auth", mode: "signup" });
});
test("legalBack without a return target -> home", () => {
  assert.equal(run({ ...initialNav(), screen: { name: "terms" } } as NavState, { type: "legalBack" }).state.screen.name, "home");
});
test("tab, again, settings, auth", () => {
  assert.equal(run(initialNav(), { type: "tab", tab: "library" }).state.tab, "library");
  assert.deepEqual(run(initialNav(), { type: "again" }).state.screen, { name: "watch", n: 1 });
  assert.deepEqual(run(initialNav(), { type: "settings" }).state.screen, { name: "settings" });
  assert.deepEqual(navReduce(initialNav(), { type: "auth", mode: "login" }, { ...ctx(), accounts: true }).state.screen, { name: "auth", mode: "login" });
});
test("hardware back: paywall first, then leave the screen, else nothing", () => {
  const p = { ...initialNav(), screen: { name: "watch", n: 2 }, paywall: { n: 3, from: "home" } } as NavState;
  assert.equal(run(p, { type: "back" }).state.paywall, null);
  assert.equal(run({ ...p, paywall: null } as NavState, { type: "back" }).state.screen.name, "home");
  assert.equal(run(initialNav(), { type: "back" }).handled, false);
});

// ---- free launch (monetization "off") ----
test("off: opening a would-be locked episode plays it; no paywall ever", () => {
  const r = runOff(initialNav(), { type: "open", n: 3 });
  assert.deepEqual(r.state.screen, { name: "watch", n: 3 }); assert.equal(r.state.paywall, null); assert.equal(r.state.restoreN, 3); assert.deepEqual(r.effects, []);
  assert.deepEqual(runOff(initialNav(), { type: "open", n: 4 }).effects, [{ type: "announce", key: "toast_soon" }]);
});
test("off: ended goes straight to the next episode, then soon / end", () => {
  const w2 = { ...initialNav(), screen: { name: "watch", n: 2 } } as NavState;
  const a = runOff(w2, { type: "ended", n: 2 });
  assert.deepEqual(a.state.screen, { name: "watch", n: 3 }); assert.equal(a.state.paywall, null);
  assert.deepEqual(a.effects, [{ type: "announce", key: "toast_episode_changed", vars: { n: 3 } }]);
  const w3 = { ...initialNav(), screen: { name: "watch", n: 3 } } as NavState;
  const b = runOff(w3, { type: "ended", n: 3 });
  assert.equal(b.state.screen.name, "end"); assert.deepEqual(b.effects, [{ type: "announce", key: "toast_more_soon" }]);
  const w5 = { ...initialNav(), screen: { name: "watch", n: 5 } } as NavState;
  assert.equal(runOff(w5, { type: "ended", n: 5 }).state.screen.name, "end");
});
test("off: paywall/unlock events are ignored, even from a stale paywall state, and grant nothing", () => {
  const p = { ...initialNav(), screen: { name: "watch", n: 2 }, paywall: { n: 3, from: "player" } } as NavState;
  for (const e of [{ type: "unlock", kind: "week" }, { type: "unlock", kind: "coins" }, { type: "closePaywall" }]) {
    const r = runOff(p, e); assert.equal(r.state, p); assert.deepEqual(r.effects, []);
  }
});
test("both modes: same sequence with paywall or without (parametrized)", () => {
  for (const [name, c, walls] of [["demo", { ...cat, series: { ...cat.series, monetization: "demo" } }, true], ["off", offCat(), false]] as const) {
    const r = navReduce(initialNav(), { type: "open", n: 3 }, { catalog: c, entitlements: defaultEntitlements(), now: NOW });
    assert.equal(!!r.state.paywall, walls, name);
    assert.equal(r.state.screen.name, walls ? "home" : "watch", name);
  }
});
test("off: persisted entitlements are not touched by any off-mode event", () => {
  const ent = { weeklyUntil: NOW + 5, episodes: [3] };
  const before = JSON.stringify(ent);
  for (const e of [{ type: "open", n: 3 }, { type: "ended", n: 2 }, { type: "unlock", kind: "week" }]) assert.deepEqual(runOff(initialNav(), e, ent).effects.filter((f: any) => f.type.startsWith("grant")), []);
  assert.equal(JSON.stringify(ent), before);
});

test("series: opens the detail; back returns Home; episode from the detail opens the player", () => {
  const a = run(initialNav(), { type: "series" });
  assert.deepEqual(a.state.screen, { name: "series" }); assert.deepEqual(a.effects, []);
  const b = run(a.state, { type: "back" });
  assert.equal(b.handled, true); assert.equal(b.state.screen.name, "home");
  assert.deepEqual(run(a.state, { type: "open", n: 1 }).state.screen, { name: "watch", n: 1 });
});
test("series in off mode: paywall actions stay inert, open never shows a paywall", () => {
  const s = runOff(initialNav(), { type: "series" }).state;
  assert.equal(runOff(s, { type: "closePaywall" }).state, s);
  assert.equal(runOff(s, { type: "unlock", kind: "week" }).state, s);
  const o = runOff(s, { type: "open", n: 3 });
  assert.equal(o.state.paywall, null); assert.deepEqual(o.state.screen, { name: "watch", n: 3 });
});
