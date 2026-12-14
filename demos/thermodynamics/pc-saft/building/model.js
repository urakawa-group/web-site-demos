/**
 * PC-SAFT · Building the Model, without the page: the settings, the cases with
 * their texts, and solve(). No drawing and no document in here, so
 * tests/claims.mjs can run every case and check what its text says.
 *
 * Settings:
 *   hs, chain, disp, assoc, quad, dip   which terms are on (fluid.js: what each needs)
 *   m, sigma, eps, kappa, epsAB, Q, mu   the molecule (pcsaft.js); without the chain term m is 1, one sphere
 *   nD, nA, nS   its association sites: donors, acceptors, and sites that bond with their like (pcsaft.js: SCHEMES)
 *   T, p     the state, K and bar: panels 2, 3, the isotherm, the values on the right
 *   view2    'lj' | 'eq1' | 'u' | 'd': the pair potential in three steps (Lennard-Jones, eq 1, PC-SAFT), or how d(T) comes from it
 *   view3    'a' | 'Z', and add3 'each' | 'sum': every term by itself, or added up one after the other
 *   view4    'envelope' | 'isotherm'
 */
import { termsOf, termsFrom, newestOf, subOf, envelope, isotherm, contributions, boilingAt, stateAt, vaporisation, virial } from '../fluid.js';
import { substance } from '../parameters.js';

const pick = (id, ...keys) => Object.fromEntries(keys.map(k => [k, substance(id)[k] ?? 0]));
export const MOLECULE = ['m', 'sigma', 'eps', 'kappa', 'epsAB', 'Q', 'mu'];
const methanol = pick('methanol', ...MOLECULE), co2 = pick('co2', ...MOLECULE), acetone = pick('acetone', ...MOLECULE);
// water with four sites: the 4C set of Tsochantaris et al. 2020, as on Pure Substances
const W4 = substance('water', 'tsochantaris'), water4C = { ...Object.fromEntries(MOLECULE.map(k => [k, W4[k] ?? 0])), nD: 2, nA: 2, nS: 0 };
export const base = { ...termsOf(4), ...methanol, nD: 1, nA: 1, nS: 0, T: 300, p: 1, view2: 'u', view3: 'a', add3: 'each', view4: 'envelope' };
const cs = o => ({ ...base, ...o });

