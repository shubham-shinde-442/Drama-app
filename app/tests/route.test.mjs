import test from "node:test";
import assert from "node:assert/strict";
import { parseHash, buildHash, resolveRoute, resolveRoute2, historyMode, backPlan, MAX_HASH } from "../core/router.js";
import { sampleCatalog } from "./helpers.mjs";

test("parseHash valid routes", () => {
  assert.deepEqual(parseHash(""), { name: "home", invalid: false });
  assert.deepEqual(parseHash("#"), { name: "home", invalid: false });
  assert.deepEqual(parseHash("#/"), { name: "home", invalid: false });
  const legacy3 = { name: "watch", seriesId: null, n: 3, legacy: true, invalid: false };
  assert.deepEqual(parseHash("#/watch/3"), legacy3);
  assert.deepEqual(parseHash("#/unlock/12"), { name: "unlock", n: 12, invalid: false });
  assert.deepEqual(parseHash("#/watch/3/"), legacy3);
  assert.deepEqual(parseHash("/watch/3"), legacy3, "no leading #");
});
test("parseHash invalid -> home flagged invalid", () => {
  for (const h of ["#/watch", "#/watch/", "#/watch/0", "#/watch/-1", "#/watch/1.5", "#/watch/abc", "#/watch/02",
    "#/nope", "#/unlock/x", "#/watch/99999999999999999999", "#/WATCH/1", "#//", "#/watch/%00", null, undefined, 5, {}]) {
    const r = parseHash(h);
    assert.equal(r.name, "home", String(h));
    assert.equal(r.invalid, true, String(h));
  }
});
test("buildHash", () => {
  assert.equal(buildHash({ name: "home" }), "#/");
  assert.equal(buildHash({ name: "watch", n: 3 }), "#/watch/3");
  assert.equal(buildHash({ name: "unlock", n: 4 }), "#/unlock/4");
  assert.equal(buildHash({ name: "watch", n: 0 }), "#/");
  assert.equal(buildHash({ name: "watch", n: "x" }), "#/");
  assert.equal(buildHash({ name: "bogus", n: 1 }), "#/");
  assert.equal(buildHash(null), "#/");
});
test("round trip", () => {
  for (const r of [{ name: "home" }, { name: "watch", n: 7 }, { name: "unlock", n: 2 }]) {
    const p = parseHash(buildHash(r));
    assert.equal(p.name, r.name); assert.equal(p.n, r.n);
  }
});
test("resolveRoute: reconcile with catalog + entitlements", () => {
  const cat = sampleCatalog(), none = { weeklyUntil: 0, episodes: [] }, now = 1000;
  const r = (route, ent = none) => resolveRoute(route, cat, ent, now);
  assert.deepEqual(r({ name: "home" }), { name: "home" });
  assert.deepEqual(r({ name: "watch", n: 1 }), { name: "watch", n: 1 });
  assert.deepEqual(r({ name: "watch", n: 3 }), { name: "unlock", n: 3 }, "locked -> unlock");
  assert.deepEqual(r({ name: "watch", n: 3 }, { weeklyUntil: 5000, episodes: [] }), { name: "watch", n: 3 });
  assert.deepEqual(r({ name: "watch", n: 4 }), { name: "home" }, "coming soon -> home");
  assert.deepEqual(r({ name: "watch", n: 99 }), { name: "home" }, "unknown -> home");
  assert.deepEqual(r({ name: "unlock", n: 3 }), { name: "unlock", n: 3 });
  assert.deepEqual(r({ name: "unlock", n: 1 }), { name: "watch", n: 1 }, "already open -> watch (race)");
  assert.deepEqual(r({ name: "unlock", n: 4 }), { name: "home" });
  assert.deepEqual(r({ name: "unlock", n: 99 }), { name: "home" });
  assert.deepEqual(resolveRoute({ name: "watch", n: 1 }, null, none, now), { name: "home" }, "no catalog");
});

test("legal routes #/terms and #/privacy", () => {
  assert.deepEqual(parseHash("#/terms"), { name: "terms", invalid: false });
  assert.deepEqual(parseHash("#/privacy/"), { name: "privacy", invalid: false });
  assert.equal(parseHash("#/terms/1").invalid, true);
  assert.equal(parseHash("#/Terms").invalid, true);
  assert.equal(buildHash({ name: "terms" }), "#/terms");
  assert.equal(buildHash({ name: "privacy" }), "#/privacy");
  const cat = sampleCatalog();
  assert.deepEqual(resolveRoute({ name: "terms" }, cat, { weeklyUntil: 0, episodes: [] }, 1), { name: "terms" });
  assert.deepEqual(resolveRoute({ name: "privacy" }, null, null, 1), { name: "privacy" }, "legal pages work without a catalog");
});

