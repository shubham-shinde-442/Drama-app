// W2-40 N-MYLIST: pure helpers of the My List tab (spec 2.17; boards My-list, D-listempty, D-liked, D-history). No React.
// Every string comes from copy keys; selectors live in core/library.ts, writes in core/deviceActions.ts.
import type { DeviceState } from "../../core/device";
import type { FollowingRow, EpisodeRowBase, HistoryGroup, HistoryRow } from "../../core/library";
import { clearHistory, removeFromMyList, removeLike, restoreHistory, restoreLike, restoreMyList } from "../../core/deviceActions";
import { formatTime } from "../../core/time";
import { t } from "../../data/copy";

export type Segment = "following" | "liked" | "history";
export const SEGMENTS: readonly Segment[] = ["following", "liked", "history"];
const SEGMENT_KEYS: Record<Segment, string> = { following: "mylist_following", liked: "mylist_liked", history: "mylist_history" };
export const isSegment = (x: unknown): x is Segment => typeof x === "string" && (SEGMENTS as readonly string[]).includes(x);
/** SegmentTabs items: Following · Liked · History. */
export const segmentItems = (): { id: Segment; label: string }[] => SEGMENTS.map((id) => ({ id, label: t(SEGMENT_KEYS[id]) }));

/** Minutes EAST of UTC for historyGroups (local = UTC + offset). `date` is injectable for tests. */
export const tzOffsetMin = (date: Date = new Date()): number => -date.getTimezoneOffset();

/**
 * Header right action (spec 2.17): Following -> "Edit"/"Done" (only when there is something to edit), History -> "Clear history"
 * (only when there is history), Liked -> none.
 */
export type HeaderAction = { kind: "edit" | "done" | "clear"; label: string } | null;
export function headerAction(seg: Segment, count: number, editing: boolean): HeaderAction {
  if (seg === "following") {
    if (editing) return { kind: "done", label: t("mylist_done") };
    return count > 0 ? { kind: "edit", label: t("mylist_edit") } : null;
  }
  if (seg === "history" && count > 0) return { kind: "clear", label: t("history_clear") };
  return null;
}
/** Edit mode ends by itself when the Following list is empty (nothing left to remove). */
export const editingAfter = (editing: boolean, followingCount: number): boolean => editing && followingCount > 0;

/** Empty state per segment: h2 + optional line + "Browse series" (-> Home). */
export function emptyView(seg: Segment): { title: string; line: string | null; cta: string } {
  const title = seg === "following" ? t("mylist_empty_title") : seg === "liked" ? t("liked_empty_title") : t("history_empty_title");
  return { title, line: seg === "following" ? t("mylist_empty_line") : null, cta: t("browse_series") };
}

/** "Episode 2 · Say Your Side" (or "Episode 2" without a title). */
export const episodeText = (n: number, title: string | null | undefined): string =>
  (typeof title === "string" && title.trim() ? t("ep_label_title", { n, title }) : t("ep_label", { n }));

/** Following CTA (Home hero rule): continue -> "Continue Episode n", again -> "Watch again from Episode n", else "Play Episode n". */
export function ctaLabel(cta: FollowingRow["cta"]): string | null {
  if (!cta || !Number.isFinite(cta.n)) return null;
  if (cta.kind === "continue") return t("cta_continue_ep", { n: cta.n });
  if (cta.kind === "again") return t("home_cta_again_n", { n: cta.n });
  return t("cta_play_ep", { n: cta.n });
}

export interface FollowingView {
  seriesId: string; title: string; genre: string | null; poster: string | null;
  /** "EP 2 of 6 · 0:19 watched" — only when the CTA episode has a saved position. */
  progressText: string | null;
  /** 0..100 from real position / duration; null hides the bar. */
  percent: number | null;
  progressAria: string | null;
  cta: { n: number; label: string } | null;
  removeAria: string;
}
export function followingView(row: FollowingRow): FollowingView {
  const n = row.cta ? row.cta.n : null;
  const hasPos = n !== null && row.positionSec !== null && row.positionSec > 0;
  const label = ctaLabel(row.cta);
  return {
    seriesId: row.seriesId, title: row.title, genre: row.genre, poster: row.poster,
    progressText: hasPos ? t("mylist_row_progress", { n: n as number, total: row.total, time: formatTime(row.positionSec) }) : null,
    percent: hasPos ? row.percent : null,
    progressAria: hasPos && row.percent !== null ? t("player_progress_aria", { n: n as number }) : null,
    cta: n !== null && label ? { n, label } : null,
    removeAria: t("mylist_remove_aria", { series: row.title }),
  };
}

