// Home > Ranking, Home > Categories and B-genre (route.name: ranking | categories | genre | shelf) (W2-12, spec 2.6-2.8, Q4).
// Module interface (app shell): render(root, ctx, route) and optional leave(). ctx = {t, tm, store, catalog, now, go, back, toast, openSheet, layout}.
// Data only from core/home.js selectors (owner ranking, catalog genres, owner shelves); nothing computed (no scores, no counts
// beyond catalog counts). DOM through ui/kit.js; strings only via ctx.t; links are hashes (app.js routes every in-app link click).
import { h, icon, aiChip, posterCard, tagEl, uid } from "./kit.js";
import { rankingRows, categoriesView, genreList, ownerShelves, DAY_MS, NEW_WITHIN_DAYS } from "../core/home.js";
import { allSeries, releaseTime } from "../core/catalog.js";
import { isPlayable } from "../core/entitlements.js";
import { buildHash } from "../core/router.js";

const SORT_KEY = { newest: "cat_sort_newest", az: "cat_sort_az" };
const seriesHref = (seriesId) => buildHash({ name: "series", seriesId });
const genreHref = (genre) => buildHash({ name: "genre", genre: String(genre).trim().toLowerCase() });
const art = (poster) => h("span", { class: "cat-art" }, poster ? h("img", { class: "cat-art__img", src: poster, alt: "", loading: "lazy", decoding: "async" }) : null, aiChip("sm"));

// Filter/sort choices survive a re-render of the same screen (sub-tab round trip); reset by nothing else (device-local, in memory).
const ui = { genre: null, sort: "newest", genreSort: "newest" };

export function render(root, ctx, route = {}) {
  const name = route && route.name;
  root.classList.add("cat-screen");
  if (name === "ranking") return root.replaceChildren(rankingView(ctx));
  if (name === "genre") return genreScreen(root, ctx, route);
  if (name === "shelf") return shelfScreen(root, ctx, route);
  return root.replaceChildren(categoriesScreen(ctx));
}
export function leave() {}

// ---- 2.6 Ranking: owner order only; period control hidden until real data exists (Q4 DEFAULT) ----
function rankingView(ctx) {
  const { t, catalog } = ctx;
  const rows = rankingRows(catalog);
  const box = h("div", { class: "cat-ranking" }, h("h2", { class: "cat-h2" }, t("ranking_title")));
  if (!rows.length) return box;
  box.append(h("ol", { class: "cat-rank-list" }, rows.map((r) => {
    const rid = uid("rank"), tid = uid("rtitle"), did = uid("rmeta");
    const meta = [r.genre, r.tagline].filter(Boolean);
    return h("li", null, h("a", { class: "cat-rank-row", href: seriesHref(r.seriesId), "aria-labelledby": `${rid} ${tid}`, "aria-describedby": meta.length ? did : null },
      h("span", { class: "cat-rank-row__n", "aria-hidden": "true" }, String(r.rank)),
      h("span", { class: "kit-sr", id: rid }, t("ranking_rank_aria", { n: r.rank })),
      art(r.poster),
      h("span", { class: "cat-row__text" },
        h("span", { class: "cat-row__title", id: tid }, r.title),
        meta.length ? h("span", { id: did }, r.genre ? h("span", { class: "cat-row__meta" }, r.genre) : null,
          r.tagline ? h("span", { class: "cat-row__line" }, r.tagline) : null) : null)));
  })));
  // Episode chart of the top series: episode-number order (never popularity); released episodes only, each opens the Player.
  const top = allSeries(catalog).find((s) => s.id === rows[0].seriesId);
  const eps = top ? top.episodes.filter(isPlayable).slice().sort((a, b) => a.n - b.n) : [];
  if (eps.length) {
    box.append(h("h3", { class: "cat-h3" }, t("ranking_episodes_in_order", { series: top.title })),
      h("ol", { class: "cat-ep-list" }, eps.map((e) => h("li", null,
        h("a", { class: "cat-ep-row", href: buildHash({ name: "watch", seriesId: top.id, n: e.n }) },
          icon("play"), h("span", null, typeof e.title === "string" && e.title.trim() ? t("ep_label_title", { n: e.n, title: e.title }) : t("ep_label", { n: e.n })))))));
  }
  return box;
}

