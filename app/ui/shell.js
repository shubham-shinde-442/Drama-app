// App shell (W2-03): screen sections, desktop header, phone/tablet tab bar, Home sub-tabs, layout class, toast,
// screen and sheet registries. DOM through ui/kit.js only (no innerHTML, no style= attributes). Strings: copy keys via t().
// Screen modules: render(root, ctx, route) and optional leave(). Sheet modules: render(sheetsRoot, ctx, {name, ...params, inertEls})
// and may return a handle with close(restore) so the shell can close the sheet when the route changes.
import { h, icon, subTabs } from "./kit.js";
import { homeTabs } from "../core/home.js";

// ---- layout (spec 4: phone < 768, tablet 768-1023, desktop >= 1024) ----
export const TABLET_MIN = 768, DESKTOP_MIN = 1024;
export const LAYOUTS = ["phone", "tablet", "desktop"];
export const layoutFor = (width) => (!(width >= TABLET_MIN) ? "phone" : width < DESKTOP_MIN ? "tablet" : "desktop");

// ---- screens ----
/** One empty <section id="scr-X" hidden> per screen in index.html. */
export const SCREENS = ["home", "new", "cats", "genre", "search", "foryou", "detail", "mylist", "me", "settings", "about", "terms", "privacy", "loaderror"];
const SECTION_OF = {
  home: "home", new: "new", ranking: "cats", categories: "cats", genre: "genre", shelf: "genre", search: "search", foryou: "foryou",
  series: "detail", mylist: "mylist", me: "me", settings: "settings", about: "about", terms: "terms", privacy: "privacy", loaderror: "loaderror",
};
/** Section shown for a resolved route. Player routes (watch, unlock) -> null (the #player block). Desktop My List = Home + side sheet. */
export function sectionFor(route, layout) {
  const n = route && route.name;
  if (n === "watch" || n === "unlock") return null;
  if (n === "mylist" && layout === "desktop") return "home";
  return SECTION_OF[n] || "home";
}

// Literal import() strings: the SW SHELL test and scripts/build-web.mjs follow them.
export const SCREEN_LOADERS = {
  home: () => import("./home.js"),
  new: () => import("./newtab.js"),
  cats: () => import("./categories.js"),
  genre: () => import("./categories.js"),
  search: () => import("./search.js"),
  foryou: () => import("./foryou.js"),
  detail: () => import("./detail.js"),
  mylist: () => import("./mylist.js"),
  me: () => import("./me.js"),
  settings: () => import("./pages.js"),
  about: () => import("./pages.js"),
  terms: () => import("./pages.js"),
  privacy: () => import("./pages.js"),
  loaderror: () => import("./launch.js"),
};
export const SHEET_LOADERS = {
  episodes: () => import("./episodes.js"),
  playback: () => import("./playback.js"),
  report: () => import("./report.js"),
  share: () => import("./share.js"),
  reset: () => import("./me.js"),
  firstrun: () => import("./launch.js"),
  mylist: () => import("./mylist.js"), // desktop side sheet
};
export const OVERLAY_LOADERS = { upnext: () => import("./upnext.js") };

// ---- navigation chrome ----
const SUB = ["home", "new", "ranking", "categories"];
/** 4 tabs, in order (spec 1.1). href = tab root. */
export const TABS = [
  { id: "home", key: "nav_home", icon: "home", href: "#/" },
  { id: "foryou", key: "nav_foryou", icon: "foryou", href: "#/foryou" },
  { id: "mylist", key: "nav_mylist", icon: "mylist", href: "#/mylist" },
  { id: "me", key: "nav_me", icon: "me", href: "#/me" },
];
/** Tab that owns a route (null: none, e.g. player, detail). */
export function tabFor(route) {
  const n = route && route.name;
  if (SUB.includes(n) || n === "search" || n === "genre" || n === "shelf") return "home";
  if (n === "foryou" || n === "mylist") return n;
  if (n === "me" || n === "settings" || n === "about" || n === "terms" || n === "privacy") return "me";
  return null;
}
/** Which chrome shows. Phone/tablet: tab bar on tab roots + Search; header (logo, search, sub-tabs) on Home sub-tabs.
 *  Desktop: header everywhere except the player and the load error; never a tab bar. */
