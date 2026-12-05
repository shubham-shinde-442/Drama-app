// expo-notifications adapter for episode reminders (W2-07, ADR-010 decision 6). No decisions here: core/remindPlan.ts plans.
// API checked against node_modules/expo-notifications/build/*.d.ts (~58.1.11): scheduleNotificationAsync({identifier, content,
// trigger: {type: DATE, date, channelId}}), getAllScheduledNotificationsAsync, cancelScheduledNotificationAsync(identifier),
// setNotificationChannelAsync(id, {name, importance}), getPermissionsAsync / requestPermissionsAsync.
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { CatalogV3 } from "../core/types";
import type { DeviceState } from "../core/device";
import { plan, reminderId, scheduledRefs, REMINDER_CHANNEL } from "../core/remindPlan";
import type { PlannedNotification } from "../core/remindPlan";
import { t } from "../data/copy";

let channel: Promise<unknown> | null = null;
/** Android channel `reminders`, created once per app run (setNotificationChannelAsync is a no-op elsewhere). */
const ensureChannel = (): Promise<unknown> =>
  (channel ??= Platform.OS === "android"
    ? Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, { name: t("me_reminders"), importance: Notifications.AndroidImportance.DEFAULT })
    : Promise.resolve(null));

/** Current permission, never prompts (app start, reconcile). */
export const hasPermission = async (): Promise<boolean> => (await Notifications.getPermissionsAsync()).granted;
/** Called only from a Remind-me tap: prompts when the OS still can; returns whether notifications are allowed. */
export async function askPermission(): Promise<boolean> {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted || !cur.canAskAgain) return cur.granted;
  return (await Notifications.requestPermissionsAsync()).granted;
}

const schedule = async (p: PlannedNotification): Promise<void> => {
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    identifier: p.id,
    content: { title: p.title, body: p.body, data: { at: p.at, seriesId: p.seriesId, n: p.n } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at, channelId: REMINDER_CHANNEL },
  });
};
export const cancel = (seriesId: string, n: number): Promise<void> => Notifications.cancelScheduledNotificationAsync(reminderId(seriesId, n));

let queue: Promise<void> = Promise.resolve();
/** Makes the OS match the device reminders (cancels first, then schedules). Runs one at a time; errors are logged, never thrown. */
export function reconcile(state: DeviceState, catalog: CatalogV3 | null | undefined, now: number): Promise<void> {
  queue = queue.then(async () => {
    try {
      const [granted, scheduled] = await Promise.all([hasPermission(), Notifications.getAllScheduledNotificationsAsync()]);
      const p = plan(state, catalog, now, scheduledRefs(scheduled), granted);
      for (const id of p.cancel) await Notifications.cancelScheduledNotificationAsync(id);
      for (const n of p.schedule) await schedule(n);
    } catch (e) {
      console.error("reminders.reconcile:", e);
    }
  });
  return queue;
}
