// ROOM 12 - app wiring. Logic lives in core/*, this file only connects it to the DOM.
import { parseHash, buildHash, resolveRoute, backPlan } from "./core/router.js";
import { createStore } from "./core/store.js";
import { seriesView, LEGACY_SERIES_ID } from "./core/device.js";
import { validateCatalog, seriesCatalog } from "./core/catalog.js";
import { accessFor } from "./core/entitlements.js";
import { homeTargetFor, nextActionFor, isLastPlayable, showMoney } from "./core/flow.js";
import { createDialog } from "./dialog.js";
import { createPlayer } from "./player.js";
import { REPORT_EMAIL, REPORT_REASONS, buildReportMailto } from "./core/report.js";

const $ = (id) => document.getElementById(id);
let copy = {}, catalog = null, fullCatalog = null, screen = "none", pwN = null, pwOpener = null, endPending = null, restoreN = null, clockOffset = 0, money = true;
// ---- copy (pure) ----
// RT-15: copy.json is untrusted. Only an object with string values is used; t() always returns a string and never throws.
// Built-in strings cover the screen shown when copy.json itself cannot be loaded (keep equal to copy.json where the key exists).
const FALLBACK_COPY = Object.freeze({
  app_name: "ROOM 12", ai_badge_series: "AI-generated fictional series", error_retry: "Try again",
  error_copy_title: "We couldn't load the app.", error_copy_body: "Check your connection and try again.",
});
const ownStr = (o, k) => o !== null && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k) && typeof o[k] === "string";
/** Any JSON value -> a null-prototype map of its own string values, or null when nothing usable is there. */
function validCopy(json) {
  if (json === null || typeof json !== "object" || Array.isArray(json)) return null;
  const out = Object.create(null);
  let n = 0;
  for (const k of Object.keys(json)) if (k !== "__proto__" && typeof json[k] === "string") { out[k] = json[k]; n++; }
  return n ? out : null;
}
const makeT = (getCopy) => (k, vars) => {
  const c = getCopy();
  let s = ownStr(c, k) ? c[k] : Object.prototype.hasOwnProperty.call(FALLBACK_COPY, k) ? FALLBACK_COPY[k] : String(k);
  if (vars && typeof vars === "object") for (const [a, b] of Object.entries(vars)) s = s.split(`{${a}}`).join(String(b));
  return s;
};
// ---- end copy ----
const t = makeT(() => copy);
// free-launch variants: key + "_free" wins when monetization is off and the string exists
const tm = (k, vars) => t(!money && ownStr(copy, k + "_free") ? k + "_free" : k, vars);
const now = () => Date.now() + clockOffset;
const store = createStore({ getStorage: () => window.localStorage, now });
// Today's screens show one series; they read its one-series view and write through store actions (device state v2).
const SID = LEGACY_SERIES_ID;
const view = () => seriesView(store.get(), SID);

// ---- announcements (persistent live region, text swapped, never display-toggled) ----
let toastTimer = 0, toastTimer2 = 0;
function announce(msg) {
  const s = $("status");
  clearTimeout(toastTimer); clearTimeout(toastTimer2); s.classList.remove("show"); s.textContent = "";
  toastTimer2 = setTimeout(() => { s.textContent = msg; s.classList.add("show"); toastTimer = setTimeout(() => s.classList.remove("show"), 6000); }, 30);
}
store.subscribe(() => { if (store.takeStorageNotice()) announce(t("toast_storage_blocked")); });

// ---- navigation: pushState for home->watch / ->unlock / legal, replaceState for episode-to-episode ----
const depth = () => (history.state && Number.isInteger(history.state.d) ? history.state.d : 0);
function go(route, { replace = false } = {}) {
  const url = buildHash(route);
  if (replace) history.replaceState({ d: depth() }, "", url); else history.pushState({ d: depth() + 1 }, "", url);
  render();
}
function goBack() { if (backPlan(depth()) === "back") history.back(); else go({ name: "home" }, { replace: true }); }
function goHome() { if (depth() > 0) history.go(-depth()); else go({ name: "home" }, { replace: true }); }

// Reset demo also drops this app's service-worker caches (named r12-shell-*), nothing else (Q-C-3).
function clearShellCaches() {
  if (!("caches" in window)) return;
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("r12-shell-")).map((k) => caches.delete(k)))).catch(() => {});
}

