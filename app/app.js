// DramaClips - app wiring (W2-03 shell). Logic lives in core/*, screens in ui/*; this file boots and connects them.
// Screen registry and chrome: ui/shell.js. Every screen module: render(root, ctx, route) / optional leave().
import { parseHash, buildHash, resolveRoute2, historyMode, backPlan } from "./core/router.js";
import { createStore } from "./core/store.js";
import { seriesView } from "./core/device.js";
import { validateCatalog, seriesCatalog, allSeries } from "./core/catalog.js";
import { nextActionFor, isLastPlayable, showMoney } from "./core/flow.js";
import { ranking } from "./core/home.js";
import { createDialog } from "./dialog.js";
import { createPlayer } from "./player.js";
import { useCopy } from "./ui/kit.js";
import { createShell, createScreens, createSheets, createToaster, layoutFor, tabFor, OVERLAY_LOADERS } from "./ui/shell.js";

const $ = (id) => document.getElementById(id);
let copy = {}, catalog = null, clockOffset = 0, money = true, route = null, pwN = null, pwOpener = null, layout = "phone", lastHomeRoute = { name: "home" };
// ---- copy (pure) ----
// RT-15: copy.json is untrusted. Only an object with string values is used; t() always returns a string and never throws.
// Built-in strings cover the screen shown when copy.json itself cannot be loaded (keep equal to copy.json where the key exists).
const FALLBACK_COPY = Object.freeze({
  app_name: "DramaClips", ai_badge_series: "AI-generated fictional series", error_retry: "Try again",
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
const firstSeriesId = () => { const s = allSeries(catalog)[0]; return s ? s.id : null; };
const viewOf = (sid) => seriesView(store.get(), sid);
const seriesOf = (sid) => seriesCatalog(catalog, sid);

// ---- shell: toast, chrome, screens, sheets ----
const toaster = createToaster();
const toast = (msg, opts) => toaster.toast(msg, opts);
store.subscribe(() => { if (store.takeStorageNotice()) toast(t("toast_storage_blocked")); });

// ctx handed to every ui/* module (catalog = the full v3 catalog; read one series with seriesCatalog(ctx.catalog, id)).
const ctx = {
  t, tm, store, now,
  get catalog() { return catalog; },
  go: (r, opts) => go(r, opts),
  back: () => goBack(),
  toast,
  openSheet: (name, params) => sheets.open(name, params),
  layout: () => layout,
};
let shell = null; // built once copy is loaded (its labels come from copy)
const screens = createScreens({ ctx });
const sheets = createSheets({ ctx, inertEls: () => [$("app")] });

// ---- navigation (ADR-010 3.1): historyMode decides push/replace; depth counts the app's own pushed entries ----
const depth = () => (history.state && Number.isInteger(history.state.d) ? history.state.d : 0);
function go(to, { retap = false } = {}) {
  const mode = historyMode(route, to, { retap });
  const url = buildHash(to);
  if (mode === "replace") history.replaceState({ d: depth() }, "", url); else history.pushState({ d: depth() + 1 }, "", url);
  render();
}
function goBack() { if (backPlan(depth()) === "back") history.back(); else go({ name: "home" }, { retap: true }); }

// ---- dialogs (money-on paywall only; free mode removes it) ----
const paywall = $("paywall") ? createDialog({ wrap: $("paywall"), inertEls: [$("app")], onRequestClose: () => goBack() }) : null;

// ---- player (app/player.js, owned by W2-16). Today's catalog has one series; the player records progress for it. ----
let player = null;
function makePlayer(sid) {
  return createPlayer({
    els: { root: $("player"), video: $("video"), bar: $("bar"), timeText: $("timeText"), captions: $("captions"), playBtn: $("playBtn"), ccBtn: $("ccBtn"),
      muteBtn: $("muteBtn"), nextBtn: $("nextBtn"), spinner: $("spinner"), vErr: $("vErr"), vErrTitle: $("vErrTitle"), vErrBody: $("vErrBody"), vRetry: $("vRetry"),
      h1: $("playerH1"), label: $("epLabel"), back: $("backBtn"), backList: $("vBackList"), tap: $("tapArea") },
    t, store, now, announce: (m) => toast(m, { replace: true }), seriesId: sid,
    onBack: () => goBack(),
    onRetryBack: () => go({ name: "series", seriesId: sid }),
    onEnded: (n, manual) => onEnded(sid, n, manual),
  });
}
// Episode end: ui/upnext.js (W2-17) takes over when its render returns true; until then (stub) the old flow plays the next one.
async function onEnded(sid, n, manual) {
  if (!manual) {
    try {
      const mod = await OVERLAY_LOADERS.upnext();
      if (await mod.render($("playerOverlay"), ctx, { name: "upnext", seriesId: sid, n })) return;
    } catch (e) { console.error("upnext:", e); }
  }
  const a = nextActionFor({ catalog: seriesOf(sid), currentN: n, entitlements: viewOf(sid).entitlements, now: now() });
  if (a.type === "play") { go({ name: "watch", seriesId: sid, n: a.n }); toast(t("toast_episode_changed", { n: a.n }), { replace: true }); }
  else if (a.type === "paywall") { player.pause(); pwOpener = $("nextBtn"); go({ name: "unlock", seriesId: sid, n: a.n }); }
  else { toast(t(a.type === "soon" ? "toast_more_soon" : "toast_end_of_series"), { replace: true }); go({ name: "series", seriesId: sid }); }
}

// Like / My List rail in the #player block (device state shared with native). Report opens the W2-19 sheet.
function paintRail() {
  const n = player.current(), sid = route && route.seriesId, st = viewOf(sid);
  $("likeBtn").setAttribute("aria-pressed", String(n !== null && st.likes.includes(n)));
  $("listBtn").setAttribute("aria-pressed", String(st.myList));
}
function onLike() {
  const n = player.current(), sid = route && route.seriesId; if (n === null || !sid) return;
  store.toggleLike(sid, n); paintRail();
  toast(t(viewOf(sid).likes.includes(n) ? "player_rail_liked" : "player_rail_unliked", { n }), { replace: true });
}
function onList() {
  const sid = route && route.seriesId; if (!sid) return;
  store.toggleMyList(sid); paintRail();
  toast(t(viewOf(sid).myList ? "player_rail_added" : "player_rail_removed"), { replace: true });
}

function fillPaywall(n) {
  $("pwBody").textContent = t("paywall_unlock_line", { n }) + " " + t("paywall_body");
  $("coinsDesc").textContent = t("paywall_coins_desc", { n });
  $("planWeek").setAttribute("aria-label", t("paywall_week_button_aria"));
  $("planCoins").setAttribute("aria-label", t("paywall_coins_button_aria", { n }));
}

// ---- rendering ----
function resolve(raw) {
  const sid = raw.seriesId || firstSeriesId();
  return resolveRoute2(raw, catalog, sid ? viewOf(sid).entitlements : undefined, now(), { hasRanking: ranking(catalog).length > 0 });
}
/** keepSheets: a layout change repaints without closing open sheets. */
function render(keepSheets = false) {
  if (!catalog) return;
  const raw = parseHash(location.hash);
  const r = resolve(raw);
  if (raw.invalid || buildHash(raw) !== buildHash(r)) history.replaceState(history.state || { d: 0 }, "", buildHash(r)); // legacy #/watch/N, bad ids
  const prev = route; route = r;
  if (["home", "new", "ranking", "categories"].includes(r.name)) lastHomeRoute = r;
  if (!keepSheets) sheets.closeAll();
  if (paywall && r.name !== "unlock" && paywall.isOpen()) { paywall.close(true); pwOpener = null; }

  if (r.name === "watch" || (r.name === "unlock" && money && player && player.current() !== null)) {
    const sid = r.seriesId || firstSeriesId();
    const view = seriesOf(sid);
    const ep = view && view.episodes.find((e) => e.n === r.n);
    shell.paint(r, { catalog, layout }); screens.show(r, layout);
    $("player").hidden = false;
    if (!player) player = makePlayer(sid);
    if (r.name === "unlock") {
      fillPaywall(r.n); pwN = r.n; player.pause();
      if (paywall && !paywall.isOpen()) paywall.open(pwOpener);
      return;
    }
    document.title = t("page_title_player", { n: ep.n, title: ep.title });
    if (player.current() !== ep.n) {
      player.start(ep, isLastPlayable({ catalog: view, currentN: ep.n, entitlements: viewOf(sid).entitlements, now: now() }));
      if (!prev || prev.name !== "watch") player.focusBack();
    }
    paintRail();
    return;
  }
  if (player) player.stop();
  $("player").hidden = true;
  document.title = t("app_name");
  const shown = r.name === "unlock" ? { name: "home" } : r; // free mode never resolves to unlock
  shell.paint(shown, { catalog, layout });
  if (r.name === "unlock" && paywall) { fillPaywall(r.n); pwN = r.n; if (!paywall.isOpen()) paywall.open(pwOpener); } // money on, nothing playing: paywall over Home
  screens.show(shown, layout).then(() => {
    const a = document.activeElement;
    if (!a || a === document.body || !a.isConnected || a.closest("[hidden]")) $("main").focus();
  });
  if (r.name === "mylist" && layout === "desktop" && !keepSheets) sheets.open("mylist", { side: true }).catch((e) => console.error(e));
}

// Tab bar / header links: tab switch = push to the tab root; re-tapping the active tab = replace + scroll top (Home keeps its sub-tab).
function onLinkClick(ev) {
  const a = ev.target.closest && ev.target.closest("a[href^='#']");
  if (!a || ev.defaultPrevented || ev.button > 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
  const href = a.getAttribute("href");
  if (href === "#main") return;
  ev.preventDefault();
  let to = parseHash(href);
  const tab = a.getAttribute("data-tab"), retap = !!tab && tab === tabFor(route);
  if (retap && tab === "home") to = lastHomeRoute;
  go(to, { retap });
  if (retap) window.scrollTo(0, 0);
}

function setLayout() {
  const l = layoutFor(window.innerWidth);
  if (l === layout && document.documentElement.classList.contains("layout-" + l)) return;
  layout = l;
  if (catalog) render(true); else if (shell) shell.paint(route || { name: "loaderror" }, { catalog, layout });
}

// ---- boot / catalog ----
// Load error (A-loaderror): ui/launch.js renders it; a built-in line keeps the screen from ever being blank (RT-15).
async function showLoadError(kind, retry) {
  route = { name: "loaderror" };
  $("player").hidden = true;
  if (!shell) shell = createShell({ t });
  shell.paint(route, { catalog, layout });
  document.title = t("app_name");
  const root = $("scr-loaderror");
  await screens.show({ name: "loaderror", kind, retry }, layout);
  if (!root.children.length) fallbackError(root, kind, retry);
}
function fallbackError(root, kind, retry) {
  const h1 = document.createElement("h1"), p = document.createElement("p"), b = document.createElement("button");
  h1.id = "loadErrTitle"; h1.tabIndex = -1;
  h1.textContent = t(kind === "copy" ? "error_copy_title" : "loaderror_title");
  p.textContent = t(kind === "copy" ? "error_copy_body" : "loaderror_line");
  b.type = "button"; b.className = "cta"; b.textContent = t("error_retry");
  b.setAttribute("aria-describedby", "loadErrTitle");
  b.addEventListener("click", retry);
  root.setAttribute("role", "alert");
  root.replaceChildren(h1, p, b);
  b.focus();
}

async function loadCatalog() {
  try {
    const r = await fetch("data/catalog.json", { cache: "no-cache" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const v = validateCatalog(await r.json());
    if (!v.ok) throw new Error("invalid catalog: " + v.errors.join("; "));
    catalog = v.catalog; // schema 3: app brand + every series
  } catch (err) {
    console.error("catalog:", err.message);
    showLoadError("catalog", () => { $("scr-loaderror").replaceChildren(); loadCatalog(); });
    return;
  }
  applyMode();
  render();
  start();
}

// Free launch (monetization "off"): no paywall markup, no demo/pass copy. Money-on keeps the legacy paywall and the demo notice.
function applyMode() {
  money = showMoney(seriesCatalog(catalog));
  if (money) { $("demoNotice").hidden = false; return; } // shipped hidden; only money mode reveals it (no flash before the catalog loads)
  const pw = $("paywall"); if (pw) pw.remove(); // dead dialog must not exist for screen readers
}

// After the first screen: due-reminder toasts (ui/reminders.js, queued one after another) and the first-run sheet.
async function start() {
  try { const { announceDue } = await import("./ui/reminders.js"); announceDue(ctx); } catch (e) { console.error("reminders:", e); }
  if (!store.get().firstRunDone && route && route.name !== "watch") sheets.open("firstrun").catch((e) => console.error(e));
}

// RT-15: no usable copy.json -> a visible error screen in built-in English with Retry (reloads the page), never a blank app.
function showCopyError() {
  console.error("copy: data/copy.json missing or invalid");
  showLoadError("copy", () => location.reload());
}

async function boot() {
  layout = layoutFor(window.innerWidth);
  let loaded = null;
  try { const r = await fetch("data/copy.json"); if (r.ok) loaded = validCopy(await r.json()); } catch (err) { console.error("copy:", err.message); }
  if (!loaded) { showCopyError(); return; }
  copy = loaded;
  useCopy(tm);
  shell = createShell({ t });
  document.querySelectorAll("[data-t]").forEach((e) => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll("[data-t-aria]").forEach((e) => e.setAttribute("aria-label", t(e.dataset.tAria)));
  $("playBtn").setAttribute("aria-label", t("player_play"));
  $("vRetry").textContent = t("error_retry"); $("vBackList").textContent = t("error_back_to_episodes");
  if (!history.state) history.replaceState({ d: 0 }, "");
  if (store.takeStorageNotice()) toast(t("toast_storage_blocked"));

  document.querySelector(".skip").addEventListener("click", (ev) => { ev.preventDefault(); $("main").focus(); });
  window.addEventListener("popstate", render);
  window.addEventListener("resize", setLayout);
  document.addEventListener("click", onLinkClick);

  // paywall actions, money on only (300 ms guard against double taps)
  let busy = false;
  const unlock = (kind) => {
    if (busy || pwN === null || !route) return; busy = true; setTimeout(() => { busy = false; }, 300);
    const n = pwN, sid = route.seriesId || firstSeriesId();
    if (kind === "week") store.grantWeekly(); else store.grantEpisode(sid, n);
    paywall.close(false);
    toast(t(kind === "week" ? "toast_unlocked_week" : "toast_unlocked_coins", { n }), { replace: true });
    go({ name: "watch", seriesId: sid, n }, { retap: true });
    player.focusBack();
  };
  if ($("planWeek")) {
    $("planWeek").addEventListener("click", () => unlock("week"));
    $("planCoins").addEventListener("click", () => unlock("coins"));
    $("laterBtn").addEventListener("click", () => goBack());
  }

  $("likeBtn").addEventListener("click", onLike);
  $("listBtn").addEventListener("click", onList);
  $("reportBtn").addEventListener("click", (ev) => {
    const n = player && player.current(); if (n === null || !route) return;
    player.pause();
    sheets.open("report", { seriesId: route.seriesId, n, opener: ev.currentTarget }).catch((e) => console.error(e));
  });

  // Esc: kit sheets close themselves (ui/dialog.js); here only the money-on paywall and the player (back).
  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape" || ev.defaultPrevented) return;
    if (paywall && paywall.isOpen()) { goBack(); return; }
    if (route && route.name === "watch") goBack();
  });

  if (["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).get("test") === "1") {
    window.__r12 = { state: () => store.get(), setClockOffset: (ms) => { clockOffset = ms; render(); } }; // tests only
  }
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("sw.js").catch(() => {});
  setLayout();
  await loadCatalog();
}
boot();
