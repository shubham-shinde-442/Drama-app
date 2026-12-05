// Reminder notification planner (W2-07, ADR-010 decision 6, spec 2.5 / Q2 / Q9). Pure: services/reminders.ts only runs the plan.
import type { CatalogV3 } from "./types";
import type { DeviceState } from "./device";
import { isEpisodeN, isSeriesId } from "./device";
import { allSeries, releaseTime } from "./catalog";
import { reminderRows } from "./library";
import { t } from "../data/copy";

type Cat = CatalogV3 | null | undefined;
/** Android channel id (created once, on the first schedule). */
export const REMINDER_CHANNEL = "reminders";
export const REMINDER_PREFIX = "rem:";
/** iOS keeps only the soonest 64 pending local notifications (Apple UNUserNotificationCenter docs; not re-verified here). */
export const MAX_SCHEDULED = 64;

export interface PlannedNotification { id: string; seriesId: string; n: number; at: number; title: string; body: string }
export interface RemindPlan { schedule: PlannedNotification[]; cancel: string[] }
/** A scheduled notification as the OS reports it; `at` null = unknown fire time (kept as is). */
export interface ScheduledRef { id: string; at: number | null }

const isObj = (x: unknown): x is Record<string, any> => x !== null && typeof x === "object" && !Array.isArray(x);
const isMs = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) >= 0;

export const reminderId = (seriesId: string, n: number): string => `${REMINDER_PREFIX}${seriesId}:${n}`;
/** `rem:<seriesId>:<n>` -> { seriesId, n }, anything else -> null. */
export function parseReminderId(id: unknown): { seriesId: string; n: number } | null {
  if (typeof id !== "string" || !id.startsWith(REMINDER_PREFIX)) return null;
  const rest = id.slice(REMINDER_PREFIX.length), i = rest.lastIndexOf(":");
  const seriesId = rest.slice(0, i), nStr = rest.slice(i + 1);
  if (i < 0 || !/^[1-9]\d{0,3}$/.test(nStr) || !isSeriesId(seriesId)) return null;
  const n = Number(nStr);
  return isEpisodeN(n) ? { seriesId, n } : null;
}

/** True when the device has a reminder for (seriesId, n). */
export const hasReminder = (s: DeviceState | null | undefined, seriesId: string, n: number): boolean =>
  !!s && Array.isArray(s.reminders) && s.reminders.some((r) => r && r.seriesId === seriesId && r.n === n);

/** Catalog release time (ms) of an episode, or null when undated / unknown (the value setReminder stores as `at`). */
export function releaseAt(catalog: Cat, seriesId: string, n: number): number | null {
  const sr = allSeries(catalog).find((x) => x.id === seriesId);
  const e = sr && Array.isArray(sr.episodes) ? sr.episodes.find((x) => x && x.n === n) : undefined;
  const at = e ? releaseTime(e.releaseDate) : NaN;
  return Number.isFinite(at) ? at : null;
}

/** Notification text: series title + "Episode {n} is out" (copy key toast_episode_out). */
export const notificationText = (seriesTitle: string, n: number): { title: string; body: string } =>
  ({ title: seriesTitle, body: t("toast_episode_out", { n }) });

/**
 * OS scheduled requests (getAllScheduledNotificationsAsync) -> refs. The fire time comes from content.data.at (written by us,
 * same on iOS and Android), else an Android date trigger's `value` / an input-shaped `date`; otherwise null.
 */
export function scheduledRefs(requests: unknown): ScheduledRef[] {
  if (!Array.isArray(requests)) return [];
  const out: ScheduledRef[] = [];
  for (const r of requests) {
    if (!isObj(r) || typeof r.identifier !== "string") continue;
    const data = isObj(r.content) && isObj(r.content.data) ? r.content.data : {};
    const tr = isObj(r.trigger) ? r.trigger : {};
    const date = tr.date instanceof Date ? tr.date.getTime() : tr.date;
    const at = isMs(data.at) ? data.at : isMs(tr.value) ? tr.value : isMs(date) ? date : null;
    out.push({ id: r.identifier, at });
  }
  return out;
}

/**
 * What to schedule and cancel so the OS matches the device reminders. Wanted = a reminder whose catalog episode has a release
 * date in the future and no video yet (past and undated never scheduled), soonest MAX_SCHEDULED. Cancel = every scheduled
 * `rem:*` id not wanted, or wanted at a different time (it is then cancelled and scheduled again). Ids already scheduled at
 * the wanted (or an unknown) time are left alone, so running the plan twice changes nothing. Other ids are never touched.
 * `canNotify` false (permission not granted): nothing is scheduled; cancels still apply.
 */
export function plan(state: DeviceState, catalog: Cat, now: number, scheduledIds: ReadonlyArray<string | ScheduledRef>, canNotify = true): RemindPlan {
  const wanted = new Map<string, PlannedNotification>();
  const rows = reminderRows(catalog, state)
    .filter((r) => r.releaseDate !== null && !r.released && isMs(r.at) && Number.isFinite(now) && r.at > now)
    .sort((a, b) => (a.at as number) - (b.at as number));
  for (const r of rows) {
    if (!canNotify || wanted.size >= MAX_SCHEDULED) break;
    const id = reminderId(r.seriesId, r.n);
    if (!wanted.has(id)) wanted.set(id, { id, seriesId: r.seriesId, n: r.n, at: r.at as number, ...notificationText(r.seriesTitle, r.n) });
  }
  const have = new Map<string, number | null>();
  for (const x of Array.isArray(scheduledIds) ? scheduledIds : []) {
    const ref = typeof x === "string" ? { id: x, at: null } : isObj(x) && typeof x.id === "string" ? { id: x.id, at: isMs(x.at) ? x.at : null } : null;
    if (ref && ref.id.startsWith(REMINDER_PREFIX) && !have.has(ref.id)) have.set(ref.id, ref.at);
  }
  const cancel: string[] = [];
  for (const [id, at] of have) {
    const w = wanted.get(id);
    if (!w || (at !== null && at !== w.at)) cancel.push(id);
  }
  const schedule = [...wanted.values()].filter((w) => !have.has(w.id) || cancel.includes(w.id));
  return { schedule, cancel };
}