test("backPlan: history.back only when the app pushed entries", () => {
  assert.equal(backPlan(1), "back"); assert.equal(backPlan(3), "back");
  for (const d of [0, -1, NaN, undefined, null, "2"]) assert.equal(backPlan(d), "replace-home");
});

test("resolveRoute with monetization off: unlock plays, soon stays home, no unlock route ever", () => {
  const cat = sampleCatalog(); cat.series.monetization = "off";
  const none = { weeklyUntil: 0, episodes: [] }, r = (route) => resolveRoute(route, cat, none, 1000);
  assert.deepEqual(r({ name: "unlock", n: 3 }), { name: "watch", n: 3 }, "#/unlock/3 just plays");
  assert.deepEqual(r({ name: "watch", n: 3 }), { name: "watch", n: 3 }, "no lock");
  assert.deepEqual(r({ name: "unlock", n: 5 }), { name: "watch", n: 5 });
  assert.deepEqual(r({ name: "unlock", n: 4 }), { name: "home" }, "soon -> home");
  assert.deepEqual(r({ name: "watch", n: 4 }), { name: "home" });
  assert.deepEqual(r({ name: "unlock", n: 99 }), { name: "home" });
});
test("resolveRoute: demo and live behave the same (locked -> unlock)", () => {
  for (const m of ["demo", "live", undefined]) {
    const cat = sampleCatalog(); if (m) cat.series.monetization = m;
    assert.deepEqual(resolveRoute({ name: "watch", n: 3 }, cat, { weeklyUntil: 0, episodes: [] }, 1), { name: "unlock", n: 3 }, String(m));
  }
});

// ---- W1-08: ADR-010 decision 3.1 routes ----
const v3 = () => ({
  schema: 3, app: { name: "X" },
  series: [
    { id: "room-12", title: "ROOM 12", freeEpisodes: 2, monetization: "off", genres: ["Thriller"], episodes: sampleCatalog().episodes },
    { id: "night_shift", title: "Night", freeEpisodes: 1, monetization: "demo", genres: ["Drama"], episodes: [
      { n: 1, title: "A", video: "media/a.mp4" }, { n: 2, title: "B", video: "media/b.mp4" }, { n: 3, title: "Soon" }] },
  ],
  shelves: [{ id: "top-picks", title: "Top", seriesIds: ["room-12"] }], featured: [], ranking: [],
});
const none = { weeklyUntil: 0, episodes: [] };

test("W1-08 every route round-trips through buildHash/parseHash", () => {
  const routes = [
    [{ name: "home" }, "#/"], [{ name: "new" }, "#/new"], [{ name: "ranking" }, "#/ranking"], [{ name: "categories" }, "#/categories"],
    [{ name: "genre", genre: "thriller" }, "#/genre/thriller"], [{ name: "genre", genre: "sci-fi & fantasy" }, "#/genre/sci-fi%20%26%20fantasy"],
    [{ name: "genre", genre: "ドラマ" }, "#/genre/%E3%83%89%E3%83%A9%E3%83%9E"],
    [{ name: "shelf", id: "top-picks" }, "#/shelf/top-picks"], [{ name: "search" }, "#/search"], [{ name: "foryou" }, "#/foryou"],
    [{ name: "series", seriesId: "room-12" }, "#/series/room-12"], [{ name: "watch", seriesId: "night_shift", n: 2 }, "#/watch/night_shift/2"],
    [{ name: "watch", seriesId: null, n: 4 }, "#/watch/4"], [{ name: "unlock", n: 3 }, "#/unlock/3"], [{ name: "mylist" }, "#/mylist"],
    [{ name: "me" }, "#/me"], [{ name: "settings" }, "#/me/settings"], [{ name: "about" }, "#/me/about"],
    [{ name: "terms" }, "#/terms"], [{ name: "privacy" }, "#/privacy"],
  ];
  for (const [route, hash] of routes) {
    assert.equal(buildHash(route), hash, JSON.stringify(route));
    const p = parseHash(hash);
    assert.equal(p.invalid, false, hash);
    for (const [k, v] of Object.entries(route)) assert.equal(p[k], v, `${hash} ${k}`);
    assert.equal(buildHash(p), hash, `rebuild ${hash}`);
  }
  assert.deepEqual(parseHash("#/series/room-12"), { name: "series", seriesId: "room-12", invalid: false });
  assert.deepEqual(parseHash("#/watch/room-12/5"), { name: "watch", seriesId: "room-12", n: 5, invalid: false }, "new watch has no legacy flag");
  assert.deepEqual(parseHash("#/watch/7"), { name: "watch", seriesId: null, n: 7, legacy: true, invalid: false });
});

