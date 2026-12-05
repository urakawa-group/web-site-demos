/**
 * Two helpers every layer uses, with no document in them, so an engine can
 * import them as well as a page.
 */
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** The short name of a species: "B" of "B, from A" or "B, static". The full name is its tooltip. */
export const shortName = name => String(name).split(',')[0];
/** A deep copy of plain data (settings, cases). */
export const clone = o => JSON.parse(JSON.stringify(o));
