/** Schedule a VoiceOver focus move for a sheet that just opened. Returns a cancel function (call on close/unmount).
 *  The delay lets the slide-in animation and the Modal mount finish; focusing earlier is ignored by iOS. */
export const SHEET_FOCUS_DELAY_MS = 450;
export function scheduleSheetFocus(visible: boolean, focus: () => void, delayMs: number = SHEET_FOCUS_DELAY_MS): () => void {
  if (!visible) return () => {};
  const id = setTimeout(() => { try { focus(); } catch { /* no screen reader / node gone */ } }, delayMs);
  return () => clearTimeout(id);
}
