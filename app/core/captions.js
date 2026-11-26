// Captions availability. The on/off preference lives in state.settings.captions (default true).
const isVtt = (c) => typeof c === "string" && c.endsWith(".vtt");

/** -> "unavailable" | "off" | "on". `trackFailed` = the .vtt failed to load/parse. */
export function captionsMode(episode, setting, trackFailed) {
  if (!episode || !isVtt(episode.captions) || trackFailed) return "unavailable";
  return setting === false ? "off" : "on";
}
/** URL of the VTT to fetch, or null (burned-in / none). */
export const episodeCaptionsSource = (episode) => (episode && isVtt(episode.captions) ? episode.captions : null);
