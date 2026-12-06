// For You (W2-14; spec 2.10, Q7, boards ForYou and G-tabplayer). render(root, ctx, route) + leave().
// Items from core/detail.js feedItems. ONE <video> element for the whole screen (memory): it moves between items, and
// leaving pauses it and releases it (src removed + load()). Muted autoplay (browser policy); the viewer taps Unmute.
// Next/previous without a swipe: ArrowUp/Down, PageUp/Down, and the "Next video" / "Previous video" buttons (WCAG 2.5.7).
// Progress: store.recordPlayed on the player's 5 s cadence (core/progress shouldSave), forced on pause/hide/leave; markEnded at the end.
// Strings only via ctx.t (copy keys); DOM via ui/kit.js (no innerHTML, no style= attributes).
import { h, icon, aiChip, toggleButton } from "./kit.js";
import { reminderToggle } from "./reminders.js";
import { formatRelease } from "./detail.js";
import { feedItems, seriesDetail, endCard } from "../core/detail.js";
import { allSeries } from "../core/catalog.js";
import { seriesView } from "../core/device.js";
import { resumeTime, shouldSave } from "../core/progress.js";
import { buildHash } from "../core/router.js";

const SEP = " · "; // visual separator only (same dot the copy strings use)
const SWIPE_PX = 48;
const WHEEL_LOCK_MS = 600;
const CTA_KEYS = { watch: "foryou_watch_from", continue: "cta_continue_ep", again: "cta_again" };
const NAV_KEYS = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 };

let S = null;           // live screen state (null when not shown)
let keep = null;        // {kind, seriesId, n} of the item last shown: re-render / tab return resumes there

