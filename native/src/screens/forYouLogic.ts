// For You (W2-34 N-FORYOU): PURE decisions for screens/ForYou.tsx. No React, no react-native.
// Spec 2.10 (feed, gesture alternatives, end card loop, rail without counts, Share hidden on native until an app URL exists: Q8).
// Items come from core/detail.ts feedItems; this file turns one item into what the screen draws and says.
import { allSeries } from "../core/catalog";
import { endCard, feedItems, seriesDetail, type Cta, type FeedItem } from "../core/detail";
import { seriesView, type DeviceState } from "../core/device";
import { shouldSave } from "../core/progress";
import type { CatalogV3 } from "../core/types";
import { t } from "../data/copy";

type Cat = CatalogV3 | null | undefined;

/** Swipe thresholds (pt, pt/ms): a release past either one moves the feed. */
export const SWIPE_MIN_DY = 60;
export const SWIPE_MIN_VY = 0.5;
/** A move claims the pan only once it is clearly vertical (so a horizontal edge-swipe zone keeps horizontal pans). */
export const PAN_CLAIM_DY = 12;

/** Native has no public app URL yet (Q8 DEFAULT): Share is hidden until one is configured. */
export const APP_URL: string | null = null;
export const showShare = (appUrl: string | null | undefined): boolean => typeof appUrl === "string" && appUrl.trim() !== "";

/** The feed, frozen per mount by the screen (so a save does not swap the item being watched). */
export const forYouItems = (catalog: Cat, state: DeviceState | null | undefined, now: number): FeedItem[] => feedItems(catalog, state, now);

/** Index clamped into [0, len-1]; 0 for an empty feed. */
export const clampIndex = (i: number, len: number): number => (len <= 0 || !Number.isFinite(i) ? 0 : Math.min(Math.max(Math.trunc(i), 0), len - 1));

/** Next item wraps past the last (end card -> first, spec 2.10); Previous stops at the first. */
export function stepIndex(i: number, dir: "next" | "prev", len: number): number {
  if (len <= 0) return 0;
  const cur = clampIndex(i, len);
  if (dir === "next") return cur + 1 >= len ? 0 : cur + 1;
  return Math.max(cur - 1, 0);
}

/** Pan responder claim rule: vertical and dominant (|dy| > 2|dx|). Horizontal and diagonal moves are left to others. */
export function claimsVerticalPan(g: { dx: number; dy: number }): boolean {
  return Math.abs(g.dy) > PAN_CLAIM_DY && Math.abs(g.dy) > 2 * Math.abs(g.dx);
}

/** Release -> direction: swipe up = next, swipe down = previous, else null. */
export function swipeDirection(g: { dx: number; dy: number; vy: number }): "next" | "prev" | null {
  if (Math.abs(g.dy) <= 2 * Math.abs(g.dx)) return null;
  if (g.dy <= -SWIPE_MIN_DY || (g.dy < 0 && g.vy <= -SWIPE_MIN_VY)) return "next";
  if (g.dy >= SWIPE_MIN_DY || (g.dy > 0 && g.vy >= SWIPE_MIN_VY)) return "prev";
  return null;
}

/** Screen-reader custom actions (WCAG 2.5.7 alternative to the swipe). */
export const A11Y_ACTIONS = ["next", "prev"] as const;
export type A11yActionName = (typeof A11Y_ACTIONS)[number];
export const a11yActions = (): { name: A11yActionName; label: string }[] => [
  { name: "next", label: t("foryou_next_aria") },
  { name: "prev", label: t("foryou_prev_aria") },
];
export const actionDirection = (name: string): "next" | "prev" | null => (name === "next" || name === "prev" ? name : null);

/** Video plays only while the tab shows, no sheet covers it and the app is in the foreground. */
export const shouldPlay = (o: { sheetOpen: boolean; appActive: boolean; isEnd: boolean }): boolean => !o.sheetOpen && o.appActive && !o.isEnd;

/** 5 s save cadence (same rule as the Player: core/progress shouldSave), forced on pause / leave. */
export const saveDue = (lastSavedAt: number, now: number, force = false): boolean => shouldSave({ lastSavedAt, now, force });

/** Pill text (spec 2.10): "Watch from Episode N"; with progress it follows the hero CTA rule (DEFAULT). */
export function pillLabel(cta: Cta, itemN: number): { label: string; n: number } {
  if (cta && cta.kind === "continue") return { label: t("cta_continue_ep", { n: cta.n }), n: cta.n };
  if (cta && cta.kind === "again") return { label: t("home_cta_again_n", { n: cta.n }), n: cta.n };
  const n = cta ? cta.n : itemN;
  return { label: t("foryou_watch_from", { n }), n };
}

export interface EpisodeItemView {
  kind: "episode"; seriesId: string; n: number; video: string | null; poster: string | null; seriesPoster: string | null;
  title: string; tagline: string | null;
  /** Meta pieces drawn with a dot between them: genre, "Episode 3 · The Key". */
  meta: string[];
  liked: boolean; onList: boolean; pill: { label: string; n: number };
  /** Spoken name of the video area ("ROOM 12, Episode 3 · The Key"). */
  label: string;
}
export interface EndItemView {
  kind: "end"; seriesId: string; n: number; title: string; heading: string; body: string; ai: string;
  again: { label: string; n: number } | null;
}
export type ItemView = EpisodeItemView | EndItemView;

/** What one feed item draws, or null for an unknown series / episode. */
export function itemView(catalog: Cat, state: DeviceState | null | undefined, now: number, item: FeedItem | null | undefined): ItemView | null {
  if (!item) return null;
  const s = allSeries(catalog).find((x) => x.id === item.seriesId);
  const d = seriesDetail(catalog, state, now, item.seriesId);
  if (!s || !d) return null;
  if (item.kind === "end") {
    const e = endCard(catalog, state, now, item.seriesId, item.n);
    const againN = e?.againN ?? null;
    return {
      kind: "end", seriesId: s.id, n: item.n, title: s.title, heading: t("end_title"), body: t("end_body"), ai: t("end_ai_line"),
      again: againN === null ? null : { label: t("home_cta_again_n", { n: againN }), n: againN },
    };
  }
  const ep = (s.episodes || []).find((x) => x.n === item.n);
  if (!ep) return null;
  const v = state ? seriesView(state, s.id) : { likes: [] as number[], myList: false };
  const epLine = ep.title ? t("ep_label_title", { n: ep.n, title: ep.title }) : t("ep_label", { n: ep.n });
  const meta = [...(d.meta.genre ? [d.meta.genre] : []), epLine];
  return {
    kind: "episode", seriesId: s.id, n: ep.n, video: ep.video || null, poster: ep.poster || null, seriesPoster: s.poster || ep.poster || null,
    title: s.title, tagline: d.tagline, meta, liked: v.likes.includes(ep.n), onList: v.myList,
    pill: pillLabel(d.cta, ep.n), label: [s.title, ...meta].join(", "),
  };
}

/** Announcement after a rail toggle (same keys as the Player rail). */
export const likeAnnouncement = (nowLiked: boolean, n: number): string => t(nowLiked ? "player_rail_liked" : "player_rail_unliked", { n });
export const listAnnouncement = (nowOn: boolean): string => t(nowOn ? "player_rail_added" : "player_rail_removed");
/** Mute button text (it is also the spoken name). */
export const muteLabel = (muted: boolean): string => t(muted ? "player_unmute" : "player_mute");
