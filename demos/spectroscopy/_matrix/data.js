/**
 * The settings of the mock data that the matrix topics share (Rank, MCR-ALS):
 * the base values, how a case is built from them, names and colours of the
 * species, and how numbers are written. The data themselves: mixture.js.
 */
import { C } from '../../../assets/tokens.js';
import { NPTS, sourceOf } from './mixture.js';

export const $ = id => document.getElementById(id);
export const clone = o => JSON.parse(JSON.stringify(o));
export const M = NPTS;

export const SOURCES = {
  ch29: {
    key: 'Wachs.SpringerHandbookAdvanced.2023',
    chapter: 'A. R. Passos, C. La Fontaine, A. Rochet and V. Briois, “Case Studies: Time-Resolved X-Ray Absorption Spectroscopy (XAS)”, Ch. 29, pp. 625–658',
    short: 'Passos et al. (Briois), Springer Handbook of Advanced Catalyst Characterization 2023, Ch. 29',
  },
  dejuan: { key: 'DeJuan.MultivariateCurveResolution.2014', lead: 'Tauler' },
  golshan: { key: 'Golshan.ResolutionRotationalAmbiguity.2011', lead: 'Maeder' },
  maeder: { key: 'Maeder.EvolvingFactorAnalysis.1988' },
};

/* ---------------------------------------------------------------------------
   The data settings, the same on every page:
   { axis, species: [{ key, label, on, c, w, h, shift, src, k, c0 }] × 4,
     q, noise, drift }   (see mixture.js: src is where a species comes from)
   A page adds its own keys (n, prep, views, …) on top.
   --------------------------------------------------------------------------- */
export const DATA_KEYS = ['axis', 'species', 'q', 'noise', 'drift'];
const SP = (key, label, on, c, w, h, src, k, c0) => ({ key, label, on, c, w, h, shift: 0, src, k, c0 });
export const DATA_BASE = {
  axis: 'ir',
  species: [
    SP('A', 'A', true, 1650, 50, 0.6, 'start', 0.05, 1), SP('B', 'B', true, 1500, 60, 0.5, 'from:A', 0.08, 0),
    SP('C', 'C', true, 1350, 50, 0.7, 'from:B', 0.04, 0), SP('D', 'D', false, 1580, 40, 0.4, 'as:C', 0.05, 0),
  ],
  q: 60, noise: 0, drift: 0,
};
/**
 * A case's settings: the page's base, some values changed, some species
 * changed. k1 and k2 are short for the rates of B (from A) and C (from B).
 */
export function caseOf(base, o = {}, f = {}) {
  const { k1, k2, ...rest } = o, g = { ...f };
  if (k1 != null) g.B = { k: k1, ...(g.B ?? {}) };
  if (k2 != null) g.C = { k: k2, ...(g.C ?? {}) };
  return { ...base, ...rest, species: base.species.map(s => ({ ...s, ...(g[s.key] ?? {}) })) };
}
/**
 * The name shown for species i: the name the reader gave it, plus where it
 * comes from, read from the card so it never goes stale ("B, from A",
 * "D, as C", "D, ramp"; nothing added for one there at the start).
 */
export function nameOf(st, i) {
  const s = st.species[i], { kind, of } = sourceOf(st, i), o = of >= 0 ? st.species[of].key : '';
  const tail = kind === 'from' ? `, from ${o}` : kind === 'as' ? `, as ${o}` : kind === 'ramp' ? ', ramp' : '';
  return `${s.label}${tail}`;
}
/** "A → B → C, D as C": the scheme the cards set, for a folded group. */
export function schemeOf(st) {
  const on = st.species.filter(s => s.on).map(s => s.key), parts = [];
  st.species.forEach((s, i) => {
    const { kind, of } = sourceOf(st, i), o = of >= 0 ? st.species[of].key : '';
    if (kind === 'from') parts.push(`${o} → ${s.key}`);
    else if (kind === 'as') parts.push(`${s.key} as ${o}`);
    else if (kind === 'ramp') parts.push(`${s.key} ramp`);
  });
  return `${on.join(' ') || 'none on'}${parts.length ? ` · ${parts.join(', ')}` : ''}`;
}
/** The same species on the XAS axis, used by the XAS cases: edges 3 eV apart. */
export const XAS_SPECIES = { A: { c: 0, w: 8, h: 0.6 }, B: { c: 3, w: 8, h: 0.3 }, C: { c: 6, w: 8, h: 0.9 }, D: { c: 10, w: 8, h: 0.4 } };

export const COLOR = { A: C['data-a'], B: C['data-b'], C: C['data-c'], D: C['data-d'] };
export const FIRST_LAST = C['ink-900'];
export const KEPT = C['ink-700'], DROPPED = C['data-static'], CUT = C['data-highlight'], LEVEL = C['ink-300'];

export const fmtS = v => (v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(2) : v >= 1e-3 ? v.toFixed(3) : v.toExponential(1));
export const fmtPct = v => (v < 0.001 ? '< 0.001' : v.toPrecision(3));