// ---- dialogs ----
const paywall = createDialog({ wrap: $("paywall"), inertEls: [$("app")], onRequestClose: () => goBack() });
const confirmDlg = createDialog({ wrap: $("confirm"), inertEls: [$("app")], onRequestClose: () => confirmDlg.close() });

const libDlg = createDialog({ wrap: $("library"), inertEls: [$("app")], onRequestClose: () => libDlg.close() });
const reportDlg = createDialog({ wrap: $("report"), inertEls: [$("app")], onRequestClose: () => reportDlg.close() });

const player = createPlayer({
  els: { root: $("player"), video: $("video"), bar: $("bar"), timeText: $("timeText"), captions: $("captions"), playBtn: $("playBtn"), ccBtn: $("ccBtn"),
    muteBtn: $("muteBtn"), nextBtn: $("nextBtn"), spinner: $("spinner"), vErr: $("vErr"), vErrTitle: $("vErrTitle"), vErrBody: $("vErrBody"), vRetry: $("vRetry"),
    h1: $("playerH1"), label: $("epLabel"), back: $("backBtn"), backList: $("vBackList"), tap: $("tapArea") },
  t, store, now, announce, seriesId: SID,
  onBack: () => goBack(),
  onRetryBack: () => goBack(),
  onEnded: (n, manual) => advance(n),
});

// Report this episode: each reason is a plain link (href set with DOM APIs, no markup strings). Tapping it hands off to the user's mail app; the app sends nothing.
function openReport(opener) {
  const n = player.current();
  if (n === null) return;
  player.pause();
  const box = $("rpReasons"); box.textContent = "";
  for (const r of REPORT_REASONS) {
    const url = buildReportMailto({ email: REPORT_EMAIL, series: catalog.series.id, episode: n, reason: r });
    const a = el("a", "plan alt", t("report_reason_" + r));
    if (url) a.setAttribute("href", url);
    else a.setAttribute("aria-disabled", "true");
    a.addEventListener("click", () => setTimeout(() => reportDlg.close(), 0));
    box.appendChild(a);
  }
  $("rpFallback").textContent = t("report_fallback", { address: REPORT_EMAIL });
  reportDlg.open(opener);
}

// Like / My List: device state shared with native (likes, myList), read through the series view. Buttons are real toggles (aria-pressed).
function paintRail() {
  const n = player.current(), st = view();
  $("likeBtn").setAttribute("aria-pressed", String(n !== null && st.likes.includes(n)));
  $("listBtn").setAttribute("aria-pressed", String(st.myList));
}
function onLike() {
  const n = player.current(); if (n === null) return;
  store.toggleLike(SID, n); paintRail();
  announce(t(view().likes.includes(n) ? "player_rail_liked" : "player_rail_unliked", { n }));
}
function onList() {
  store.toggleMyList(SID); paintRail();
  announce(t(view().myList ? "player_rail_added" : "player_rail_removed"));
}
function openLibrary(opener) {
  const st = view();
  const fill = (id, rows, emptyKey) => {
    const box = $(id); box.textContent = "";
    if (!rows.length) { box.appendChild(el("p", "libempty", t(emptyKey))); return; }
    for (const r of rows) { const b = el("button", "plan alt", r.label); b.type = "button"; b.addEventListener("click", r.act); box.appendChild(b); }
  };
  fill("libList", st.myList ? [{ label: catalog.series.title + " - " + t("library_mylist_series"), act: () => { libDlg.close(false); const tgt = homeTargetFor({ catalog, state: view(), now: now() }); if (tgt) openEpisode(tgt.n, $("libBtn")); else $("libBtn").focus(); } }] : [], "library_mylist_empty");
  fill("libLiked", st.likes.filter((n) => catalog.episodes.some((e) => e.n === n)).map((n) => ({ label: t("ep_label", { n }), act: () => { libDlg.close(false); openEpisode(n, $("libBtn")); } })), "library_liked_empty");
  libDlg.open(opener);
}

function advance(n) {
  const a = nextActionFor({ catalog, currentN: n, entitlements: view().entitlements, now: now() });
  if (a.type === "play") { go({ name: "watch", n: a.n }, { replace: true }); announce(t("toast_episode_changed", { n: a.n })); }
  else if (a.type === "paywall") { player.pause(); pwOpener = $("nextBtn"); go({ name: "unlock", n: a.n }, { replace: true }); }
  else { endPending = a.type; announce(t(a.type === "soon" ? "toast_more_soon" : "toast_end_of_series")); goHome(); }
}

