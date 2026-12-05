import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom, fire, accName, roleOf } from "./dom-stub.mjs";
import { MemStorage } from "./helpers.mjs";
import { createStore } from "../core/store.js";
import { validateCatalog } from "../core/catalog.js";
import { setReminder } from "../core/deviceActions.js";
import { useCopy } from "../ui/kit.js";
import { render, leave, metaText, formatRelease } from "../ui/detail.js";

const copy = JSON.parse(readFileSync(new URL("../data/copy.json", import.meta.url), "utf8"));
const t = (k, vars) => { let s = copy[k] ?? k; for (const [a, b] of Object.entries(vars || {})) s = s.split(`{${a}}`).join(String(b)); return s; };
const NOW = Date.UTC(2026, 11, 5, 9, 30, 0);
const raw = {
  schema: 3, app: { name: "DramaClips" },
  series: [
    { id: "room-12", title: "ROOM 12", aiLabel: "AI-generated fictional series", freeEpisodes: 2, poster: "media/room-12.jpg", monetization: "off",
      genres: ["Thriller"], tagline: "Eight years ago she made one call.",
      episodes: [
        { n: 1, title: "Too Late", video: "media/x1.mp4", captions: "burned" },
        { n: 2, title: "Say Your Side", video: "media/x2.mp4", captions: "burned" },
        { n: 3, title: "The Key", video: "media/x3.mp4", captions: "burned" },
        { n: 4, title: "Coming soon", releaseDate: "2026-12-20" },
        { n: 5, title: "Coming soon" },
        { n: 6, title: "Coming soon" },
      ] },
    { id: "future", title: "Night Shift", aiLabel: "AI-generated fictional series", freeEpisodes: 1, poster: "media/missing.jpg", monetization: "off", genres: ["Romance"],
      episodes: [{ n: 1, title: "Coming soon" }, { n: 2, title: "Coming soon" }] },
  ],
};
const v = validateCatalog(raw);
assert.equal(v.ok, true, JSON.stringify(v.errors));
const catalog = v.catalog;

let doc;
function mk(routeId = "room-12", prep) {
  const storage = new MemStorage();
  const store = createStore({ getStorage: () => storage, now: () => NOW });
  if (prep) prep(store);
  const calls = { go: [], back: 0, toasts: [], sheets: [] };
  const ctx = {
    t, tm: t, store, catalog, now: () => NOW, layout: () => "phone",
    go: (r) => calls.go.push(r), back: () => calls.back++, toast: (m) => calls.toasts.push(m),
    openSheet: (name, params) => { calls.sheets.push({ name, params }); return Promise.resolve(null); },
  };
  const root = doc.createElement("section");
  doc.body.append(root);
  render(root, ctx, { name: "series", seriesId: routeId });
  return { root, ctx, store, calls };
}
const byName = (root, sel, name) => root.querySelectorAll(sel).find((el) => accName(el) === name);
test.beforeEach(() => { leave(); doc = installDom(); useCopy(t); });