export const CASES = [
  {
    id: 'ideal', title: 'The Ideal Gas', s: cs({ ...termsOf(0), T: 400, view3: 'Z', view4: 'isotherm' }),
    text: `<p>Methanol with no residual term at all: molecules as points that never meet. <i>Z</i> = 1 at every density and the pressure rises in a straight line, <i>p</i> = <i>ρkT</i>.</p><p>There is no liquid at any temperature, so panel 4 has no envelope. Every term that follows is a correction to this line.</p>`,
  },
  {
    id: 'spheres', title: 'Hard Spheres, d(T)', s: cs({ ...termsOf(1), T: 400, view3: 'Z', view4: 'isotherm' }),
    text: `<p>Methanol as one hard sphere: only <i>σ</i> counts, and <i>ε</i> through <i>d</i>(<i>T</i>); the number of segments enters with the chain. The repulsion of <i>u</i>(<i>r</i>) is soft, a hard core with a soft shell; the model replaces it by a hard sphere whose diameter <i>d</i>(<i>T</i>) shrinks with <i>T</i> [@gs2001, Eqs. 2 and 3, p. 1245]. Repulsion only: at a packing fraction of 0.3, <i>Z</i> is already 4.0, and it diverges as the spheres fill space.</p><p>Repulsion alone gives no liquid. Raise <i>T</i>: <i>d</i> shrinks a little (panel 2), so the same density packs less.</p>`,
  },
  {
    id: 'chains', title: 'Spheres into Chains', s: cs({ ...termsOf(2), T: 400, view3: 'Z', view4: 'isotherm' }),
    text: `<p>The sphere becomes a chain of <i>m</i> = 1.53 segments. At a packing fraction of 0.3, <i>Z</i> rises from 4.0 to 5.0: each molecule now brings 1.53 spheres, which unbonded would give 5.5, and the bonds take part of that back. The chain term is negative and grows with <i>m</i>; try <i>m</i> = 4.</p><p>Still no liquid: nothing pulls the chains together.</p>`,
  },
  {
    id: 'dispersion', title: 'Dispersion: A Liquid Appears', s: cs({ ...termsOf(3), T: 250, view4: 'envelope' }),
    text: `<p>Attraction between segments, a well of depth <i>ε</i>. The isotherm gets a loop below the critical point, and vapour and liquid coexist (panel 4).</p><p>With dispersion only, methanol would be critical at 297 K: at 25 °C it could not be liquefied, however high the pressure. Larger <i>ε</i> or <i>m</i> lifts the envelope.</p>`,
  },
  {
    id: 'association', title: 'Hydrogen Bonds', s: cs({ ...termsOf(4), T: 300, view4: 'envelope' }),
    text: `<p>Two sites per molecule, a donor and an acceptor (2B). The critical temperature jumps from 297 K (dashed, without the bonds) to 532 K, and the model boils at 338 K under one atmosphere.</p><p>At 300 K only 3 % of the sites in the liquid are free, against 92 % in the vapour. The bonds hold the liquid together, which dispersion of this strength cannot.</p>`,
  },
  {
    id: 'water', title: 'Water with Four Sites', s: cs({ ...termsOf(4), ...water4C, T: 300, view4: 'envelope' }),
    text: `<p>Water with two donor and two acceptor sites, the bonding type 4C [@hr1990, Table VIII, p. 2291], and the parameters of Tsochantaris et al. 2020 [@roosta, Table 2, p. 4]. The model boils at 373 K under one atmosphere and is critical at 702 K. At 300 K, 7 % of the sites in the liquid are free.</p><p>Set the bonding type to 2B with the same parameters: the critical temperature falls to 458 K and the boiling temperature to 261 K. The parameters were fitted for 4C; another type needs its own fit.</p>`,
  },
  {
    id: 'quadrupole', title: 'A Quadrupole', s: cs({ ...termsOf(3), quad: true, ...co2, T: 250, view4: 'envelope' }),
    text: `<p>Carbon dioxide, with parameters fitted together with its quadrupole moment. Switched off (dashed), the same <i>m</i>, <i>σ</i> and <i>ε</i> give a critical point at 256 K; with it, 305 K.</p><p>Without the term, a fit can still reach the data with other parameters: the Pure Substances page has CO₂ both ways.</p>`,
  },
  {
    id: 'dipole', title: 'A Dipole', s: cs({ ...termsOf(3), dip: true, ...acetone, T: 400, view4: 'envelope' }),
    text: `<p>Acetone, with a dipole moment of 2.88 D. Without the dipole term (dashed), the same <i>m</i>, <i>σ</i> and <i>ε</i> give a critical point at 487 K; with it, 522 K. The model then boils at 329 K under one atmosphere.</p><p>Dimethyl ether, at 1.3 D, gains only 5 K: the leading term grows with <i>μ</i> to the fourth power [@gv2006, Eq. 8, p. 1196].</p>`,
  },
];

/** Envelopes depend on the molecule and the terms only, not on T: pass a Map to keep them between calls. */
export function solve(st, cache = new Map()) {
  const terms = termsFrom(st), newest = newestOf(terms);
  // without the chain term a molecule is one hard sphere: m enters with the chain
  const molecule = subOf(st), subFor = ts => (ts.chain ? molecule : { ...molecule, m: 1 }), sub = subFor(terms);
  // the reference: the same model without its newest term; the two polar terms count as one step, so with both
  // on the reference has neither
  const polar = (newest === 'quad' || newest === 'dip') && terms.quad && terms.dip;
  const prev = newest ? { ...terms, [newest]: false, ...(polar ? { quad: false, dip: false } : {}) } : null;
  const env = ts => {
    const key = JSON.stringify([subFor(ts), ts]);
    if (!cache.has(key)) cache.set(key, envelope(subFor(ts), ts));
    return cache.get(key);
  };
  const E = env(terms), G = prev ? env(prev) : null;
  const iso = isotherm(sub, st.T, terms), ghostIso = prev ? isotherm(subFor(prev), st.T, prev) : null;
  return {
    sub, terms, newest, without: polar ? ['quad', 'dip'] : newest ? [newest] : [], env: E, ghost: G, iso, ghostIso, sat: iso.sat,
    con: contributions(sub, st.T, terms, 0.74),
    boil: E ? boilingAt(sub, terms, E.crit) : null,
    state: stateAt(sub, st.T, st.p, terms, E?.crit), dhvap: vaporisation(sub, st.T, iso.sat, terms), B: virial(sub, st.T, terms),
  };
}
