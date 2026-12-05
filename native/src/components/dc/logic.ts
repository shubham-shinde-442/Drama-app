// Design-canvas kit logic (W2-05): PURE helpers only (no React, no react-native), tested in __tests__/dcKit.test.ts.
// Mirrors the web kit's naming rules (app/ui/kit.js tagText, posterCard name, tileName). Built-in names are copy KEYS
// resolved through t(), never English literals; every other label comes from the caller.
import { t } from "../../data/copy";
import { focusRing } from "../../theme/tokens";

// ---- corner tags and the AI chip ----
export type CornerTag = "hot" | "new" | "newEpisode" | "soon";
export const TAG_KEYS: Record<CornerTag | "ai", string> = { hot: "tag_hot", new: "tag_new", newEpisode: "tag_new_episode", soon: "tile_soon", ai: "tag_ai" };
export const isCornerTag = (k: unknown): k is CornerTag => typeof k === "string" && k !== "ai" && Object.prototype.hasOwnProperty.call(TAG_KEYS, k);
/** Visible text of a corner tag (also used in accessible names). Unknown kind -> "". */
export const tagText = (kind: string | null | undefined): string => (isCornerTag(kind) ? t(TAG_KEYS[kind]) : "");
/** AI chip text: "AI" on poster cards (sm), "AI-generated" on large surfaces (lg). */
export const aiChipText = (size: "sm" | "lg" = "sm"): string => t(size === "lg" ? "ai_badge" : "tag_ai");

// ---- poster card ----
/** Whole card is one link named "Title" or "Title, Hot" (spec 2 shared rules). */
export function posterName(title: string, tag?: string | null): string {
  const tg = tagText(tag);
  return tg ? `${title}, ${tg}` : title;
}

// ---- episode tiles ----
export type TileStatus = "watched" | "inprogress" | "soon" | "playing";
export type TileData = { n: number; title?: string; status?: TileStatus | null };
export const TILE_KEYS: Record<TileStatus, string> = { watched: "tile_watched_aria", inprogress: "tile_inprogress_aria", soon: "tile_soon_aria", playing: "tile_playing_aria" };
/** The tile's visual state; unknown statuses fall back to "default". */
export const tileState = (tile: TileData): TileStatus | "default" =>
  tile.status && Object.prototype.hasOwnProperty.call(TILE_KEYS, tile.status) ? tile.status : "default";
/** Tile name says the state in words: "Episode 4, coming soon" (H-a11y). */
export function tileName(tile: TileData): string {
  const st = tileState(tile);
  return t(st === "default" ? "tile_aria" : TILE_KEYS[st], { n: tile.n, title: tile.title || "" });
}

// ---- shelves and text size ----
/** Width (pt) where the tablet layout starts (spec section 4: phone < 768). */
export const TABLET_MIN_WIDTH = 768;
/** Font scale treated as accessibility text size AX3 / 200 % (iOS AX3 is about 2.35, Android 200 % is 2.0; AX2 ~1.94 stays 3-up). */
export const AX3_FONT_SCALE = 2;
export const isAccessibilityTextSize = (fontScale: number): boolean => Number.isFinite(fontScale) && fontScale >= AX3_FONT_SCALE;
/** Poster cards per shelf screen width: 3 phone, 4 tablet, 2 at AX3 (spec 2 shared rules, section 4 acceptance). */
export function shelfColumns(width: number, fontScale = 1): 2 | 3 | 4 {
  if (isAccessibilityTextSize(fontScale)) return 2;
  return Number.isFinite(width) && width >= TABLET_MIN_WIDTH ? 4 : 3;
}
/** Page gutter and card gap (spec 2.24). */
export const PAGE_GUTTER = 16;
export const CARD_GAP = 10;
/** Card width so `cols` cards fill the row: 393 wide, 3-up -> 113 (spec 2.24: 113 x 170). Never below 44. */
export function posterCardWidth(width: number, cols: number, gutter = PAGE_GUTTER, gap = CARD_GAP): number {
  const n = Math.max(1, Math.floor(cols) || 1);
  const w = Number.isFinite(width) ? width : 0;
  return Math.max(44, Math.floor((w - 2 * gutter - gap * (n - 1)) / n));
}
/** 2:3 poster height for a card width. */
export const posterHeight = (cardWidth: number): number => Math.round((cardWidth * 3) / 2);

// ---- tabs ----
/** Index of the current item; an unknown id selects the first item (same as the web segmentTabs). -1 when empty. */
export function selectedIndex(items: readonly { id: string }[], current: string | null | undefined): number {
  if (!items.length) return -1;
  const i = items.findIndex((it) => it.id === current);
  return i < 0 ? 0 : i;
}

// ---- skeleton ----
export type SkeletonKind = "hero" | "shelf" | "row" | "text";
/** Number of grey blocks per skeleton kind (web kit: shelf 3, text 2, else 1). */
export const skeletonBlocks = (kind: string): number => ({ shelf: 3, row: 1, hero: 1, text: 2 } as Record<string, number>)[kind] || 1;

// ---- shared visual rules (data only) ----
/** Focus ring (spec 2: 3 px #8fd0ff, 2 px offset): an absolutely positioned outline around a control of corner `radius`. */
export const FOCUS_COLOR: string = focusRing.color;
export const FOCUS_WIDTH: number = focusRing.width;
export const FOCUS_OFFSET: number = focusRing.offset;
export function focusRingOverlay(radius: number): { position: "absolute"; top: number; left: number; right: number; bottom: number; borderWidth: number; borderColor: string; borderRadius: number } {
  const o = -(FOCUS_WIDTH + FOCUS_OFFSET);
  return { position: "absolute", top: o, left: o, right: o, bottom: o, borderWidth: FOCUS_WIDTH, borderColor: FOCUS_COLOR, borderRadius: Math.max(0, radius) + FOCUS_WIDTH + FOCUS_OFFSET };
}
/** Press scale only when Reduce Motion is off (spec 2: card press = darker fill only under Reduce Motion). */
export const pressScale = (pressed: boolean, reduceMotion: boolean): number => (pressed && !reduceMotion ? 0.97 : 1);
