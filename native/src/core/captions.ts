import type { Episode } from "./types";
// Captions availability. The on/off preference lives in state.settings.captions (default true).
const isVtt = (c: unknown): c is string => typeof c === "string" && c.endsWith(".vtt");

/** -> "unavailable" | "off" | "on". `trackFailed` = the .vtt failed to load/parse. */
export function captionsMode(episode: Episode | null | undefined, setting: boolean | undefined, trackFailed?: boolean): "unavailable" | "off" | "on" {
  if (!episode || !isVtt(episode.captions) || trackFailed) return "unavailable";
  return setting === false ? "off" : "on";
}
/** URL of the VTT to fetch, or null (burned-in / none). */
export const episodeCaptionsSource = (episode: Episode | null | undefined): string | null => (episode && isVtt(episode.captions) ? episode.captions : null);
