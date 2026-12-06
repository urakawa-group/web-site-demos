/**
 * PC-SAFT · Pure Substances, without the page: the settings, the cases with
 * their texts, and solve(). No drawing and no document in here, so
 * tests/claims.mjs can run every case and check what its text says.
 *
 * Settings:
 *   sub          the substance (parameters.js), with its published parameters
 *   fm, fs, fe   factors on m, σ and ε/k; 1 is the published value
 *   T            the temperature of the isotherm and of the line in panels 2 and 3, K
 */
import { envelope, isotherm, boilingAt, termsOf, TERMS } from '../fluid.js';
import { substance } from '../parameters.js';

export const base = { sub: 'argon', fm: 1, fs: 1, fe: 1, T: 120 };
const ALL = termsOf(TERMS.length);
const cs = o => ({ ...base, ...o });

export const CASES = [
  {
    id: 'argon', title: 'Argon: One Sphere', s: cs({ sub: 'argon', T: 120 }),
    text: `<p>A single atom, and the simplest fit: <i>m</i> = 0.93, a little less than one sphere. Only hard spheres and dispersion act. The model puts the critical point at 151 K and 49 bar.</p><p>Change the factor on <i>ε</i>: the whole envelope stretches in temperature and nothing else changes.</p>`,
  },
  {
    id: 'nitrogen', title: 'Nitrogen: A Small Quadrupole', s: cs({ sub: 'nitrogen', T: 100 }),
    text: `<p>Two atoms, <i>m</i> = 1.15, and a quadrupole moment of 1.43 DÅ. The model's critical point is 127 K and 35 bar, and it boils at 77 K under one atmosphere.</p><p>The quadrupole is weak here: compare the size of the molecule with carbon dioxide.</p>`,
  },
  {
    id: 'co2', title: 'Carbon Dioxide with Its Quadrupole', s: cs({ sub: 'co2', T: 250 }),
    text: `<p>A quadrupole of 4.4 DÅ, three times that of nitrogen. With it, the fit needs only <i>m</i> = 1.51 segments. Critical point 305 K, 75 bar.</p><p>The model knows no solid: its vapour pressure runs on below the triple point, where real CO₂ sublimes.</p>`,
  },
  {
    id: 'co2-noq', title: 'Carbon Dioxide Without', s: cs({ sub: 'co2-noq', T: 250 }),
    text: `<p>The same substance fitted without the quadrupole: <i>m</i> rises from 1.51 to 2.07 and <i>σ</i> drops from 3.19 to 2.79 Å. The missing attraction is taken up by a longer chain of smaller segments.</p><p>The critical point lands at 310 K and 81 bar, close to the fit with the quadrupole.</p>`,
  },
  {
    id: 'water', title: 'Water: Hydrogen Bonds', s: cs({ sub: 'water', T: 373 }),
    text: `<p>One segment with a donor and an acceptor site (2B). The bond energy <i>ε</i><sup>AB</sup>/<i>k</i> = 2501 K is seven times the dispersion <i>ε</i>/<i>k</i>. The model boils at 373 K and is critical at 697 K.</p><p>Set the factor on <i>ε</i> to 0.9: the bonds still hold the liquid.</p>`,
  },
  {
    id: 'methanol', title: 'Methanol', s: cs({ sub: 'methanol', T: 338 }),
    text: `<p>One and a half segments with the same two sites. Dispersion is about half that of water, the hydrogen bond a little stronger. The model boils at 338 K and is critical at 532 K.</p><p>The Building the Model page takes this molecule apart term by term.</p>`,
  },
  {
    id: 'acetone', title: 'Acetone: A Strong Dipole', s: cs({ sub: 'acetone', T: 329 }),
    text: `<p>2.74 segments and a dipole moment of 2.88 D. The model boils at 329 K and is critical at 522 K and 57 bar.</p><p>The dipole is measured, not fitted; <i>m</i>, <i>σ</i> and <i>ε</i> were fitted with it in place. Building the Model shows the same molecule with the dipole switched off.</p>`,
  },
  {
    id: 'dme', title: 'Dimethyl Ether: A Weak Dipole', s: cs({ sub: 'dme', T: 250 }),
    text: `<p>A dipole of 1.3 D, less than half that of acetone. The model boils at 248 K and is critical at 407 K and 59 bar.</p><p>At this moment the dipole changes little: compare the shades of the arrow in panel 1 with acetone.</p>`,
  },
  {
    id: 'scaling', title: 'Ten Percent More ε', s: cs({ sub: 'argon', fe: 1.1, T: 120 }),
    text: `<p>Argon with <i>ε</i> raised by 10 %, the published fit dashed. The critical temperature rises by exactly 10 %, the critical density stays: <i>ε</i> sets the temperature scale. A larger <i>σ</i> lowers every density by <i>σ</i>³, and <i>m</i> changes the shape.</p><p>That is why the three are fitted together, to vapour pressure and liquid density.</p>`,
  },
];

/** The molecule of a setting: the published parameters times the factors. */
export function subOf(st) {
  const p = substance(st.sub);
  return { m: p.m * st.fm, sigma: p.sigma * st.fs, eps: p.eps * st.fe, kappa: p.kappa ?? 0, epsAB: p.epsAB ?? 0, Q: p.Q ?? 0, mu: p.mu ?? 0 };
}
const published = st => ({ ...st, fm: 1, fs: 1, fe: 1 });
export const changed = st => st.fm !== 1 || st.fs !== 1 || st.fe !== 1;

/** Envelopes depend on the molecule only, not on T: pass a Map to keep them between calls. */
export function solve(st, cache = new Map()) {
  const env = s => {
    const sub = subOf(s), key = JSON.stringify(sub);
    if (!cache.has(key)) { const E = envelope(sub, ALL, 40); cache.set(key, E && { ...E, boil: boilingAt(sub, ALL, E.crit) }); }
    return cache.get(key);
  };
  const sub = subOf(st), pub = changed(st) ? published(st) : null;
  const iso = isotherm(sub, st.T, ALL);
  return {
    sub, par: substance(st.sub), env: env(st), ghost: pub && env(pub),
    iso, ghostIso: pub && isotherm(subOf(pub), st.T, ALL), sat: iso.sat,
  };
}
