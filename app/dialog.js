// Modal helper: inert background, focus first control, Tab trap, focus return. Esc is handled by the app (route aware).
const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function createDialog({ wrap, inertEls, onRequestClose, doc = document }) {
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
    else if (!sheet.contains(doc.activeElement)) { ev.preventDefault(); first.focus(); }
  });
  return {
    isOpen: () => open,
    open(from) {
      if (open) return;
      open = true; opener = from || doc.activeElement;
      wrap.hidden = false;
      inertEls.forEach((e) => e.setAttribute("inert", ""));
      const f = items(); if (f[0]) f[0].focus();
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
