// Search (W2-13, spec 2.9; boards Search, B-searchrecent, B-searchnone). One component, three states:
// empty-field (recent + Browse genres), results (Episodes / Series, match bold + underline), no-results (h1 + Browse categories).
// Module interface (app shell): render(root, ctx, route) and leave(). ctx = {t, tm, store, catalog, now, go, back, toast, openSheet, layout}.
// Rules: strings via ctx.t only; recent saved on submit or when a result is opened (never per keystroke); the count is announced
// in a polite live region debounced 500 ms; no global "/" shortcut (Q15). DOM via ui/kit.js (no innerHTML, no style= attributes).
import { h, icon, aiChip, tagEl, posterCard, uid } from "./kit.js";
import { searchAll, normQuery, SEARCH_MAX } from "../core/search.js";
import { categories } from "../core/home.js";
import { buildHash } from "../core/router.js";
import { addRecentSearch, removeRecentSearch, clearRecentSearches } from "../core/deviceActions.js";

export const ANNOUNCE_MS = 500;
const MARK = "\u0000";

let lastQ = "";        // kept while the viewer opens a result and comes back; dropped by Cancel
let cancelled = false; // Cancel -> leave() puts focus back on the Home search field
let timer = 0;

const nowOf = (ctx) => (typeof ctx.now === "function" ? ctx.now() : ctx.now);
const has = (t, k) => t(k) !== k;

/** "Episode 3 · The <strong>Key</strong>": the copy template around the title, the match wrapped in <strong>. */
function episodeLabel(t, item) {
  const [pre, post = ""] = t("ep_label_title", { n: item.n, title: MARK }).split(MARK);
  const [a, b] = item.match;
  return h("span", { class: "srch-ep__title" }, pre, item.title.slice(0, a),
    h("strong", { class: "srch-hit" }, item.title.slice(a, b)), item.title.slice(b), post);
}

