// Player controller: owns the <video>, seek slider, captions overlay, controls auto-hide, progress saving.
import { formatTime, seekValueText, seekKeyTarget, clamp } from "./core/time.js";
import { resumeTime, shouldSave } from "./core/progress.js";
import { parseVtt, activeCueText } from "./core/vtt.js";
import { captionsMode, episodeCaptionsSource } from "./core/captions.js";
import { seriesView, LEGACY_SERIES_ID } from "./core/device.js";

/** seriesId: the series being played (today's single-series screens: LEGACY_SERIES_ID). Progress is written through store actions. */
export function createPlayer({ els, t, store, now, onEnded, onBack, onRetryBack, announce, seriesId = LEGACY_SERIES_ID }) {
  const { root, video: v, bar, timeText, captions, playBtn, ccBtn, muteBtn, nextBtn, spinner, vErr, vErrTitle, vErrBody, vRetry } = els;
  let ep = null, epoch = 0, loaded = false, cues = [], ccFailed = false, lastSaved = 0, lastAria = -10, lastCue = "", raf = 0;
  let idleTimer = 0, stallTimer = 0, spinTimer = 0, dragging = false, isLast = false;

  const dur = () => (Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0);
  const playing = () => !v.paused && !v.ended;

  function paintState() {
    root.classList.toggle("playing", playing());
    playBtn.setAttribute("aria-label", t(playing() ? "player_pause" : "player_play"));
    if (!playing()) { showControls(); } else armIdle();
  }
  function paintMute() {
    const m = store.get().settings.muted;
    v.muted = m; muteBtn.dataset.muted = String(m);
    muteBtn.setAttribute("aria-label", t(m ? "player_unmute" : "player_mute"));
  }
  function paintCC() {
    const mode = captionsMode(ep, store.get().settings.captions, ccFailed);
    ccBtn.setAttribute("aria-pressed", String(mode === "on"));
    if (mode === "unavailable") ccBtn.setAttribute("aria-disabled", "true"); else ccBtn.removeAttribute("aria-disabled");
    ccBtn.dataset.mode = mode;
    paintCaption(true);
  }
  function paintCaption(force) {
    const on = ccBtn.dataset.mode === "on";
    const txt = on ? activeCueText(cues, v.currentTime) : "";
    if (force || txt !== lastCue) { captions.textContent = txt; lastCue = txt; }
  }
  function paintBar(forceAria) {
    const d = dur(), c = clamp(v.currentTime, 0, d || Infinity);
    bar.style.setProperty("--p", d ? (c / d) * 100 + "%" : "0%");
    timeText.textContent = `${formatTime(c)} / ${formatTime(d)}`;
    if (forceAria || Math.abs(c - lastAria) >= 1) {
      lastAria = c;
      bar.setAttribute("aria-valuemax", String(Math.floor(d)));
      bar.setAttribute("aria-valuenow", String(Math.floor(c)));
      bar.setAttribute("aria-valuetext", seekValueText(c, d));
    }
  }
  function tick() { paintBar(false); paintCaption(false); raf = playing() ? requestAnimationFrame(tick) : 0; }
  function startTick() { if (!raf) raf = requestAnimationFrame(tick); }

  // ---- controls auto-hide (opacity only; controls stay focusable) ----
  function showControls() { root.classList.remove("idle"); clearTimeout(idleTimer); }
  function armIdle() {
    clearTimeout(idleTimer);
    if (!playing() || root.contains(document.activeElement) && document.activeElement.matches(":focus-visible")) return;
    idleTimer = setTimeout(() => { if (playing()) root.classList.add("idle"); }, 3000);
  }
  const poke = () => { showControls(); armIdle(); };

  // ---- progress saving ----
  function save(force) {
    if (!ep || !loaded || v.ended || !(v.currentTime > 0)) return;
    const n = ep.n, ts = now();
    if (!shouldSave({ lastSavedAt: lastSaved, now: ts, force })) return;
    lastSaved = ts;
    const c = v.currentTime, d = dur();
    store.recordPlayed(seriesId, n, c, d);
  }

  function teardown() {
    save(true);
    epoch++; ep = null; loaded = false; cues = []; ccFailed = false; lastCue = ""; captions.textContent = "";
    clearTimeout(stallTimer); clearTimeout(spinTimer); cancelAnimationFrame(raf); raf = 0;
    spinner.hidden = true; vErr.hidden = true;
    try { v.pause(); } catch { /* ignore */ }
    v.removeAttribute("src"); v.removeAttribute("poster"); v.load();
    root.classList.remove("playing", "idle");
  }

  function showError() {
    if (!ep) return;
    spinner.hidden = true; clearTimeout(stallTimer);
    vErrTitle.textContent = t("error_video_title");
    vErrBody.textContent = navigator.onLine === false ? t("error_video_offline") : t("error_video_body");
    vErr.hidden = false; showControls();
    try { v.pause(); } catch { /* ignore */ }
    vRetry.focus();
  }
  const armStall = () => { clearTimeout(stallTimer); stallTimer = setTimeout(showError, 10000); };

  function start(episode, last) {
    teardown();
    ep = episode; isLast = last; const my = ++epoch;
    els.h1.textContent = t("player_h1", { n: ep.n, title: ep.title });
    els.label.textContent = t("ep_label_title", { n: ep.n, title: ep.title });
    els.label.title = els.label.textContent;
    if (last && document.activeElement === nextBtn) els.back.focus(); // never strand focus on a hidden control (S-5)
    nextBtn.hidden = last;
    paintMute();
    v.poster = ep.poster || "";
    v.src = ep.video;
    lastSaved = 0; lastAria = -10;
    const saved = seriesView(store.get(), seriesId).progress[ep.n];
    v.addEventListener("loadedmetadata", () => {
      if (my !== epoch) return;
      const r = resumeTime(saved, v.duration);
      if (r > 0) v.currentTime = r;
      loaded = true; paintBar(true);
    }, { once: true });
    const src = episodeCaptionsSource(ep);
    if (src) fetch(src).then((r) => (r.ok ? r.text() : Promise.reject(new Error("vtt")))).then((txt) => {
      if (my !== epoch) return;
      cues = txt.length > 262144 ? [] : parseVtt(txt); ccFailed = cues.length === 0; paintCC();
    }).catch(() => { if (my === epoch) { ccFailed = true; paintCC(); } });
    paintCC(); paintBar(true);
    armStall();
    v.play().then(() => {}, () => { if (my === epoch) { clearTimeout(stallTimer); paintState(); } });
    paintState();
  }

  // ---- video events ----
  v.addEventListener("playing", () => { clearTimeout(stallTimer); clearTimeout(spinTimer); spinner.hidden = true; paintState(); startTick(); });
  v.addEventListener("play", () => { paintState(); startTick(); });
  v.addEventListener("pause", () => { if (!ep || v.ended) return; save(true); paintState(); });
  v.addEventListener("timeupdate", () => { if (!ep) return; clearTimeout(stallTimer); if (playing()) armStall(); paintBar(false); paintCaption(false); save(false); });
  v.addEventListener("seeked", () => { paintBar(true); paintCaption(true); });
  v.addEventListener("waiting", () => { if (!ep) return; armStall(); clearTimeout(spinTimer); spinTimer = setTimeout(() => { spinner.hidden = false; }, 400); });
  v.addEventListener("canplay", () => { clearTimeout(spinTimer); spinner.hidden = true; if (paused()) clearTimeout(stallTimer); });
  v.addEventListener("error", () => { if (ep && v.getAttribute("src")) showError(); });
  v.addEventListener("ended", () => {
    if (!ep) return;
    const n = ep.n; clearTimeout(stallTimer); paintState();
    store.markEnded(seriesId, n, dur());
    onEnded(n);
  });
  const paused = () => v.paused;
  const hide = () => { if (ep && !v.paused) v.pause(); save(true); };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") hide(); });
  window.addEventListener("pagehide", hide);

  // ---- controls ----
  const toggle = () => { poke(); if (v.paused || v.ended) v.play().catch(() => {}); else v.pause(); };
  playBtn.addEventListener("click", toggle);
  els.tap.addEventListener("click", toggle);
  els.back.addEventListener("click", () => onBack());
  els.backList.addEventListener("click", () => onRetryBack());
  vRetry.addEventListener("click", () => { if (!ep) return; const e = ep, l = isLast; start(e, l); });
  muteBtn.addEventListener("click", () => { store.setSetting("muted", !store.get().settings.muted); paintMute(); poke(); });
  ccBtn.addEventListener("click", () => {
    poke();
    if (ccBtn.dataset.mode === "unavailable") { announce(t("player_captions_unavailable")); return; }
    store.setSetting("captions", !store.get().settings.captions); paintCC();
  });
  nextBtn.addEventListener("click", () => { save(true); onEnded(ep && ep.n, true); });
  root.addEventListener("pointermove", poke);
  root.addEventListener("pointerdown", poke);
  root.addEventListener("keydown", poke);
  root.addEventListener("focusin", showControls);
  root.addEventListener("focusout", armIdle);

  // ---- seek slider ----
  function seekTo(sec) {
    const d = dur(); if (!d) return;
    v.currentTime = clamp(sec, 0, d); paintBar(true); paintCaption(true);
  }
  const xToSec = (x) => { const r = bar.getBoundingClientRect(); return clamp((x - r.left) / r.width, 0, 1) * dur(); };
  bar.addEventListener("pointerdown", (ev) => { dragging = true; bar.setPointerCapture(ev.pointerId); seekTo(xToSec(ev.clientX)); });
  bar.addEventListener("pointermove", (ev) => { if (dragging) seekTo(xToSec(ev.clientX)); });
  const endDrag = () => { dragging = false; };
  bar.addEventListener("pointerup", endDrag); bar.addEventListener("pointercancel", endDrag);
  bar.addEventListener("keydown", (ev) => {
    const target = seekKeyTarget(ev.key, ev.shiftKey, v.currentTime, dur());
    if (target === null) return;
    ev.preventDefault(); seekTo(target);
  });

  return {
    start, stop: teardown,
    current: () => (ep ? ep.n : null),
    pause: () => { if (ep && !v.paused) v.pause(); save(true); },
    focusBack: () => els.back.focus(),
    repaint: () => { paintMute(); paintCC(); paintState(); },
  };
}
