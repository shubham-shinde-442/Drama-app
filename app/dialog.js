// Modal helper: inert background, focus first control, Tab trap, focus return. Esc is handled by the app (route aware).
// createSheet (W2-01) builds a kit sheet on top of it: handle, 44 px Close, title focus, Esc, scrim tap, swipe down.
// No imports on purpose: app.js loads this file and every import must be in the SW SHELL.
const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** initialFocus() -> element to focus on open (default: first control). */
export function createDialog({ wrap, inertEls, onRequestClose, doc = document, initialFocus }) {
  let opener = null, open = false;
  const sheet = wrap.querySelector('[role="dialog"], [role="alertdialog"]');
  const items = () => [...sheet.querySelectorAll(FOCUSABLE)].filter((e) => !e.hidden && e.offsetParent !== null);
  wrap.addEventListener("click", (ev) => { if (ev.target === wrap) onRequestClose(); });
  sheet.addEventListener("keydown", (ev) => {
    if (ev.key !== "Tab") return;
    const f = items(); if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (ev.shiftKey && doc.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && doc.activeElement === last) { ev.preventDefault(); first.focus(); }
    // focus outside the list (outside the sheet, or on a tabindex=-1 title): wrap inside instead of escaping
    else if (!f.includes(doc.activeElement)) { ev.preventDefault(); (ev.shiftKey ? last : first).focus(); }
  });
  return {
    isOpen: () => open,
    open(from) {
      if (open) return;
      open = true; opener = from || doc.activeElement;
      wrap.hidden = false;
      inertEls.forEach((e) => e.setAttribute("inert", ""));
      const t = initialFocus ? initialFocus() : items()[0]; if (t) t.focus();
    },
    /** restore=false when the caller moves focus itself (e.g. after unlock). */
    close(restore = true) {
      if (!open) return null;
      open = false; wrap.hidden = true;
      inertEls.forEach((e) => e.removeAttribute("inert"));
      const o = opener; opener = null;
      if (restore && o && o !== doc.body && o.isConnected && o.offsetParent !== null) o.focus();
      return o;
    },
  };
}

const SVG = "http://www.w3.org/2000/svg";
let sheetSeq = 0;
/**
 * Kit sheet (spec 2 shared rules): role=dialog aria-modal, labelled by its title; drag handle; 44 px Close;
 * focus moves to the title on open and back to the opener on close; Esc, scrim tap and swipe down on the handle close.
 * side: true = desktop side sheet from the right (My List). Motion is CSS only (ui/kit.css: slide, or a
 * cross-fade under Reduce Motion). closeLabel is required (copy: "close" or a sheet-specific *_close_aria key).
 * Returns { el (scrim, mount it), sheet, body (fill it), title, open(opener), close(restore), isOpen, setTitle }.
 */
export function createSheet({ title, closeLabel, side = false, inertEls = [], onClose, doc = document }) {
  if (!closeLabel) throw new TypeError("createSheet: closeLabel is required (from copy)");
  const mk = (tag, cls, attrs = {}) => { const e = doc.createElement(tag); if (cls) e.className = cls; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  const tid = `kit-sheet-title-${++sheetSeq}`;
  const wrap = mk("div", "kit-scrim" + (side ? " kit-scrim--side" : ""));
  wrap.hidden = true;
  const sheet = mk("div", "kit-sheet" + (side ? " kit-sheet--side" : ""), { role: "dialog", "aria-modal": "true", "aria-labelledby": tid });
  const handle = mk("div", "kit-sheet__handle", { "aria-hidden": "true" });
  const titleEl = mk("h2", "kit-sheet__title", { id: tid, tabindex: "-1" });
  titleEl.textContent = title || "";
  const closeBtn = mk("button", "kit-iconbtn kit-sheet__close", { type: "button", "aria-label": closeLabel });
  const x = doc.createElementNS(SVG, "svg");
  for (const [k, v] of Object.entries({ class: "kit-icon", viewBox: "0 0 24 24", width: "24", height: "24", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "aria-hidden": "true", focusable: "false" })) x.setAttribute(k, v);
  const xp = doc.createElementNS(SVG, "path"); xp.setAttribute("d", "M6 6l12 12M18 6L6 18"); x.append(xp);
  closeBtn.append(x);
  const head = mk("div", "kit-sheet__head"); head.append(titleEl, closeBtn);
  const body = mk("div", "kit-sheet__body");
  sheet.append(handle, head, body); wrap.append(sheet);

  const dlg = createDialog({ wrap, inertEls, doc, onRequestClose: () => api.close(), initialFocus: () => titleEl });
  closeBtn.addEventListener("click", () => api.close());
  sheet.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape" || !dlg.isOpen()) return;
    ev.preventDefault(); ev.stopPropagation(); api.close();
  });
  let downY = null;
  handle.addEventListener("pointerdown", (ev) => { downY = ev.clientY; });
  handle.addEventListener("pointerup", (ev) => { if (downY !== null && ev.clientY - downY > 60) api.close(); downY = null; });

  const api = {
    el: wrap, sheet, body, title: titleEl,
    isOpen: () => dlg.isOpen(),
    setTitle(s) { titleEl.textContent = s; },
    open(from) { if (dlg.isOpen()) return; dlg.open(from); wrap.setAttribute("data-open", ""); },
    close(restore = true) {
      if (!dlg.isOpen()) return null;
      wrap.removeAttribute("data-open");
      const o = dlg.close(restore);
      if (onClose) onClose(o);
      return o;
    },
  };
  return api;
}