export function render(root, ctx, route) {
  const { t, store } = ctx;
  cancelled = false;
  clearTimeout(timer);
  const fieldId = uid("srch-q");
  const input = h("input", {
    id: fieldId, class: "srch-field__input", type: "search", name: "q", autocomplete: "off", enterkeyhint: "search",
    maxlength: String(SEARCH_MAX), "aria-label": t("search_label"), placeholder: t("search_placeholder"),
  });
  input.value = lastQ;
  const clearBtn = h("button", { type: "button", class: "srch-field__clear", "aria-label": t("search_clear_aria") }, icon("close"));
  const form = h("form", { class: "srch-field", role: "search", action: "#" }, icon("search"), input, clearBtn);
  const cancel = h("button", { type: "button", class: "srch-cancel" }, t("search_cancel"));
  const live = h("p", { class: "kit-sr srch-live", role: "status", "aria-live": "polite" });
  const body = h("div", { class: "srch-body" });
  root.replaceChildren(h("div", { class: "srch" }, h("div", { class: "srch-bar" }, form, cancel), live, body));

  const q = () => String(input.value || "");
  const save = (text = q()) => { if (normQuery(text)) store.update((s) => addRecentSearch(s, text.trim())); };
  const announce = (msg) => {
    clearTimeout(timer);
    timer = setTimeout(() => { live.textContent = msg; }, ANNOUNCE_MS);
  };

  function paint() {
    lastQ = q();
    clearBtn.hidden = q() === "";
    const res = searchAll(ctx.catalog, q(), nowOf(ctx));
    if (!res.q) { announce(""); body.replaceChildren(...emptyState()); return; }
    const shown = q().trim();
    if (!res.total) {
      const msg = t("search_none", { q: shown });
      announce(msg);
      body.replaceChildren(h("div", { class: "srch-none" },
        h("h1", { class: "srch-none__title" }, msg),
        h("a", { class: "srch-none__link", href: buildHash({ name: "categories" }) }, t("browse_categories"))));
      return;
    }
    const msg = res.total === 1 ? t("search_count_one", { q: shown }) : t("search_count_many", { n: res.total, q: shown });
    announce(msg);
    body.replaceChildren(...[h("p", { class: "srch-count" }, msg), episodeSection(res.episodes), seriesSection(res.series)].filter(Boolean));
  }

  function section(key, list) {
    const hid = uid("srch-sec");
    return h("section", { class: "srch-sec", "aria-labelledby": hid }, h("h2", { class: "srch-label", id: hid }, t(key)), list);
  }
  function episodeSection(items) {
    if (!items.length) return null;
    return section("search_episodes", h("ul", { class: "srch-eps" }, items.map((it) => {
      const meta = has(t, "search_ep_meta") ? t("search_ep_meta", { series: it.seriesTitle, genre: it.genre || "" }) : it.seriesTitle;
      const a = h("a", { class: "srch-ep", href: buildHash({ name: "watch", seriesId: it.seriesId, n: it.n }) },
        h("span", { class: "srch-ep__art" },
          it.poster ? h("img", { class: "srch-ep__img", src: it.poster, alt: "", loading: "lazy", decoding: "async" }) : null,
          aiChip("sm")),
        h("span", { class: "srch-ep__text" }, episodeLabel(t, it), h("span", { class: "srch-ep__meta" }, meta), it.isNew ? tagEl("new") : null),
        icon("chevron"));
      a.addEventListener("click", () => save());
      return h("li", null, a);
    })));
  }
  function seriesSection(cards) {
    if (!cards.length) return null;
    return section("search_series", h("ul", { class: "srch-grid" }, cards.map((c) => {
      const a = posterCard({ title: c.title, poster: c.poster, href: buildHash({ name: "series", seriesId: c.seriesId }) });
      a.addEventListener("click", () => save());
      return h("li", null, a);
    })));
  }

  function emptyState() {
    const recent = (store.get().recentSearches || []).filter((x) => typeof x === "string" && x.trim());
    const out = [];
    if (recent.length) {
      const hid = uid("srch-sec");
      const clear = h("button", { type: "button", class: "srch-textbtn" }, t("search_recent_clear"));
      clear.addEventListener("click", () => { store.update(clearRecentSearches); paint(); input.focus(); });
      const rows = recent.map((r, i) => {
        const go = h("button", { type: "button", class: "srch-recent__q" }, icon("search"), h("span", null, r));
        go.addEventListener("click", () => openRecent(r));
        const rm = h("button", { type: "button", class: "srch-recent__rm", "aria-label": t("search_recent_remove_aria", { q: r }) }, icon("close"));
        rm.addEventListener("click", () => {
          store.update((s) => removeRecentSearch(s, r));
          paint();
          const left = body.querySelectorAll(".srch-recent__rm");
          (left[Math.min(i, left.length - 1)] || input).focus();
        });
        return h("li", { class: "srch-recent" }, go, rm);
      });
      out.push(h("section", { class: "srch-sec", "aria-labelledby": hid },
        h("div", { class: "srch-head" }, h("h2", { class: "srch-label", id: hid }, t("search_recent")), clear),
        h("ul", { class: "srch-recents" }, rows)));
    }
    const genres = categories(ctx.catalog).map((c) => c.genre);
    if (genres.length) {
      out.push(section("search_browse_genres", h("ul", { class: "srch-chips" }, genres.map((g) =>
        h("li", null, h("a", { class: "srch-chip", href: buildHash({ name: "genre", genre: g.toLowerCase() }) }, g))))));
    }
    return out;
  }

  /** A recent query that is exactly a genre opens that genre (spec 1.3); any other runs the search again. */
  function openRecent(r) {
    const g = categories(ctx.catalog).find((c) => normQuery(c.genre) === normQuery(r));
    save(r);
    if (g) { ctx.go({ name: "genre", genre: g.genre.toLowerCase() }); return; }
    input.value = r;
    paint();
    input.focus();
  }

  input.addEventListener("input", paint);
  form.addEventListener("submit", (ev) => { ev.preventDefault(); save(); paint(); });
  clearBtn.addEventListener("click", () => { input.value = ""; paint(); input.focus(); });
  cancel.addEventListener("click", () => { lastQ = ""; cancelled = true; clearTimeout(timer); ctx.back(); });

  paint();
  input.focus();
}

/** Leaving: stop a pending announcement; after Cancel, focus returns to the Home search field (header link). */
export function leave() {
  clearTimeout(timer);
  if (!cancelled) return;
  cancelled = false;
  const doc = globalThis.document;
  const field = doc && doc.querySelector(".sh-search");
  if (field && !field.closest("[hidden]")) field.focus();
}
