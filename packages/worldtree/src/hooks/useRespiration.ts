/**
 * Respiration formula harvested from MasterWorldTreeDeck.
 * Returns a scale factor [0.97, 1.03] for a calm "breathing" glyph.
 * Pure function — no timers; caller drives it (CSS animation or RAF in host).
 */
export function respirationScale(phase: number): number {
  // phase in radians
  return 1 + 0.03 * Math.sin(phase);
}