export interface LikedView { key: string; seriesId: string; n: number; label: string; seriesTitle: string; poster: string | null; unlikeAria: string }
export const likedView = (row: EpisodeRowBase): LikedView => ({
  key: `${row.seriesId}:${row.n}`, seriesId: row.seriesId, n: row.n, label: episodeText(row.n, row.title), seriesTitle: row.seriesTitle,
  poster: row.poster, unlikeAria: t("liked_unlike_aria", { n: row.n }),
});

export interface HistoryView {
  key: string; seriesId: string; n: number; label: string; poster: string | null; finished: boolean;
  /** "ROOM 12 · stopped at 0:19 of 1:09"; "Watched" when finished; the series title when the duration is unknown. */
  meta: string; percent: number | null; percentAria: string | null;
}
export function historyView(row: HistoryRow): HistoryView {
  const base = { key: `${row.seriesId}:${row.n}`, seriesId: row.seriesId, n: row.n, label: episodeText(row.n, row.title), poster: row.poster };
  if (row.finished) return { ...base, finished: true, meta: t("history_watched"), percent: null, percentAria: null };
  const known = row.duration !== null && row.duration > 0;
  return {
    ...base, finished: false,
    meta: known ? t("history_stopped", { series: row.seriesTitle, pos: formatTime(row.position), dur: formatTime(row.duration) }) : row.seriesTitle,
    percent: known ? row.percent : null,
    percentAria: known && row.percent !== null ? t("history_percent_aria", { p: row.percent }) : null,
  };
}

/** Day heading: "Today", "Yesterday", else the date ("December 3"), formatted for the group's own calendar day (UTC parse). */
export function groupLabel(g: Pick<HistoryGroup, "key" | "date">, locale = "en"): string {
  if (g.key === "today") return t("history_today");
  if (g.key === "yesterday") return t("history_yesterday");
  const ms = Date.parse(`${g.date}T00:00:00Z`);
  if (!Number.isFinite(ms)) return g.date;
  try { return new Date(ms).toLocaleDateString(locale, { month: "long", day: "numeric", timeZone: "UTC" }); } catch { return g.date; }
}

/** Width of a progress fill: "27%". Null/invalid -> "0%". */
export const barWidth = (percent: number | null | undefined): `${number}%` =>
  `${typeof percent === "number" && Number.isFinite(percent) ? Math.min(100, Math.max(0, Math.round(percent))) : 0}%`;

// ---------- remove + undo (spec 2.17: Undo MUST restore the item in place) ----------
export type Update = (s: DeviceState) => DeviceState;
export interface Removal { apply: Update; undo: Update; toast: string }
/** Remove a series from My List; Undo puts it back at the index it had. */
export function removeFollowing(s: DeviceState, seriesId: string): Removal {
  const index = Math.max(0, s.myList.indexOf(seriesId));
  return { apply: (x) => removeFromMyList(x, seriesId), undo: (x) => restoreMyList(x, seriesId, index), toast: t("toast_removed_mylist") };
}
/** Unlike an episode; Undo puts the like back at its index. */
export function removeLiked(s: DeviceState, seriesId: string, n: number): Removal {
  const index = Math.max(0, s.likes.findIndex((l) => l.seriesId === seriesId && l.n === n));
  return { apply: (x) => removeLike(x, seriesId, n), undo: (x) => restoreLike(x, seriesId, n, index), toast: t("toast_like_removed") };
}
/** Clear history at once (no confirm); Undo restores the snapshot (newer entries stay in front). */
export function clearAll(s: DeviceState): Removal {
  const prev = s.history.slice();
  return { apply: clearHistory, undo: (x) => restoreHistory(x, prev), toast: t("toast_history_cleared") };
}
export const undoLabel = (): string => t("toast_undo");

// ---------- scroll kept per segment ----------
export type ScrollMemo = Readonly<Record<Segment, number>>;
export const initialScroll = (): ScrollMemo => ({ following: 0, liked: 0, history: 0 });
/** Remember the offset of one segment (negative / invalid -> 0); the others are untouched. */
export const rememberScroll = (m: ScrollMemo, seg: Segment, y: number): ScrollMemo =>
  ({ ...m, [seg]: Number.isFinite(y) && y > 0 ? y : 0 });