const nowOf = (ctx) => (typeof ctx.now === "function" ? ctx.now() : Date.now());
const reduceMotion = () => {
  try { return !!(globalThis.matchMedia && globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch { return false; }
};
const seriesOf = (catalog, id) => allSeries(catalog).find((s) => s.id === id) || null;
const episodeOf = (s, n) => (s && Array.isArray(s.episodes) ? s.episodes.find((e) => e.n === n) : null) || null;
const sameItem = (a, b) => !!a && !!b && a.kind === b.kind && a.seriesId === b.seriesId && a.n === b.n;

// Sound icons are local (the kit has no speaker icon); decorative, the button carries the name.
const SVG = "http://www.w3.org/2000/svg";
function soundIcon(muted) {
  const svg = document.createElementNS(SVG, "svg");
  for (const [k, v] of Object.entries({ class: "kit-icon", viewBox: "0 0 24 24", width: 24, height: 24, fill: "none", stroke: "currentColor",
    "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" })) svg.setAttribute(k, String(v));
  const paths = ["M4 9h4l5-4v14l-5-4H4z", muted ? "M17 9l5 6M22 9l-5 6" : "M17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12"];
  for (const d of paths) { const p = document.createElementNS(SVG, "path"); p.setAttribute("d", d); svg.append(p); }
  return svg;
}

function isTypingTarget(el) {
  if (!el || typeof el.closest !== "function") return false;
  return !!el.closest('input, textarea, select, [contenteditable], [role="slider"], [role="dialog"], [role="tablist"]');
}

/** Share: the system share sheet first; no Web Share (or it failed, not cancelled) -> the W2-19 share sheet. */
function share(ctx, it, title, opener) {
  const nav = globalThis.navigator;
  const url = globalThis.location && typeof location.href === "string" ? location.href.split("#")[0] + buildHash({ name: "watch", seriesId: it.seriesId, n: it.n }) : undefined;
  const fallback = () => ctx.openSheet("share", { seriesId: it.seriesId, n: it.n, opener });
  if (nav && typeof nav.share === "function") {
    Promise.resolve().then(() => nav.share({ title, url })).catch((e) => { if (!e || e.name !== "AbortError") fallback(); });
  } else fallback();
}

export function render(root, ctx, route) {
  teardown();
  const t = ctx.t;
  const items = feedItems(ctx.catalog, ctx.store.get(), nowOf(ctx));
  const v = h("video", { class: "fy-video", playsinline: true, "webkit-playsinline": true, muted: true, preload: "metadata", "aria-hidden": "true", tabindex: "-1" });
  v.muted = true; v.playsInline = true;
  const st = S = {
    ctx, root, items, v, i: Math.max(0, items.findIndex((x) => sameItem(x, keep))),
    muted: keep && keep.muted === false ? false : true,
    lastSaved: 0, loaded: false, cur: null, epoch: 0, unsub: null, offs: [], wheelAt: 0, down: null, refresh: [],
  };

  const h1 = h("h1", { class: "fy-h1" }, t("foryou_title"));
  if (!items.length) { root.replaceChildren(h("div", { class: "fy fy--empty" }, h("div", { class: "fy-top" }, h1))); S = null; return; }

  const stage = h("div", { class: "fy-stage", "aria-live": "off" });
  const muteBtn = h("button", { type: "button", class: "kit-iconbtn fy-round fy-mute" });
  const paintMute = () => {
    v.muted = st.muted;
    muteBtn.setAttribute("aria-label", t(st.muted ? "player_unmute" : "player_mute"));
    muteBtn.replaceChildren(soundIcon(st.muted));
  };
  muteBtn.addEventListener("click", () => {
    st.muted = !st.muted; paintMute();
    if (!st.muted && st.cur && st.cur.kind === "episode" && v.paused) v.play().catch(() => {});
  });
  paintMute();
  const prevBtn = h("button", { type: "button", class: "kit-iconbtn fy-round fy-step fy-step--prev", "aria-label": t("foryou_prev_aria"), onclick: () => step(-1) }, icon("chevron"));
  const nextBtn = h("button", { type: "button", class: "kit-iconbtn fy-round fy-step fy-step--next", "aria-label": t("foryou_next_aria"), onclick: () => step(1) }, icon("chevron"));
  const top = h("div", { class: "fy-top" }, h1, muteBtn);
  const steps = h("div", { class: "fy-steps" }, prevBtn, nextBtn);
  const feed = h("div", { class: "fy" }, stage, top, steps);
  root.replaceChildren(feed);

  // ---- one item ----
  function episodePanel(it) {
    const s = seriesOf(ctx.catalog, it.seriesId), ep = episodeOf(s, it.n);
    const state = ctx.store.get(), sv = seriesView(state, it.seriesId);
    const d = seriesDetail(ctx.catalog, state, nowOf(ctx), it.seriesId);
    const title = s ? s.title : "";
    const genre = s && Array.isArray(s.genres) && typeof s.genres[0] === "string" && s.genres[0].trim() ? s.genres[0].trim() : null;
    const epLine = ep && ep.title ? t("ep_label_title", { n: it.n, title: ep.title }) : t("ep_label", { n: it.n });

    const playBtn = h("button", { type: "button", class: "kit-iconbtn fy-round fy-play" });
    playBtn.addEventListener("click", () => { if (v.paused || v.ended) v.play().catch(() => {}); else v.pause(); });
    const tap = h("div", { class: "fy-tap", "aria-hidden": "true" });
    tap.addEventListener("click", () => { if (st.muted) { st.muted = false; paintMute(); } if (v.paused || v.ended) v.play().catch(() => {}); });

    const like = toggleButton({ label: t("rail_like"), icon: "heart", pressed: sv.likes.includes(it.n), onToggle: () => {
      ctx.store.toggleLike(it.seriesId, it.n);
      const on = seriesView(ctx.store.get(), it.seriesId).likes.includes(it.n);
      like.setPressed(on);
      ctx.toast(t(on ? "player_rail_liked" : "player_rail_unliked", { n: it.n }), { replace: true });
    } });
    const list = toggleButton({ label: t("rail_mylist"), icon: "mylist", pressed: sv.myList, onToggle: () => {
      ctx.store.toggleMyList(it.seriesId);
      const on = seriesView(ctx.store.get(), it.seriesId).myList;
      list.setPressed(on);
      ctx.toast(t(on ? "player_rail_added" : "player_rail_removed"), { replace: true });
    } });
    for (const b of [like, list]) b.classList.add("fy-rail__btn");
    const episodes = h("button", { type: "button", class: "fy-rail__btn", onclick: (ev) => ctx.openSheet("episodes", { seriesId: it.seriesId, n: it.n, opener: ev.currentTarget }) },
      icon("episodes"), h("span", { class: "kit-toggle__label" }, t("rail_episodes")));
    const shareBtn = h("button", { type: "button", class: "fy-rail__btn", onclick: (ev) => share(ctx, it, title, ev.currentTarget) },
      icon("share"), h("span", { class: "kit-toggle__label" }, t("rail_share")));
    const rail = h("div", { class: "fy-rail", role: "group", "aria-label": t("rail_actions_aria") }, like, list, episodes, shareBtn);
    st.refresh.push(() => {
      const x = seriesView(ctx.store.get(), it.seriesId);
      like.setPressed(x.likes.includes(it.n)); list.setPressed(x.myList);
    });

    const seriesHref = buildHash({ name: "series", seriesId: it.seriesId });
    const card = h("a", { class: "fy-card", href: seriesHref, onclick: (ev) => { ev.preventDefault(); ctx.go({ name: "series", seriesId: it.seriesId }); } },
      s && s.poster ? h("img", { class: "fy-card__img", src: s.poster, alt: "", decoding: "async", onerror: (ev) => ev.currentTarget.remove() }) : null,
      h("span", { class: "fy-card__text" },
        h("span", { class: "fy-card__title" }, title),
        h("span", { class: "fy-card__meta" }, genre ? genre + SEP + epLine : epLine)));
    const cta = d && d.cta ? d.cta : { n: 1, kind: "watch" };
    const watchRoute = { name: "watch", seriesId: it.seriesId, n: cta.n };
    const pill = h("a", { class: "kit-btn kit-btn--primary fy-pill", href: buildHash(watchRoute), onclick: (ev) => { ev.preventDefault(); ctx.go(watchRoute); } },
      icon("play"), h("span", null, t(CTA_KEYS[cta.kind] || "foryou_watch_from", { n: cta.n })));
    const info = h("div", { class: "fy-info" }, card, s && s.tagline ? h("p", { class: "fy-tagline" }, s.tagline) : null, pill);

    const panel = h("article", { class: "fy-item", "aria-label": title ? title + SEP + epLine : epLine },
      h("div", { class: "fy-media" }, v, tap),
      h("div", { class: "fy-chip" }, aiChip("lg")),
      playBtn, rail, info);
    st.playBtn = playBtn;
    return { panel, ep, s };
  }

  function endPanel(it) {
    const s = seriesOf(ctx.catalog, it.seriesId);
    const e = endCard(ctx.catalog, ctx.store.get(), nowOf(ctx), it.seriesId, it.n);
    const total = e ? e.total : (s && s.episodes ? s.episodes.length : it.n);
    const nextLine = e && e.next ? h("p", { class: "fy-end__line" }, t("end_next_line", { n: e.next.n, date: formatRelease(e.next.releaseDate) || t("new_date_tba") })) : null;
    const remind = e && e.next ? reminderToggle({ seriesId: it.seriesId, n: e.next.n, at: e.next.releaseDate, ctx }) : null;
    if (remind) { remind.classList.add("fy-end__remind"); st.refresh.push(() => remind.refresh()); }
    const againN = e && e.againN ? e.againN : 1;
    const again = { name: "watch", seriesId: it.seriesId, n: againN };
    const panel = h("article", { class: "fy-item fy-end", "aria-labelledby": "fy-end-h" },
      h("div", { class: "fy-chip" }, aiChip("lg")),
      h("div", { class: "fy-end__body" },
        h("p", { class: "fy-end__eyebrow" }, t("end_eyebrow", { series: s ? s.title : "", n: it.n, total })),
        h("h2", { class: "fy-end__title", id: "fy-end-h" }, t("end_caught_up")),
        nextLine, remind,
        h("a", { class: "kit-btn kit-btn--secondary fy-end__again", href: buildHash(again), onclick: (ev) => { ev.preventDefault(); ctx.go(again); } },
          t("cta_again", { n: againN }))));
    return { panel };
  }

  // ---- video ----
  const paintPlay = () => {
    if (!st.playBtn) return;
    const playing = !v.paused && !v.ended;
    st.playBtn.setAttribute("aria-label", t(playing ? "player_pause" : "player_play"));
    st.playBtn.replaceChildren(icon(playing ? "pause" : "play"));
    feed.classList.toggle("fy--playing", playing);
  };
  st.paintPlay = paintPlay;
  function load(it, ep, s) {
    const my = ++st.epoch;
    st.loaded = false; st.lastSaved = 0;
    const src = ep && typeof ep.video === "string" ? ep.video : "";
    const poster = (ep && ep.poster) || (s && s.poster) || "";
    if (poster) v.setAttribute("poster", poster); else v.removeAttribute("poster");
    if (!src) { release(); paintPlay(); return; }
    v.setAttribute("src", src);
    v.muted = st.muted;
    const saved = seriesView(ctx.store.get(), it.seriesId).progress[it.n];
    v.addEventListener("loadedmetadata", () => {
      if (my !== st.epoch) return;
      const r = resumeTime(saved, v.duration);
      if (r > 0) v.currentTime = r;
      st.loaded = true;
    }, { once: true });
    Promise.resolve().then(() => v.play()).then(() => {}, () => { if (my === st.epoch) paintPlay(); });
    paintPlay();
  }
  function release() {
    try { v.pause(); } catch { /* ignore */ }
    v.removeAttribute("src"); v.removeAttribute("poster");
    try { v.load(); } catch { /* ignore */ }
    st.loaded = false;
  }

  // ---- show item i ----
  function show(i, dir = 0) {
    save(st, true);
    st.epoch++;
    st.refresh = []; st.playBtn = null;
    st.i = ((i % items.length) + items.length) % items.length;
    const it = st.cur = items[st.i];
    keep = { kind: it.kind, seriesId: it.seriesId, n: it.n, muted: st.muted };
    const built = it.kind === "end" ? endPanel(it) : episodePanel(it);
    if (dir && !reduceMotion()) built.panel.classList.add(dir > 0 ? "fy-item--from-below" : "fy-item--from-above");
    stage.replaceChildren(built.panel);
    prevBtn.disabled = st.i === 0;
    if (it.kind === "end") { release(); feed.classList.remove("fy--playing"); }
    else load(it, built.ep, built.s);
  }
  function step(d) {
    if (d < 0 && st.i === 0) return;
    show(st.i + d, d); // past the last item (the end card with one series) loops to the first
  }
  st.step = step;

  // ---- events ----
  const on = (target, type, f, opts) => { if (!target || typeof target.addEventListener !== "function") return; target.addEventListener(type, f, opts); st.offs.push(() => target.removeEventListener(type, f, opts)); };
  on(v, "play", paintPlay);
  on(v, "playing", paintPlay);
  on(v, "pause", () => { save(st, true); paintPlay(); });
  on(v, "timeupdate", () => save(st, false));
  on(v, "ended", () => {
    const it = st.cur; if (!it || it.kind !== "episode") return;
    const d = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
    ctx.store.markEnded(it.seriesId, it.n, d);
    paintPlay();
    if (!reduceMotion()) step(1); // no auto-advance with Reduce Motion
  });
  on(globalThis.document, "keydown", (ev) => {
    const d = NAV_KEYS[ev.key];
    if (!d || ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    if (!feed.isConnected || root.hidden || isTypingTarget(ev.target)) return;
    ev.preventDefault();
    step(d);
  });
  on(feed, "wheel", (ev) => {
    if (Math.abs(ev.deltaY) < 30) return;
    if (ev.preventDefault) ev.preventDefault();
    const tnow = Date.now();
    if (tnow - st.wheelAt < WHEEL_LOCK_MS) return;
    st.wheelAt = tnow; step(ev.deltaY > 0 ? 1 : -1);
  }, { passive: false });
  on(stage, "pointerdown", (ev) => { st.down = { y: ev.clientY, x: ev.clientX }; });
  on(stage, "pointerup", (ev) => {
    const s0 = st.down; st.down = null;
    if (!s0) return;
    const dy = ev.clientY - s0.y, dx = ev.clientX - s0.x;
    if (Math.abs(dy) >= SWIPE_PX && Math.abs(dy) > Math.abs(dx)) step(dy < 0 ? 1 : -1); // swipe up = next
  });
  on(stage, "pointercancel", () => { st.down = null; });
  on(globalThis.document, "visibilitychange", () => { if (globalThis.document.visibilityState === "hidden") pauseAndSave(st); });
  on(globalThis.window, "pagehide", () => pauseAndSave(st));
  if (typeof ctx.store.subscribe === "function") st.unsub = ctx.store.subscribe(() => { for (const f of st.refresh) f(); });
  st.release = release;

  show(st.i);
}

function save(st, force) {
  const it = st && st.cur, v = st && st.v;
  if (!it || it.kind !== "episode" || !st.loaded || v.ended || !(v.currentTime > 0)) return;
  const ts = nowOf(st.ctx);
  if (!shouldSave({ lastSavedAt: st.lastSaved, now: ts, force })) return;
  st.lastSaved = ts;
  st.ctx.store.recordPlayed(it.seriesId, it.n, v.currentTime, Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0);
}
function pauseAndSave(st) {
  if (st.cur && st.cur.kind === "episode" && !st.v.paused) { try { st.v.pause(); } catch { /* ignore */ } }
  save(st, true);
}

/** Internal: stop the video and drop listeners, keep the feed position (re-render on layout change). */
function teardown() {
  const st = S; S = null;
  if (!st) return;
  if (keep) keep.muted = st.muted;
  pauseAndSave(st);
  st.epoch++;
  if (st.release) st.release();
  for (const off of st.offs) { try { off(); } catch { /* ignore */ } }
  if (st.unsub) { try { st.unsub(); } catch { /* ignore */ } }
  st.cur = null; st.refresh = [];
}

/** Leaving the tab: pause and release the video (src removed); sound goes back to muted for the next visit. */
export function leave() {
  teardown();
  if (keep) keep.muted = true;
}

/** Test hook: the live state (current item, index, video element). */
export const _state = () => (S ? { i: S.i, item: S.cur, video: S.v, items: S.items, muted: S.muted } : null);
/** Test hook: forget the remembered feed position (a fresh app start). */
export function _forget() { keep = null; }
