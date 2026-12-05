// Remind-me toggle + OS sync for episode reminders (W2-07, ADR-010 decision 6, spec 2.5 / Q2 / Q9).
import { useCallback, useEffect } from "react";
import { useApp } from "./AppContext";
import { removeReminder, setReminder } from "../core/deviceActions";
import { hasReminder, releaseAt } from "../core/remindPlan";
import { askPermission, reconcile } from "../services/reminders";
import { t } from "../data/copy";

export interface ReminderToggle { on: boolean; toggle: () => Promise<void>; label: string; a11yLabel: string }

/**
 * One episode's Remind-me button. On: saves the reminder (release date from the catalog, null when undated), asks notification
 * permission (the only place that prompts), then syncs. Off: removes it; the sync cancels its notification.
 */
export function useReminderToggle(seriesId: string, n: number): ReminderToggle {
  const { state, store, fullCatalog, now } = useApp();
  const on = hasReminder(state, seriesId, n);
  const toggle = useCallback(async () => {
    if (hasReminder(store.get(), seriesId, n)) {
      store.update((s) => removeReminder(s, seriesId, n));
    } else {
      store.update((s) => setReminder(s, seriesId, n, releaseAt(fullCatalog, seriesId, n), now()));
      try { await askPermission(); } catch (e) { console.error("reminders.permission:", e); }
    }
    await reconcile(store.get(), fullCatalog, now());
  }, [store, fullCatalog, now, seriesId, n]);
  return {
    on,
    toggle,
    label: t(on ? "remind_set" : "remind_me"),
    a11yLabel: t(on ? "remind_set_aria" : "remind_me_aria", { n }),
  };
}

/**
 * Mount once under AppProvider: on start and whenever the reminders change (toggle, Settings remove, Reset, takeDueReminders)
 * the OS schedule is reconciled with the device state. Never prompts.
 */
export function useReminderSync(): void {
  const { state, fullCatalog, now } = useApp();
  useEffect(() => { void reconcile(state, fullCatalog, now()); }, [state.reminders, fullCatalog]); // eslint-disable-line react-hooks/exhaustive-deps
}