test("W1-08 trailing slashes and encoded genres", () => {
  for (const h of ["#/new/", "#/series/room-12/", "#/watch/room-12/3/", "#/me/settings/", "#/genre/thriller/", "#/shelf/top-picks/"]) assert.equal(parseHash(h).invalid, false, h);
  assert.equal(parseHash("#/new//").invalid, true, "only one trailing slash");
  assert.equal(parseHash("#/genre/Thriller").genre, "thriller", "lowercased");
  assert.equal(parseHash("#/genre/sci%20fi").genre, "sci fi");
  assert.equal(parseHash("#/genre/%20drama%20").genre, "drama", "trimmed");
  const g60 = "a".repeat(60), g61 = "a".repeat(61);
  assert.equal(parseHash(`#/genre/${g60}`).genre, g60);
  assert.equal(parseHash(`#/genre/${g61}`).invalid, true, "61 chars after decoding");
  assert.equal(parseHash(`#/genre/${encodeURIComponent("é".repeat(60))}`).genre, "é".repeat(60), "limit counts decoded chars");
  for (const h of ["#/genre/%", "#/genre/%E0%A4", "#/genre/%zz", "#/genre/", "#/genre/%20", "#/genre/a%00b", "#/genre/a%2Fb", "#/genre/a%0Ab", "#/genre/a/b"]) {
    assert.doesNotThrow(() => parseHash(h));
    assert.deepEqual(parseHash(h), { name: "home", invalid: true }, h);
  }
  assert.equal(buildHash({ name: "genre", genre: "Thriller" }), "#/", "builder only takes the canonical lowercased form");
  assert.equal(buildHash({ name: "genre", genre: "a".repeat(61) }), "#/");
  assert.equal(buildHash({ name: "genre", genre: "<img src=x>" }), "#/genre/%3Cimg%20src%3Dx%3E", "encoded, never raw markup");
});

test("W1-08 bad ids, unknown routes and oversize input -> home invalid", () => {
  const bad = ["#/series/BAD!", "#/series/Room-12", "#/series/-x", "#/series/", `#/series/${"a".repeat(41)}`, "#/series/a%20b", "#/series/a/b",
    "#/watch/a/0", "#/watch/a/-1", "#/watch/a/01", "#/watch/a/x", "#/watch/BAD!/1", "#/watch/a/1/2", "#/watch//1", "#/watch/a/1000000",
    "#/shelf/Top", "#/shelf/_x", "#/shelf/", "#/unlock/a/1", "#/me/nope", "#/me/settings/x", "#/mylist/1", "#/search?q=x", "#/new?x",
    "#/home", "#/foryou/x", "#/categories/x", "#/__proto__", "#/constructor", "#/toString", "#/hasOwnProperty", "#\\x", "#/series/room-12#x",
    `#/genre/${"a".repeat(MAX_HASH)}`, "#/" + "x".repeat(10000)];
  for (const h of bad) assert.deepEqual(parseHash(h), { name: "home", invalid: true }, h);
  assert.equal(parseHash(`#/series/${"a".repeat(40)}`).invalid, false, "40-char id is the max");
  for (const r of [{ name: "series", seriesId: "BAD!" }, { name: "watch", seriesId: "Room", n: 1 }, { name: "watch", seriesId: "a", n: 0 },
    { name: "shelf", id: "../x" }, { name: "__proto__" }, { name: "toString" }, { name: "watch", seriesId: 5, n: 1 }, "x", 5]) assert.equal(buildHash(r), "#/", JSON.stringify(r));
});

test("W1-08 resolveRoute2: legacy watch -> first series, ranking, series/shelf existence", () => {
  const cat = v3(), r = (route, opts) => resolveRoute2(route, cat, none, 1000, opts);
  assert.deepEqual(r(parseHash("#/watch/3")), { name: "watch", seriesId: "room-12", n: 3 }, "legacy -> first series (money off: plays)");
  assert.deepEqual(r(parseHash("#/watch/4")), { name: "series", seriesId: "room-12" }, "legacy soon -> that series");
  assert.deepEqual(r(parseHash("#/ranking")), { name: "home" }, "no opts -> no ranking");
  assert.deepEqual(r(parseHash("#/ranking"), { hasRanking: false }), { name: "home" });
  assert.deepEqual(r(parseHash("#/ranking"), { hasRanking: true }), { name: "ranking" });
  for (const n of ["home", "new", "categories", "search", "foryou", "mylist", "me", "settings", "about", "terms", "privacy"]) assert.deepEqual(r({ name: n }), { name: n });
  assert.deepEqual(r(parseHash("#/genre/drama")), { name: "genre", genre: "drama" });
  assert.deepEqual(r(parseHash("#/series/night_shift")), { name: "series", seriesId: "night_shift" });
  assert.deepEqual(r(parseHash("#/series/nope")), { name: "home" }, "unknown series");
  assert.deepEqual(r(parseHash("#/shelf/top-picks")), { name: "shelf", id: "top-picks" });
  assert.deepEqual(r(parseHash("#/shelf/nope")), { name: "home" }, "unknown shelf");
  assert.deepEqual(r(parseHash("#/nope")), { name: "home" });
  assert.deepEqual(r({ name: "series", seriesId: "BAD!" }), { name: "home" }, "hand-built routes are checked too");
  assert.deepEqual(r(null), { name: "home" });
  assert.deepEqual(resolveRoute2(parseHash("#/watch/1"), null, none, 1), { name: "home" }, "no catalog");
  assert.deepEqual(resolveRoute2(parseHash("#/series/room-12"), { schema: 3, series: [] }, none, 1), { name: "home" });
});