test("source: copy keys exist; no innerHTML / style= / bracket text / English literals", () => {
  const src = readFileSync(new URL("../ui/detail.js", import.meta.url), "utf8");
  const keys = [...src.matchAll(/\bt\(\s*"([a-z0-9_]+)"/g)].map((m) => m[1]).concat([...src.matchAll(/"(cta_[a-z_]+)"/g)].map((m) => m[1]));
  assert.ok(keys.length >= 14, keys.join());
  for (const k of keys) assert.equal(typeof copy[k], "string", k);
  assert.doesNotMatch(src, /\.(innerHTML|outerHTML)\b|insertAdjacentHTML/);
  assert.doesNotMatch(src, /setAttribute\(\s*["']style["']|\bstyle:\s*["']/);
  const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(code, /\[[A-Z]|My List"|Remind me|Report a problem|episodes · |Coming soon| arrives|Episode \d/);
  const css = readFileSync(new URL("../ui/detail.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b/, "no new hex values in CSS");
});

test("hero: Back + Share buttons, AI disclosure chip, h1, meta line from copy", () => {
  const { root, calls } = mk();
  const back = byName(root, "button", "Back");
  assert.ok(back); back.click(); assert.equal(calls.back, 1);
  assert.ok(byName(root, "button", t("share_series_aria")));
  assert.equal(root.querySelector(".dt-chip").textContent, "AI-generated fictional series");
  assert.equal(root.querySelector("h1").textContent, "ROOM 12");
  assert.equal(root.querySelector(".dt-meta").textContent, "Thriller · 6 episodes · Free");
  assert.equal(root.querySelector(".dt-art__img").getAttribute("src"), "media/room-12.jpg");
});

test("CTA: Play Episode 1 link to the watch route through ctx.go; Continue after progress", () => {
  const { root, calls } = mk();
  const cta = root.querySelector(".dt-cta");
  assert.equal(roleOf(cta), "link");
  assert.equal(accName(cta), "Play Episode 1");
  assert.equal(cta.getAttribute("href"), "#/watch/room-12/1");
  const ev = fire(cta, "click"); assert.equal(ev.defaultPrevented, true);
  assert.deepEqual(calls.go, [{ name: "watch", seriesId: "room-12", n: 1 }]);
  leave(); doc = installDom();
  const b = mk("room-12", (st) => { st.markEnded("room-12", 1, 60); st.recordPlayed("room-12", 2, 30, 60); });
  assert.equal(accName(b.root.querySelector(".dt-cta")), "Continue Episode 2");
  assert.equal(b.root.querySelector(".dt-cta").getAttribute("href"), "#/watch/room-12/2");
  const tiles = b.root.querySelectorAll(".kit-tile").map(accName);
  assert.deepEqual(tiles.slice(0, 3), ["Episode 1, watched", "Episode 2, in progress", "Episode 3"]);
});

test("My List: constant label, aria-pressed flips and persists via store.toggleMyList", () => {
  const { root, store } = mk();
  const b = root.querySelector(".dt-mylist");
  assert.equal(roleOf(b), "button");
  assert.equal(accName(b), "My List");
  assert.equal(b.getAttribute("aria-pressed"), "false");
  b.click();
  assert.equal(b.getAttribute("aria-pressed"), "true");
  assert.equal(accName(b), "My List", "label never changes");
  const s = store.get();
  assert.ok(JSON.stringify(s).includes("room-12"));
  b.click();
  assert.equal(b.getAttribute("aria-pressed"), "false");
});

test("tagline shown; synopsis absent while the catalog has none", () => {
  const { root } = mk();
  assert.equal(root.querySelector(".dt-tagline").textContent, "Eight years ago she made one call.");
  assert.equal(root.querySelector(".dt-synopsis"), null);
});

test("episodes: h2 + '3 of 6 out', one tile per episode with status in its name; soon tiles are buttons that toast", () => {
  const { root, calls } = mk();
  const h2 = root.querySelector("h2");
  assert.equal(h2.textContent, "Episodes");
  assert.equal(root.querySelector(".dt-eps__out").textContent, "3 of 6 out");
  const tiles = root.querySelectorAll(".kit-tile");
  assert.equal(tiles.length, 6);
  assert.deepEqual(tiles.map(accName), ["Episode 1", "Episode 2", "Episode 3", "Episode 4, coming soon", "Episode 5, coming soon", "Episode 6, coming soon"]);
  for (const b of tiles) assert.equal(roleOf(b), "button");
  tiles[3].click();
  assert.deepEqual(calls.toasts, ["This episode is coming soon."]);
  assert.equal(calls.go.length, 0);
  tiles[1].click();
  assert.deepEqual(calls.go, [{ name: "watch", seriesId: "room-12", n: 2 }]);
});

test("next-episode card: 'Episode 4 arrives' + date, Remind me toggle", () => {
  const { root, store } = mk();
  const card = root.querySelector(".dt-next");
  assert.match(card.querySelector(".dt-next__line").textContent, /^Episode 4 arrives /);
  assert.equal(card.querySelector(".dt-next__date").textContent, formatRelease("2026-12-20"));
  assert.notEqual(card.querySelector(".dt-next__date").textContent, t("new_date_tba"));
  const r = card.querySelector(".reminder-toggle");
  assert.equal(accName(r), "Remind me about episode 4");
  assert.equal(r.getAttribute("aria-pressed"), "false");
  // the .ics download needs a real browser; set the reminder through the pure action and check the live sync instead
  store.update((s) => setReminder(s, "room-12", 4, Date.UTC(2026, 11, 20), NOW));
  assert.equal(r.getAttribute("aria-pressed"), "true");
  assert.equal(accName(r), "Reminder set for episode 4");
});

test("Report a problem opens the report sheet for this series", () => {
  const { root, calls } = mk();
  const rep = byName(root, "button", "Report a problem");
  assert.ok(rep);
  rep.click();
  assert.equal(calls.sheets.length, 1);
  assert.equal(calls.sheets[0].name, "report");
  assert.equal(calls.sheets[0].params.seriesId, "room-12");
  assert.equal(calls.sheets[0].params.opener, rep);
});

test("coming soon only: placeholder art with AI chip, soon meta, no Play CTA, Remind me primary + My List in the card, all tiles soon", () => {
  const { root, calls } = mk("future");
  assert.ok(root.querySelector(".dt--soon"));
  fire(root.querySelector("img"), "error"); // key art file missing -> neutral placeholder
  assert.equal(root.querySelector("img"), null);
  assert.ok(root.querySelector(".dt-hero--noart"));
  assert.equal(root.querySelector(".dt-art__ph").querySelector(".kit-ai").textContent, "AI");
  assert.equal(root.querySelector(".dt-meta").textContent, "Romance · Coming soon");
  assert.equal(root.querySelector(".dt-cta"), null);
  assert.equal(root.querySelector(".dt-actions"), null);
  const card = root.querySelector(".dt-next--primary");
  assert.match(card.textContent, /Episode 1 arrives Date to be announced/);
  assert.ok(card.querySelector(".reminder-toggle"));
  assert.ok(card.querySelector(".dt-mylist"));
  assert.equal(root.querySelector(".dt-eps__out"), null);
  const tiles = root.querySelectorAll(".kit-tile");
  assert.deepEqual(tiles.map(accName), ["Episode 1, coming soon", "Episode 2, coming soon"]);
  tiles[0].click(); assert.deepEqual(calls.toasts, ["This episode is coming soon."]);
});

test("unknown series: renders nothing and goes home", () => {
  const { root, calls } = mk("nope");
  assert.equal(root.children.length, 0);
  assert.deepEqual(calls.go, [{ name: "home" }]);
});

test("metaText without genre or with money on joins single copy keys", () => {
  assert.equal(metaText(t, { genre: null, total: 3, free: true, comingSoon: false }), "3 episodes · Free");
  assert.equal(metaText(t, { genre: "Drama", total: 3, free: false, comingSoon: false }), "Drama · 3 episodes");
  assert.equal(metaText(t, { genre: null, total: 3, free: true, comingSoon: true }), "Coming soon");
  assert.equal(formatRelease("nope"), null);
});

test("leave() stops store syncing", () => {
  const { root, store } = mk();
  const b = root.querySelector(".dt-mylist");
  leave();
  store.toggleMyList("room-12");
  assert.equal(b.getAttribute("aria-pressed"), "false");
});
