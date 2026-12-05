import assert from "../testing/assert";
import { homeRow, homeRows, homeButtonTarget, showDemoFooter, resetProgressOnly } from "../core/homeView";
import { homeTarget } from "../core/progress";
import { episodeAccess } from "../core/entitlements";
import { copyKey, hasFreeVariant, tm, t } from "../data/copy";
import copyJson from "../data/copy.json";
import { defaultState } from "../core/state";
import { sampleCatalog } from "../testing/helpers";

const cat = sampleCatalog() as any;
const NOW = 1_700_000_000_000;
const withMode = (m?: string): any => ({ ...cat, series: { ...cat.series, ...(m ? { monetization: m } : {}) } });
const states = [
  defaultState(),
  { ...defaultState(), last: 2, progress: { 2: 30 } },
  { ...defaultState(), last: 2, progress: {}, entitlements: { weeklyUntil: NOW + 5000, episodes: [] } },
  { ...defaultState(), last: 5, progress: { 5: 10 }, entitlements: { weeklyUntil: 0, episodes: [3] } },
] as any[];

test("off: no free/locked/unlocked tags, no lock icons; only Soon is tagged", () => {
  for (const s of states) {
    const rows = homeRows(withMode("off"), s, NOW);
    assert.deepEqual(rows.map((r) => r.tag), [undefined, undefined, undefined, "soon", undefined]);
    assert.deepEqual(rows.map((r) => r.icon), ["play", "play", "play", "clock", "play"]);
  }
});
test("demo (and absent flag): exactly the old decoration", () => {
  for (const m of ["demo", undefined, "live"]) {
    const rows = homeRows(withMode(m), defaultState(), NOW);
    assert.deepEqual(rows.map((r) => r.tag), ["free", "free", "locked", "soon", "locked"]);
    assert.deepEqual(rows.map((r) => r.icon), ["play", "play", "lock", "clock", "lock"]);
  }
  const r = homeRow(withMode("demo"), cat.episodes[2], { ...defaultState(), entitlements: { weeklyUntil: 0, episodes: [3] } } as any, NOW);
  assert.equal(r.tag, "unlocked"); assert.equal(r.icon, "unlock");
  for (const s of states) for (const e of cat.episodes) assert.equal(homeRow(withMode("demo"), e, s, NOW).access, episodeAccess(e, 2, s.entitlements, NOW, "demo"));
});
test("button target: demo identical to the old homeTarget; off never lands on a locked episode", () => {
  for (const s of states) assert.deepEqual(homeButtonTarget(withMode("demo"), s, NOW), homeTarget({ catalog: withMode("demo"), state: s, now: NOW }));
  const t0 = homeButtonTarget(withMode("off"), { ...defaultState(), last: 2, progress: { 2: 30 } } as any, NOW);
  assert.deepEqual(t0, { n: 2, kind: "continue" });
  const t1 = homeButtonTarget(withMode("off"), { ...defaultState(), last: 2, progress: {} } as any, NOW);
  assert.deepEqual(t1, { n: 3, kind: "continue" }); // 3 is "locked" in demo, open when off
});
test("demo footer only while money is on", () => {
  assert.equal(showDemoFooter(withMode("off")), false);
  assert.equal(showDemoFooter(withMode("demo")), true);
  assert.equal(showDemoFooter(cat), true);
});
test("resetProgressOnly clears progress and last, keeps entitlements, likes, settings", () => {
  const s: any = { ...defaultState(), last: 3, progress: { 3: 9 }, likes: [1], myList: true, entitlements: { weeklyUntil: NOW, episodes: [3] } };
  const r = resetProgressOnly(s);
  assert.equal(r.last, null); assert.deepEqual(r.progress, {});
  assert.deepEqual(r.entitlements, s.entitlements); assert.deepEqual(r.likes, [1]); assert.equal(r.myList, true);
});
test("copy: _free used only when off and present; demo keeps the demo string", () => {
  assert.equal(copyKey("home_reset_demo", "off"), "home_reset_demo_free");
  assert.equal(copyKey("home_reset_demo", "demo"), "home_reset_demo");
  assert.equal(copyKey("home_reset_demo", undefined), "home_reset_demo");
  assert.equal(copyKey("home_empty", "off"), "home_empty"); // no variant: falls back
  assert.equal(tm("home_reset_demo", "off"), "Reset data on this device");
  assert.equal(tm("home_reset_demo", "demo"), "Reset demo");
  assert.equal(t("ai_badge_series"), "AI-generated fictional series");
});
test("copy: every _free key has a base key; free variants contain no money words", () => {
  const copy = copyJson as Record<string, string>;
  const free = Object.keys(copy).filter((k) => k.endsWith("_free") && k !== "ep_tag_free" && k !== "meta_free"); // "Free" labels, not variants
  assert.ok(free.length >= 8);
  const money = /\b(coins?|pass(es)?|unlock\w*|lock(ed)?|paid|pay\w*|payments?|charg\w+|demo|buy|sell|purchas\w+|price\w*|refunds?|paywall|subscri\w+)\b/i;
  for (const k of free) {
    assert.ok(hasFreeVariant(k.slice(0, -5)) && k.slice(0, -5) in copy, k);
    assert.ok(!money.test(copy[k]), `${k}: ${copy[k]}`);
  }
  for (const k of ["library_empty_body", "home_reset_demo", "home_reset_confirm", "privacy_body", "terms_body", "terms_owner_todo", "privacy_owner_todo", "profile_reset", "profile_demo_banner"]) assert.ok(hasFreeVariant(k), k);
});