// ---- rendering ----
const SECTIONS = ["home", "player", "endscreen", "catErr", "legal"];
function show(name) {
  SECTIONS.forEach((s) => { $(s).hidden = s !== name; });
  $("foot").hidden = name === "player";
  screen = name;
}
function setTitle(s) { document.title = s; }

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

function renderHome() {
  const s = catalog.series, eps = catalog.episodes;
  const fl = tm("home_free_line"); $("freeLine").textContent = fl; $("freeLine").hidden = !fl; // free mode only: base copy is empty
  $("title").textContent = s.title; $("tagline").textContent = s.tagline || ""; $("aiBadge").textContent = s.aiLabel;
  const first = eps.find((e) => e.poster); const poster = s.poster || (first && first.poster) || "";
  if (poster) $("heroImg").src = poster; else $("heroImg").removeAttribute("src");
  const tgt = homeTargetFor({ catalog, state: view(), now: now() });
  const cta = $("watchBtn");
  cta.hidden = !tgt;
  if (tgt) {
    cta.textContent = tgt.kind === "continue" ? t("home_cta_continue", { n: tgt.n }) : tgt.kind === "again" ? t("home_cta_again_n", { n: tgt.n }) : t("home_cta_watch_n", { n: tgt.n });
    cta.onclick = () => openEpisode(tgt.n, cta);
  }
  $("emptyMsg").hidden = eps.length > 0; $("emptyMsg").textContent = t("home_empty");
  $("epsHeading").hidden = eps.length === 0;
  const list = $("episodes"); list.textContent = "";
  for (const e of eps) {
    const acc = accessFor(catalog, e, view().entitlements, now());
    const li = el("li"), b = el("button", "ep"); b.type = "button"; b.dataset.n = e.n;
    if (acc === "soon") b.setAttribute("aria-disabled", "true");
    const th = el("div", "th");
    if (e.poster) { const im = el("img"); im.src = e.poster; im.alt = ""; im.loading = "lazy"; im.width = 64; im.height = 96; im.addEventListener("error", () => im.remove()); th.appendChild(im); }
    const meta = el("div", "meta");
    meta.appendChild(el("b", "", t("ep_label", { n: e.n })));
    meta.appendChild(el("span", "", acc === "soon" ? t("ep_title_soon") : e.title + (e.placeholder ? " " + t("ep_sample_video") : "")));
    b.append(th, meta);
    if (acc !== "open") b.appendChild(el("span", "tag " + acc, t("ep_tag_" + acc))); // free mode: no tag except "Soon"
    b.addEventListener("click", () => openEpisode(e.n, b));
    li.appendChild(b); list.appendChild(li);
  }
}

function openEpisode(n, opener) {
  const e = catalog.episodes.find((x) => x.n === n);
  if (!e) return;
  const acc = accessFor(catalog, e, view().entitlements, now());
  if (acc === "soon") { announce(t("toast_soon")); return; }
  if (acc === "locked") { pwOpener = opener; restoreN = n; go({ name: "unlock", n }); return; }
  restoreN = n; go({ name: "watch", n });
}

function fillPaywall(n) {
  $("pwBody").textContent = t("paywall_unlock_line", { n }) + " " + t("paywall_body");
  $("coinsDesc").textContent = t("paywall_coins_desc", { n });
  $("planWeek").setAttribute("aria-label", t("paywall_week_button_aria"));
  $("planCoins").setAttribute("aria-label", t("paywall_coins_button_aria", { n }));
}