test("W1-08 resolveRoute2: watch with a series id (access, soon, unknown, money on)", () => {
  const cat = v3(), r = (h, ent = none) => resolveRoute2(parseHash(h), cat, ent, 1000);
  assert.deepEqual(r("#/watch/room-12/5"), { name: "watch", seriesId: "room-12", n: 5 }, "money off: no lock");
  assert.deepEqual(r("#/watch/room-12/99"), { name: "series", seriesId: "room-12" }, "unknown episode -> detail");
  assert.deepEqual(r("#/watch/nope/1"), { name: "home" }, "unknown series -> home");
  assert.deepEqual(r("#/watch/night_shift/1"), { name: "watch", seriesId: "night_shift", n: 1 }, "free");
  assert.deepEqual(r("#/watch/night_shift/2"), { name: "unlock", seriesId: "night_shift", n: 2 }, "money on, locked");
  assert.deepEqual(r("#/watch/night_shift/2", { weeklyUntil: 5000, episodes: [] }), { name: "watch", seriesId: "night_shift", n: 2 });
  assert.deepEqual(r("#/watch/night_shift/3"), { name: "series", seriesId: "night_shift" }, "coming soon -> detail");
  assert.deepEqual(r("#/unlock/3"), { name: "watch", seriesId: "room-12", n: 3 }, "legacy unlock with money off plays the first series");
  assert.deepEqual(r("#/unlock/4"), { name: "home" }, "legacy unlock soon -> home (existing rule)");
  const view = sampleCatalog();
  assert.deepEqual(resolveRoute2(parseHash("#/watch/2"), view, none, 1), { name: "watch", seriesId: "room-12", n: 2 }, "single-series view");
  assert.deepEqual(resolveRoute2(parseHash("#/watch/other/2"), view, none, 1), { name: "home" }, "a view only answers for its own id");
});

test("W1-08 historyMode table", () => {
  const P = (h) => parseHash(h), cases = [
    [null, "#/", "replace", "first navigation"], [P("#/"), "#/new", "replace", "sub-tab"], [P("#/new"), "#/ranking", "replace", "sub-tab"],
    [P("#/ranking"), "#/categories", "replace", "sub-tab"], [P("#/categories"), "#/", "replace", "sub-tab back to Popular"],
    [P("#/"), "#/foryou", "push", "tab switch"], [P("#/foryou"), "#/mylist", "push", "tab switch"], [P("#/mylist"), "#/me", "push", "tab switch"],
    [P("#/me"), "#/", "push", "tab switch to Home"], [P("#/categories"), "#/genre/drama", "push", "genre"], [P("#/"), "#/shelf/top-picks", "push", "shelf"],
    [P("#/"), "#/search", "push", "search"], [P("#/"), "#/series/room-12", "push", "detail"], [P("#/series/room-12"), "#/watch/room-12/1", "push", "player from screen"],
    [P("#/watch/room-12/1"), "#/watch/room-12/2", "replace", "episode to episode"], [P("#/watch/room-12/1"), "#/watch/night_shift/1", "push", "other series"],
    [P("#/"), "#/watch/3", "replace", "legacy redirect"], [P("#/me"), "#/me/settings", "push", "Me push"], [P("#/me"), "#/me/about", "push", "Me push"],
    [P("#/me"), "#/terms", "push", "legal"], [P("#/series/room-12"), "#/series/room-12", "replace", "same route"],
  ];
  for (const [from, to, want, why] of cases) assert.equal(historyMode(from, P(to)), want, `${why}: ${from && buildHash(from)} -> ${to}`);
  assert.equal(historyMode(P("#/me/settings"), P("#/me"), { retap: true }), "replace", "re-tap active tab on a pushed screen");
  assert.equal(historyMode(P("#/me/settings"), P("#/me")), "push", "Back button is not this table (backPlan)");
  assert.equal(historyMode(P("#/"), null), "replace", "no target: never grow history");
  assert.equal(historyMode(P("#/watch/2"), { name: "watch", seriesId: null, n: 3 }), "replace", "legacy episode to episode");
});
