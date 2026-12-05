import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, useWindowDimensions } from "react-native";
import { createStore } from "../core/store";
import { seriesCatalog, validateCatalog } from "../core/catalog";
import type { Catalog, CatalogV3, DeviceState, SeriesView } from "../core/types";
import { LEGACY_SERIES_ID, seriesView } from "../core/device";
import { dueReminders } from "../core/library";
import { takeDueReminders } from "../core/deviceActions";
import { openStorage } from "../services/persist";
import catalogJson from "../data/catalog.json";
import { t } from "../data/copy";
import { toastMs, type ToastState } from "../components/ui";

type Store = ReturnType<typeof createStore>;
/** Width class (spec 4, ADR-010 decision 5): tablet at >= 768 dp. iPad stays off (ios.supportsTablet false); Android tablets and wide web get it. */
export type LayoutClass = "phone" | "tablet";
export const TABLET_MIN_WIDTH = 768;
export const layoutClass = (width: number): LayoutClass => (Number.isFinite(width) && width >= TABLET_MIN_WIDTH ? "tablet" : "phone");
export interface AnnounceOptions { actionLabel?: string; onAction?: () => void }
/** The start-up toasts: one "Episode {n} is out" per due reminder (ADR-010 decision 6). Pure. */
export const dueReminderToasts = (due: readonly { n: number }[]): ToastState[] => due.map((d) => ({ text: t("toast_episode_out", { n: d.n }) }));

interface Ctx {
  /**
   * The single-series view (v2 shape) the legacy screens read (SeriesDetail, Player, EpisodesSheet, ReportSheet, Simple...).
   * Inside <SeriesScope id> it is that series; elsewhere the first series. New screens read `fullCatalog` / `seriesCatalogOf`.
   */
  catalog: Catalog;
  /** The whole schema-3 catalog (app brand + every series). */
  fullCatalog: CatalogV3;
  /** One series as the old single-series shape (null for an unknown id). */
  seriesCatalogOf: (seriesId: string) => Catalog | null;
  store: Store;
  /** Device state v2 (every series, history, settings...). */
  state: DeviceState;
  /** The series the legacy screens show (SeriesScope sets it; default: v1 data's LEGACY_SERIES_ID). */
  sid: string;
  /** seriesView(state, sid): the one-series view the existing screens and helpers read. */
  view: SeriesView;
  now: () => number;
  /** Toast on screen (null = none). */
  toast: ToastState | null;
  /** Show a toast and speak it: 5 s plain, 8 s with an action (e.g. Undo). Replaces the toast on screen. */
  announce: (msg: string, opts?: AnnounceOptions) => void;
  dismissToast: () => void;
  layout: LayoutClass;
  /** True when this launch must open the first-run sheet (firstRunDone was false at start). Root opens it once. */
  firstRunPending: boolean;
}
const AppCtx = createContext<Ctx | null>(null);
export const useApp = (): Ctx => {
  const v = useContext(AppCtx);
  if (!v) throw new Error("AppProvider missing");
  return v;
};

/** Thin adapter for the legacy single-series screens: `catalog`, `sid` and `view` become series `id`. Unknown id: unchanged. */
export function SeriesScope({ id, children }: { id: string; children: React.ReactNode }) {
  const parent = useApp();
  const scoped = parent.seriesCatalogOf(id);
  const value = useMemo<Ctx>(() => (scoped ? { ...parent, catalog: scoped, sid: id, view: seriesView(parent.state, id) } : parent), [parent, scoped, id]);
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

const nowFn = () => Date.now();
/** Default series for screens outside a SeriesScope; v1 data lives under LEGACY_SERIES_ID (ADR-010 1.3). */
const SID = LEGACY_SERIES_ID;

export function AppProvider({ children, fallback }: { children: React.ReactNode; fallback: (err: string | null, retry: () => void) => React.ReactNode }) {
  const [boot, setBoot] = useState<{ store: Store; catalog: Catalog; fullCatalog: CatalogV3; firstRunPending: boolean } | { error: string } | null>(null);
  const [state, setState] = useState<DeviceState | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [attempt, setAttempt] = useState(0); // bumped by Retry: re-runs the boot effect (catalog validation + store open)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queue = useRef<ToastState[]>([]);
  const { width } = useWindowDimensions();

  // One toast at a time; queued toasts (start-up reminders) follow when the current one times out or is dismissed.
  const show = useCallback(function showToast(next: ToastState | null) {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    setToast(next);
    if (!next) return;
    AccessibilityInfo.announceForAccessibility(next.text);
    timer.current = setTimeout(() => showToast(queue.current.shift() ?? null), toastMs(next));
  }, []);
  const announce = useCallback((msg: string, opts?: AnnounceOptions) => {
    show({ text: msg, ...(opts?.actionLabel && opts.onAction ? { actionLabel: opts.actionLabel, onAction: opts.onAction } : {}) });
  }, [show]);
  const dismissToast = useCallback(() => show(queue.current.shift() ?? null), [show]);
  const enqueue = useCallback((list: ToastState[]) => {
    if (!list.length) return;
    queue.current.push(...list);
    if (!timer.current) show(queue.current.shift() ?? null);
  }, [show]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const v = validateCatalog(catalogJson);
      if (!v.ok || !v.catalog) {
        console.error("catalog:", v.errors.join("; "));
        if (alive) setBoot({ error: v.errors.join("; ") });
        return;
      }
      let storeRef: Store | null = null;
      const storage = await openStorage(() => storeRef?.markWriteFailed());
      const store = createStore({ getStorage: () => storage, now: nowFn });
      storeRef = store;
      if (!alive) return;
      const firstRunPending = !store.get().firstRunDone;
      // Due reminders: one in-app toast each on start, then they are taken off the list (ADR-010 decision 6).
      const due = dueReminders(v.catalog, store.get());
      if (due.length) store.update((s) => takeDueReminders(s, due));
      setState(store.get());
      store.subscribe((s) => { setState(s); if (store.takeStorageNotice()) announce(t("toast_storage_blocked_native")); });
      if (store.takeStorageNotice()) announce(t("toast_storage_blocked_native"));
      enqueue(dueReminderToasts(due));
      setBoot({ store, catalog: seriesCatalog(v.catalog)!, fullCatalog: v.catalog, firstRunPending });
    })();
    return () => { alive = false; };
  }, [announce, enqueue, attempt]);
  const retry = useCallback(() => { setBoot(null); setState(null); setAttempt((a) => a + 1); }, []);

  const layout = layoutClass(width);
  const value = useMemo<Ctx | null>(() => {
    if (!(boot && "store" in boot && state)) return null;
    const full = boot.fullCatalog;
    return {
      catalog: boot.catalog, fullCatalog: full, seriesCatalogOf: (id: string) => seriesCatalog(full, id),
      store: boot.store, state, sid: SID, view: seriesView(state, SID), now: nowFn,
      toast, announce, dismissToast, layout, firstRunPending: boot.firstRunPending,
    };
  }, [boot, state, toast, announce, dismissToast, layout]);
  if (boot && "error" in boot) return <>{fallback(boot.error, retry)}</>;
  if (!value) return <>{fallback(null, retry)}</>;
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
