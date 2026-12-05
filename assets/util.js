/**
 * Two helpers every layer uses, with no document in them, so an engine can
 * import them as well as a page.
 */
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** The short name of a species: "B" of "B, from A" or "B, static". The full name is its tooltip. */
export const shortName = name => String(name).split(',')[0];
/** A name as plain text: without the characters that could make it markup, and no longer than a name needs to be. */
export const plainName = s => String(s).replace(/[<>&"'`]/g, '').slice(0, 40);
/**
 * A value from outside, fitted to the shape of a trusted one: every number stays a number, every switch a switch,
 * every string becomes a plain name, and what the trusted value does not have is dropped.
 */
export function shapedLike(base, v) {
  if (Array.isArray(base)) return Array.isArray(v) ? base.map((b, i) => (i in v ? shapedLike(b, v[i]) : b)) : base;
  if (base && typeof base === 'object') return v && typeof v === 'object' ? Object.fromEntries(Object.keys(base).map(k => [k, k in v ? shapedLike(base[k], v[k]) : base[k]])) : base;
  if (typeof base === 'number') return typeof v === 'number' && Number.isFinite(v) ? v : base;
  if (typeof base === 'boolean') return typeof v === 'boolean' ? v : base;
  return typeof v === 'string' ? plainName(v) : base;
}
/** A deep copy of plain data (settings, cases). */
export const clone = o => JSON.parse(JSON.stringify(o));