export function chromeFor(route, layout) {
  const n = route && route.name;
  if (n === "watch" || n === "unlock" || n === "loaderror") return { header: false, tabbar: false, subtabs: false };
  const sub = SUB.includes(n);
  if (layout === "desktop") return { header: true, tabbar: false, subtabs: sub || n === "mylist" };
  return { header: sub, tabbar: sub || ["search", "foryou", "mylist", "me"].includes(n), subtabs: sub };
}
/** Home sub-tab items from homeTabs(catalog) (Ranking only with ranking data, Q4). popular = route "home". */
export function subTabItems(catalog, t) {
  return homeTabs(catalog).map((id) => ({ id, label: t("home_tab_" + id), href: id === "popular" ? "#/" : `#/${id}` }));
}
const subTabOf = (route) => (route && SUB.includes(route.name) ? (route.name === "home" ? "popular" : route.name) : null);

const setCurrent = (links, id) => links.forEach((a) => { if (a.getAttribute("data-tab") === id) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
function tabLink(tab, t, cls) {
  return h("a", { class: cls, href: tab.href, "data-tab": tab.id }, icon(tab.icon), h("span", { class: cls + "__label" }, t(tab.key)));
}

/**
 * Builds the header (#hdr) and the tab bar (#tabbar) once; paint(route, {catalog, layout}) updates visibility, aria-current,
 * the sub-tabs and the layout classes on <html>.
 */
export function createShell({ doc = document, t }) {
  const hdr = doc.getElementById("hdr"), bar = doc.getElementById("tabbar"), html = doc.documentElement;
  const topLinks = TABS.slice(0, 3).map((tab) => tabLink(tab, t, "sh-toplink"));
  const subBox = h("div", { class: "sh-subtabs" });
  hdr.replaceChildren(
    h("div", { class: "sh-hdr__row" },
      h("a", { class: "sh-logo", href: "#/", "data-tab": "home" },
        h("img", { class: "sh-logo__mark", src: "icon.svg", alt: "", width: "32", height: "32" }),
        h("span", { class: "sh-logo__word" }, t("app_name"))),
      h("nav", { class: "sh-topnav", "aria-label": t("nav_main_aria") }, h("ul", { class: "sh-topnav__list" }, topLinks.map((a) => h("li", null, a)))),
      h("a", { class: "sh-search", href: "#/search", "aria-label": t("search_open_aria") }, icon("search"), h("span", { class: "sh-search__hint", "aria-hidden": "true" }, t("search_hint"))),
      h("a", { class: "sh-me", href: "#/me", "data-tab": "me", "aria-label": t("nav_me_aria") }, icon("me"))),
    subBox);
  const tabLinks = TABS.map((tab) => tabLink(tab, t, "sh-tab"));
  bar.setAttribute("aria-label", t("nav_main_aria"));
  bar.replaceChildren(h("ul", { class: "sh-tabbar__list" }, tabLinks.map((a) => h("li", null, a))));
  const me = hdr.querySelector(".sh-me");
  let subKey = "";

  return {
    header: hdr, tabbar: bar,
    paint(route, { catalog, layout }) {
      const c = chromeFor(route, layout), tab = tabFor(route);
      for (const l of LAYOUTS) html.classList.toggle("layout-" + l, l === layout);
      html.classList.toggle("sh-has-tabbar", c.tabbar);
      hdr.hidden = !c.header; bar.hidden = !c.tabbar; subBox.hidden = !c.subtabs;
      setCurrent(tabLinks, tab); setCurrent(topLinks, tab);
      if (tab === "me") me.setAttribute("aria-current", "page"); else me.removeAttribute("aria-current");
      if (c.subtabs) {
        const items = subTabItems(catalog, t), cur = subTabOf(route) || "popular";
        const key = items.map((i) => i.id).join() + "|" + cur;
        if (key !== subKey) { subKey = key; subBox.replaceChildren(subTabs(items, cur, { label: t("home_sections_aria") })); }
      }
      return c;
    },
  };
}

/** Shows section scr-<id> and hides every other one (id null: all hidden, e.g. the player). */
export function showSection(doc, id) {
  for (const s of SCREENS) { const el = doc.getElementById("scr-" + s); if (el) el.hidden = s !== id; }
}

/**
 * Screen host: show(route, layout) hides the other sections, calls leave() on the module that was showing, then
 * render(root, ctx, route) on the new one. A stale async load (route changed meanwhile) is dropped. Resolves to the section id.
 */
export function createScreens({ doc = document, ctx, loaders = SCREEN_LOADERS }) {
  let token = 0, current = null; // {section, mod}
  return {
    current: () => (current ? current.section : null),
    async show(route, layout) {
      const my = ++token, section = sectionFor(route, layout);
      showSection(doc, section);
      if (current && (current.section !== section) && current.mod && typeof current.mod.leave === "function") { try { current.mod.leave(); } catch (e) { console.error(e); } }
      if (current && current.section !== section) current = null;
      if (section === null) return null;
      const mod = await loaders[section]();
      if (my !== token) return section;
      current = { section, mod };
      try { await mod.render(doc.getElementById("scr-" + section), ctx, route); } catch (e) { console.error("screen " + section + ":", e); }
      return section;
    },
    leave() {
      token++;
      if (current && current.mod && typeof current.mod.leave === "function") { try { current.mod.leave(); } catch (e) { console.error(e); } }
      current = null;
    },
  };
}

/** Sheet host: open(name, params) loads the sheet module and renders it into #sheets; closeAll() on every route change. */
export function createSheets({ doc = document, ctx, loaders = SHEET_LOADERS, inertEls = () => [] }) {
  const root = doc.getElementById("sheets");
  let open = [];
  return {
    async open(name, params = {}) {
      if (!Object.prototype.hasOwnProperty.call(loaders, name)) throw new Error("unknown sheet: " + name);
      const mod = await loaders[name]();
      const handle = await mod.render(root, ctx, { ...params, name, inertEls: inertEls() });
      if (handle && typeof handle.close === "function") open.push(handle);
      return handle || null;
    },
    closeAll() {
      const hs = open; open = [];
      for (const hd of hs.reverse()) { try { if (!hd.isOpen || hd.isOpen()) hd.close(false); } catch (e) { console.error(e); } }
    },
  };
}

// ---- toast (Needs owner #2: 5 s plain, 8 s with an action) ----
export const TOAST_MS = 5000, TOAST_ACTION_MS = 8000;
export const toastMs = (hasAction) => (hasAction ? TOAST_ACTION_MS : TOAST_MS);
/**
 * box = .toast container holding #status (persistent live region, text swapped, never display-toggled) and #toastAction.
 * toast(msg, {action: {label, onAction}, replace}) queues: toasts show one after another (several start-up reminders can arrive
 * at once); replace: true drops the current one and the queue instead.
 */
export function createToaster({ doc = document, timers = globalThis } = {}) {
  const status = doc.getElementById("status"), act = doc.getElementById("toastAction"), box = status.parentNode;
  let hideT = 0, showT = 0, busyUntil = 0, onAction = null;
  const q = [];
  act.addEventListener("click", () => { const f = onAction; hide(); if (f) f(); });
  function hide() {
    timers.clearTimeout(hideT); box.classList.remove("show"); act.hidden = true; onAction = null; busyUntil = 0;
    if (q.length) { const [m, o] = q.shift(); showNow(m, o); }
  }
  function showNow(msg, { action } = {}) {
    timers.clearTimeout(hideT); timers.clearTimeout(showT);
    box.classList.remove("show"); status.textContent = ""; act.hidden = true; onAction = null;
    const ms = toastMs(!!action);
    busyUntil = Date.now() + ms;
    // swap the text after a tick so screen readers announce a repeated message again
    showT = timers.setTimeout(() => {
      status.textContent = String(msg);
      if (action && action.label) { act.textContent = action.label; act.hidden = false; onAction = action.onAction || null; }
      box.classList.add("show");
      hideT = timers.setTimeout(hide, ms);
    }, 30);
  }
  return {
    toast(msg, opts = {}) {
      if (opts.replace) { q.length = 0; showNow(msg, opts); return; }
      if (busyUntil > Date.now()) { q.push([msg, opts]); return; }
      showNow(msg, opts);
    },
    hide,
  };
}

/** Reset also drops this app's service-worker caches (r12-shell-*), nothing else (Q-C-3). For ui/me.js (W2-21). */
export function clearShellCaches(c = globalThis.caches) {
  if (!c) return Promise.resolve();
  return c.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("r12-shell-")).map((k) => c.delete(k)))).catch(() => {});
}
