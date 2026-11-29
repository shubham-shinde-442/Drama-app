import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { createStore } from "../core/store";
import { validateCatalog } from "../core/catalog";
import type { AppState, Catalog } from "../core/types";
import { openStorage } from "../services/persist";
import catalogJson from "../data/catalog.json";
import { t } from "../data/copy";

type Store = ReturnType<typeof createStore>;
interface Ctx {
  catalog: Catalog;
  store: Store;
  state: AppState;
  now: () => number;
  toast: string;
  announce: (msg: string) => void;
}
const AppCtx = createContext<Ctx | null>(null);
export const useApp = (): Ctx => {
  const v = useContext(AppCtx);
  if (!v) throw new Error("AppProvider missing");
  return v;
};

const nowFn = () => Date.now();

export function AppProvider({ children, fallback }: { children: React.ReactNode; fallback: (err: string | null, retry: () => void) => React.ReactNode }) {
  const [boot, setBoot] = useState<{ store: Store; catalog: Catalog } | { error: string } | null>(null);
  const [state, setState] = useState<AppState | null>(null);
  const [toast, setToast] = useState("");
  const [attempt, setAttempt] = useState(0); // bumped by Retry: re-runs the boot effect (catalog validation + store open)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const announce = useCallback((msg: string) => {
    if (timer.current) clearTimeout(timer.current);
    setToast(msg);
    AccessibilityInfo.announceForAccessibility(msg);
    timer.current = setTimeout(() => setToast(""), 6000); // not shorter than 5 s (AC-43)
  }, []);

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
      setState(store.get());
      store.subscribe((s) => { setState(s); if (store.takeStorageNotice()) announce(t("toast_storage_blocked")); });
      if (store.takeStorageNotice()) announce(t("toast_storage_blocked"));
      setBoot({ store, catalog: v.catalog });
    })();
    return () => { alive = false; };
  }, [announce, attempt]);
  const retry = useCallback(() => { setBoot(null); setState(null); setAttempt((a) => a + 1); }, []);

  const value = useMemo<Ctx | null>(() => (boot && "store" in boot && state ? { catalog: boot.catalog, store: boot.store, state, now: nowFn, toast, announce } : null), [boot, state, toast, announce]);
  if (boot && "error" in boot) return <>{fallback(boot.error, retry)}</>;
  if (!value) return <>{fallback(null, retry)}</>;
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