// ---- 2.7 Categories: chips filter the grid in place and update the count; sort Newest / A-Z ----
function pressButton(label, pressed, onClick, cls) {
  const b = h("button", { type: "button", class: `cat-chip ${cls}`, "aria-pressed": String(!!pressed) }, icon("check"), h("span", null, label));
  b.addEventListener("click", onClick);
  return b;
}
function categoriesScreen(ctx) {
  const { t, catalog } = ctx;
  let v = categoriesView(catalog, { genre: ui.genre, sort: ui.sort });
  ui.genre = v.genre; // unknown remembered genre (catalog changed) -> All
  const count = h("p", { class: "cat-count", "aria-live": "polite" });
  const grid = h("ul", { class: "cat-grid" });
  const chipFor = new Map(), sortFor = new Map();
  const paint = () => {
    v = categoriesView(catalog, { genre: ui.genre, sort: ui.sort });
    for (const [g, b] of chipFor) b.setAttribute("aria-pressed", String(g === v.genre));
    for (const [s, b] of sortFor) b.setAttribute("aria-pressed", String(s === v.sort));
    count.textContent = t("cat_count", { n: v.count });
    grid.replaceChildren(...v.items.map((it) => h("li", { class: "cat-grid__item" },
      posterCard({ ...it, href: seriesHref(it.seriesId) }),
      h("span", { class: "cat-row__meta" }, it.genre ? t("meta_eps_short", { genre: it.genre, n: it.episodeCount }) : t("meta_episodes", { n: it.episodeCount })))));
  };
  const chips = h("div", { class: "cat-chips", role: "group", "aria-label": t("cat_genre_aria") },
    [null, ...v.genres].map((g) => { const b = pressButton(g === null ? t("cat_all") : g, false, () => { ui.genre = g; paint(); }, "cat-chip--genre"); chipFor.set(g, b); return b; }));
  const sorts = h("div", { class: "cat-sort", role: "group", "aria-label": t("cat_sort") },
    h("span", { class: "cat-sort__label", "aria-hidden": "true" }, t("cat_sort")),
    Object.keys(SORT_KEY).map((s) => { const b = pressButton(t(SORT_KEY[s]), false, () => { ui.sort = s; paint(); }, "cat-chip--sort"); sortFor.set(s, b); return b; }));
  paint();
  const bh = uid("browse");
  const tiles = v.tiles.length ? h("section", { class: "cat-browse", "aria-labelledby": bh },
    h("h2", { class: "cat-h2", id: bh }, t("cat_browse_by_genre")),
    h("ul", { class: "cat-tiles" }, v.tiles.map((tl) => h("li", null,
      h("a", { class: "cat-tile", href: genreHref(tl.genre) }, h("span", { class: "cat-tile__name" }, tl.genre), h("span", { class: "cat-row__meta" }, t("cat_count", { n: tl.count }))))))) : null;
  return h("div", { class: "cat-categories" }, chips, h("div", { class: "cat-bar" }, sorts, count), grid, tiles);
}

// ---- 2.8 B-genre (and an owner shelf's "See all" list, DEFAULT) ----
function listRows(ctx, items) {
  const { t } = ctx;
  return h("ul", { class: "cat-genre-list" }, items.map((it) => {
    const tid = uid("gtitle"), gid = uid("gtag"), did = uid("gmeta");
    return h("li", null, h("a", { class: "cat-genre-row", href: seriesHref(it.seriesId), "aria-labelledby": it.newEpisode ? `${tid} ${gid}` : tid, "aria-describedby": did },
      art(it.poster),
      h("span", { class: "cat-row__text" },
        h("span", { class: "cat-row__title", id: tid }, it.title),
        h("span", { id: did }, h("span", { class: "cat-row__meta" }, t("meta_episodes", { n: it.episodeCount })),
          it.tagline ? h("span", { class: "cat-row__line" }, it.tagline) : null),
        it.newEpisode ? h("span", { class: "cat-row__tag", id: gid }, tagEl("newEpisode")) : null)));
  }));
}
function pushedPage(ctx, { backKey, title, sortBtn, items }) {
  const { t } = ctx;
  const back = h("button", { type: "button", class: "kit-iconbtn cat-back", "aria-label": t(backKey) }, icon("back"));
  back.addEventListener("click", () => ctx.back());
  return h("div", { class: "cat-genre" },
    h("div", { class: "cat-genre__head" }, back, h("h1", { class: "cat-h1" }, title), sortBtn || null),
    items,
    h("p", { class: "cat-genre__foot" }, h("a", { class: "kit-link", href: buildHash({ name: "categories" }) }, t("browse_all_categories"))));
}
function genreScreen(root, ctx, route) {
  const { t, catalog } = ctx;
  const first = genreList(catalog, route.genre, ctx.now(), { sort: ui.genreSort });
  if (first.genre === null) { root.replaceChildren(); return ctx.go({ name: "categories" }); } // genre not in the catalog
  const list = h("div");
  const sortBtn = h("button", { type: "button", class: "cat-chip cat-sortbtn" });
  const paint = () => {
    const v = genreList(catalog, route.genre, ctx.now(), { sort: ui.genreSort });
    const label = t(SORT_KEY[v.sort]);
    sortBtn.setAttribute("aria-label", t("genre_sort_aria", { sort: label }));
    sortBtn.replaceChildren(h("span", null, label));
    list.replaceChildren(listRows(ctx, v.items));
  };
  sortBtn.addEventListener("click", () => { ui.genreSort = ui.genreSort === "newest" ? "az" : "newest"; paint(); });
  paint();
  root.replaceChildren(pushedPage(ctx, { backKey: "genre_back_aria", title: first.genre, sortBtn, items: list }));
}
/** Owner shelf "See all": owner order (no sort), same rows. newEpisode uses the B-genre rule (released, dated within 30 days). */
function shelfScreen(root, ctx, route) {
  const { catalog } = ctx;
  const sh = ownerShelves(catalog).find((x) => x.id === route.id);
  if (!sh) { root.replaceChildren(); return ctx.go({ name: "home" }); }
  const now = ctx.now(), byId = new Map(allSeries(catalog).map((s) => [s.id, s]));
  const items = sh.items.map((c) => {
    const s = byId.get(c.seriesId);
    return { ...c, tagline: s.tagline || null, episodeCount: s.episodes.length, newEpisode: s.episodes.some((e) => {
      const at = releaseTime(e.releaseDate);
      return isPlayable(e) && Number.isFinite(at) && at <= now && now - at < NEW_WITHIN_DAYS * DAY_MS;
    }) };
  });
  root.replaceChildren(pushedPage(ctx, { backKey: "series_back_aria", title: sh.title, items: listRows(ctx, items) }));
}