function render() {
  if (!catalog) return;
  const raw = parseHash(location.hash);
  const r = resolveRoute(raw, catalog, view().entitlements, now());
  if (raw.invalid || raw.name !== r.name || raw.n !== r.n) history.replaceState(history.state || { d: 0 }, "", buildHash(r));
  const prev = screen;

  if (r.name !== "home" && libDlg.isOpen()) libDlg.close(false);
  if (r.name !== "watch" && reportDlg.isOpen()) reportDlg.close(false);
  const closedPw = r.name !== "unlock" && paywall.isOpen();
  if (closedPw) { paywall.close(true); pwOpener = null; }

  if (r.name === "watch") {
    const ep = catalog.episodes.find((e) => e.n === r.n);
    show("player"); restoreN = ep.n;
    setTitle(t("page_title_player", { n: ep.n, title: ep.title }));
    if (player.current() !== ep.n) {
      player.start(ep, isLastPlayable({ catalog, currentN: ep.n, entitlements: view().entitlements, now: now() }));
      if (prev !== "player") player.focusBack();
    }
    paintRail();
    return;
  }
  if (r.name === "unlock" && money) {
    fillPaywall(r.n); pwN = r.n; restoreN = r.n;
    if (player.current() !== null) { player.pause(); show("player"); } else if (screen !== "home") { show("home"); setTitle(catalog.series.title); renderHome(); }
    if (!paywall.isOpen()) paywall.open(pwOpener);
    return;
  }
  if (r.name === "terms" || r.name === "privacy") {
    player.stop(); show("legal");
    $("legalTitle").textContent = t(r.name + "_title"); $("legalBody").textContent = tm(r.name + "_body");
    $("legalTodoTitle").textContent = t(r.name + "_owner_todo_title"); $("legalTodo").textContent = tm(r.name + "_owner_todo");
    setTitle(t(r.name + "_title") + " - " + catalog.series.title);
    $("legalTitle").setAttribute("tabindex", "-1"); $("legalTitle").focus();
    return;
  }
  // home
  const wasPlayer = prev === "player";
  player.stop();
  if (endPending) {
    const kind = endPending; endPending = null;
    show("endscreen"); setTitle(t("end_title") + " - " + catalog.series.title);
    $("endTitle").textContent = t("end_title"); $("endBody").textContent = t("end_body");
    $("endAgain").textContent = t("end_watch_again"); $("endHome").textContent = t("end_home");
    $("endTitle").setAttribute("tabindex", "-1"); $("endTitle").focus();
    return;
  }
  show("home"); setTitle(catalog.series.title); renderHome();
  if (wasPlayer || prev === "legal" || prev === "endscreen" || prev === "catErr") { const row = document.querySelector(`.ep[data-n="${restoreN}"]`); (row || $("watchBtn")).focus(); }
  const a0 = document.activeElement;
  if (a0 === document.body || (closedPw && (!a0.isConnected || a0.closest("[hidden]")))) { const row = document.querySelector(`.ep[data-n="${restoreN}"]`) || $("watchBtn"); if (row && !row.hidden) row.focus(); }
}

// ---- boot / catalog ----
async function loadCatalog() {
  $("catErr").hidden = true;
  try {
    const r = await fetch("data/catalog.json", { cache: "no-cache" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const v = validateCatalog(await r.json());
    if (!v.ok) throw new Error("invalid catalog: " + v.errors.join("; "));
    fullCatalog = v.catalog; // schema 3: app brand + every series (for the coming Home); current screens use the first series
    catalog = seriesCatalog(fullCatalog);
  } catch (err) {
    console.error("catalog:", err.message);
    show("catErr");
    $("catErrTitle").textContent = t("error_catalog_title"); $("catErrBody").textContent = t("error_catalog_body"); $("catRetry").textContent = t("error_retry");
    setTitle(t("app_name")); $("catErrTitle").setAttribute("tabindex", "-1"); $("catErrTitle").focus();
    return;
  }
  applyMode();
  render();
}

// Free launch (monetization "off"): no paywall markup, no demo/pass copy. Called once the catalog is known.
function applyMode() {
  money = showMoney(catalog);
  $("resetBtn").textContent = tm("home_reset_demo"); // shipped neutral ("Reset progress"); demo wording only once money mode is known
  if (money) { $("demoNotice").hidden = false; return; } // shipped hidden; only money mode reveals it (no flash before the catalog loads)
  const pw = $("paywall"); if (pw) pw.remove(); // dead dialog must not exist for screen readers
  $("cfTitle").textContent = tm("home_reset_title"); $("cfText").textContent = tm("home_reset_confirm");
}

// RT-15: no usable copy.json -> a visible error screen in built-in English with Retry (reloads the page), never a blank app.
function showCopyError() {
  console.error("copy: data/copy.json missing or invalid");
  show("catErr"); $("foot").hidden = true;
  document.querySelectorAll("#catErr [data-t]").forEach((e) => { e.textContent = t(e.dataset.t); });
  $("catErrTitle").textContent = t("error_copy_title"); $("catErrBody").textContent = t("error_copy_body");
  $("catRetry").textContent = t("error_retry"); $("catRetry").addEventListener("click", () => location.reload());
  setTitle(t("app_name")); $("catErrTitle").setAttribute("tabindex", "-1"); $("catErrTitle").focus();
}

async function boot() {
  let loaded = null;
  try { const r = await fetch("data/copy.json"); if (r.ok) loaded = validCopy(await r.json()); } catch (err) { console.error("copy:", err.message); }
  if (!loaded) { showCopyError(); return; }
  copy = loaded;
  document.querySelectorAll("[data-t]").forEach((e) => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll("[data-t-aria]").forEach((e) => e.setAttribute("aria-label", t(e.dataset.tAria)));
  $("playBtn").setAttribute("aria-label", t("player_play"));
  $("vRetry").textContent = t("error_retry"); $("vBackList").textContent = t("error_back_to_episodes");
  if (!history.state) history.replaceState({ d: 0 }, "");
  if (store.takeStorageNotice()) announce(t("toast_storage_blocked"));

  $("catRetry").addEventListener("click", loadCatalog);
  $("endAgain").addEventListener("click", () => { go({ name: "watch", n: 1 }); });
  $("endHome").addEventListener("click", () => { show("home"); setTitle(catalog.series.title); renderHome(); $("watchBtn").focus(); });
  $("legalBack").addEventListener("click", goBack);
  document.querySelector(".skip").addEventListener("click", (ev) => { ev.preventDefault(); $("main").focus(); });
  window.addEventListener("popstate", render);
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest && ev.target.closest("a[data-route]");
    if (!a) return;
    ev.preventDefault(); go({ name: a.dataset.route });
  });

  // paywall actions (300 ms guard against double taps)
  let busy = false;
  const unlock = (kind) => {
    if (busy || pwN === null) return; busy = true; setTimeout(() => { busy = false; }, 300);
    const n = pwN;
    if (kind === "week") store.grantWeekly(); else store.grantEpisode(SID, n);
    paywall.close(false);
    announce(t(kind === "week" ? "toast_unlocked_week" : "toast_unlocked_coins", { n }));
    go({ name: "watch", n }, { replace: true });
    player.focusBack();
  };
  if ($("planWeek")) {
    $("planWeek").addEventListener("click", () => unlock("week"));
    $("planCoins").addEventListener("click", () => unlock("coins"));
    $("laterBtn").addEventListener("click", () => goBack());
  }

  $("likeBtn").addEventListener("click", onLike);
  $("listBtn").addEventListener("click", onList);
  $("libBtn").addEventListener("click", (ev) => openLibrary(ev.currentTarget));
  $("libClose").addEventListener("click", () => libDlg.close());
  $("reportBtn").addEventListener("click", (ev) => openReport(ev.currentTarget));
  $("rpClose").addEventListener("click", () => reportDlg.close());
  $("resetBtn").addEventListener("click", (ev) => { $("cfAll").checked = false; confirmDlg.open(ev.currentTarget); });
  $("cfNo").addEventListener("click", () => confirmDlg.close());
  $("cfYes").addEventListener("click", () => {
    const all = $("cfAll").checked; // RT-11: likes and My List are cleared only when the viewer ticks the box
    if (money) store.resetDemo(); else store.resetDevice();
    if (all) store.clearLikesAndList();
    clearShellCaches(); confirmDlg.close(false); restoreN = null;
    if (catalog) renderHome(); $("resetBtn").focus(); announce(all ? tm("home_reset_done_all") : tm("home_reset_done"));
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape" || ev.defaultPrevented) return;
    if (confirmDlg.isOpen()) { confirmDlg.close(); return; }
    if (reportDlg.isOpen()) { reportDlg.close(); return; }
    if (libDlg.isOpen()) { libDlg.close(); return; }
    if (paywall.isOpen()) { goBack(); return; }
    if (screen === "player" || screen === "legal") goBack();
  });

  if (["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).get("test") === "1") {
    window.__r12 = { state: () => store.get(), setClockOffset: (ms) => { clockOffset = ms; render(); } }; // tests only
  }
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("sw.js").catch(() => {});
  await loadCatalog();
}
boot();
