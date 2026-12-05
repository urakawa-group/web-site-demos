/**
 * Rank · SVD, without the page: the settings, the cases with their texts, and
 * solve(): the singular values, the F-test, OPA-ALS and the residual error per number of components.
 * No drawing and no document in here, so tests/claims.mjs can run every case
 * and check what its text says.
 */
import { clone } from '../../../../assets/util.js';
import { svd, sumSq, fTail, mul, transpose, solve as solveLin, det } from '../../../../assets/linalg.js';
import { build } from '../../_matrix/mixture.js';
import { M, DATA_BASE, caseOf, XAS_SPECIES } from '../../_matrix/data.js';


export const NMAX = 10, NTAB = 10;
export const base = { ...clone(DATA_BASE), n: 3, kv: 10, k: 20, view1: 'spectra', view2: 'scree', view3: 'loadings', view4: 'blocks' };
export const cs = (o, f) => caseOf(base, o, f);

export const CASES = [
  {
    id: 'one', title: 'One Species, No Noise', s: cs({ n: 1, k1: 0.05 }, { B: { on: false }, C: { on: false } }),
    text: `<p>Only A is on, so every spectrum is the same band, scaled by how much A is left: <b>X</b> is one spectrum times one profile, rank 1. The second singular value is rounding, and the residual error at <i>n</i> = 1 is zero.</p><p>The loading of component 1 is the band of A at unit length, its score the decay of A. With one species the SVD returns the species itself, up to a scale.</p>`,
  },
  {
    id: 'two', title: 'Two Species, No Noise', s: cs({ n: 2, k1: 0.06, k2: 0 }, { C: { on: false } }),
    text: `<p>A turns into B, so A + B = 1 at every time: the closure that normalised XAS data obey [@ch29, p. 627]. The rank is still 2, because <b>X</b> = <b>s</b><sub>B</sub> + A (<b>s</b><sub>A</sub> − <b>s</b><sub>B</sub>): a fixed spectrum plus one that changes.</p><p>Component 1 is close to the average spectrum, component 2 has a positive and a negative band. Neither is a species: the SVD orders by size and makes the components orthogonal, and real spectra are neither.</p>`,
  },
  {
    id: 'three', title: 'Three Species with Noise', s: cs({ n: 3, noise: 0.004 }),
    text: `<p>A → B → C with noise. The scree plot falls steeply for three components and then runs flat: from the fourth on the singular values are noise, at the dashed level. The rank is the number of points before the flat tail [@ch29, Fig. 29.2a, p. 629].</p><p>"In time" in panel 3: the first three scores are smooth curves, the fourth is noise [@ch29, Fig. 29.2c, p. 630]. With <i>n</i> = 2 the residual <b>E</b> shows a pattern; with 4, noise only.</p>`,
  },
  {
    id: 'weak', title: 'A Short-Lived Intermediate', s: cs({ n: 2, k1: 0.25, k2: 1, noise: 0.008 }, { B: { h: 0.3 } }),
    text: `<p>B forms fast and is used up faster: at most about 16 %, and only in the first few spectra. Its singular value sits just above the flat tail.</p><p>From <i>n</i> = 2 to 3 the residual error in panel 4 hardly changes, but the residual at <i>n</i> = 2 has a stripe at the start of the run. The difficulty is the choice of the rank, not the SVD [@ch29, p. 628]: read the scree plot, the scores in time and the residual together.</p>`,
  },
  {
    id: 'ftest', title: 'Counting by Statistics', s: cs({ n: 2, k1: 0.25, k2: 1, noise: 0.008, view2: 'ftest' }, { B: { h: 0.3 } }),
    text: `<p>The short-lived intermediate, with the rank counted by a test. Malinowski's F-test compares each eigenvalue, reduced by its degrees of freedom, with the pool of all smaller ones; the bars give the significance level of each component [@malinowski, Eq. 19, p. 52]. Read from the last component upwards and stop at the first below the chosen level [@malinowski, p. 56].</p><p>Component 3 is at about 11 %, above the 5 to 10 % region the paper calls uncertain: the test says 2. With less noise it moves below 5 %.</p>`,
  },
  {
    id: 'opals', title: 'Counting by Eigenvectors', s: cs({ n: 3, k1: 0.25, k2: 1, noise: 0.008, view2: 'opals' }, { B: { h: 0.3 } }),
    text: `<p>The short-lived intermediate again. OPALS picks the most dissimilar spectra, makes one least-squares estimate of the species from them, rebuilds the data and compares the loadings of both: a chemical component looks the same in both, noise does not [@hao, p. 18].</p><p>The third congruence is still close to 1: OPALS counts B, where the F-test, at about 11 %, did not. Two criteria, one data set, two answers.</p>`,
  },
  {
    id: 'overlap', title: 'Overlapping Bands', s: cs({ n: 3, noise: 0.008 }, { A: { c: 1540, w: 80 }, B: { c: 1520, w: 80 }, C: { c: 1500, w: 80 } }),
    text: `<p>Three species whose bands lie 20 cm⁻¹ apart and are four times as wide. The data are still rank 3, but the spectra are so alike that the third singular value comes down towards the noise. Similar spectra are one of the two causes of rank deficiency [@ch29, p. 633].</p><p>With the band of C at 1350 cm⁻¹, σ₃ rises out of the noise. The rank counts the directions in which the spectra differ, not bands or species.</p>`,
  },
  {
    id: 'coevolve', title: 'Two Species, One Profile', s: cs({ n: 3, noise: 0.003 }, { D: { on: true } }),
    text: `<p>D forms with exactly the profile of C. Four species, three components: C and D always come in the same ratio, so to the data they are one species with the sum of their spectra. This is rank deficiency from co-evolving concentrations [@ch29, p. 633].</p><p>No choice of <i>n</i> resolves it. The chapter uses a second run in which the two form in another ratio, analysed together with the first [@ch29, Fig. 29.6]. With D set to "grows over the run" a fourth component appears.</p>`,
  },
  {
    id: 'parallel', title: 'Two Products in Parallel', s: cs({ n: 2, noise: 0.004 }, { C: { src: 'from:A', k: 0.04 } }),
    text: `<p>B and C both form from A, at their own rates. Both follow the same curve, 1 − e<sup>−(<i>k</i><sub>B</sub> + <i>k</i><sub>C</sub>)<i>t</i></sup>, in the fixed ratio of their rates: three species, rank 2. Parallel products are a chemical cause of co-evolving concentrations [@ch29, p. 633].</p><p>With C set back to "forms from B" the third component returns.</p>`,
  },
  {
    id: 'shift', title: 'A Band That Moves', s: cs({ n: 4, noise: 0.004 }, { C: { shift: -15 } }),
    text: `<p>The band of C moves 15 cm⁻¹ down as C builds up. A band that moves is not a multiple of itself, so <b>X</b> is no longer bilinear, and the shift adds a component: four above the noise for three species, with a structured score in time.</p><p>The chapter finds the same in XAS, where damping with temperature made the components outnumber the species [@ch29, p. 630]. With the shift at 0 the fourth component is in the noise.</p>`,
  },
  {
    id: 'drift', title: 'A Drifting Baseline', s: cs({ n: 4, noise: 0.003, drift: 0.15 }),
    text: `<p>Three species and a baseline that tilts more and more over the run. Four components are above the noise: the fourth is the baseline, a slope in the loadings and a ramp in time. A component is anything that varies on its own, species or not.</p><p>With <i>n</i> = 3 the residual is the tilt; with 4 it is gone. Before MCR such a component is either kept and resolved like a species, or removed by a baseline correction.</p>`,
  },
  {
    id: 'xas', title: 'XAS: Edges a Few eV Apart', s: cs({ axis: 'xas', n: 3, noise: 0.002 }, XAS_SPECIES),
    text: `<p>The same kinetics on an absorption edge: each species is a normalised step with a white line, the edges 3 eV apart. Every spectrum ends at 1 after the edge, so the first component is large and the rest are small, but three stand above the noise. This is the setting of the chapter, quick-XAS of a catalyst being reduced [@ch29, Fig. 29.1, p. 627].</p><p>On the PCA page, centring puts the common step into the mean.</p>`,
  },
];

export function solve(st, seed = 1) {
  const B = build(st, seed), r = svd(B.X), total = sumSq(B.X) || 1;
  const cum = []; let acc = 0;
  for (const x of r.s) { acc += x * x; cum.push(acc); }
  const q = B.X.length, s = Math.min(q, M), lam = r.s.map(x => x * x), sl = [];
  for (let j = 1; j < s; j++) {
    let pool = 0, dof = 0;
    for (let i = j + 1; i <= s; i++) { pool += lam[i - 1]; dof += (q - i + 1) * (M - i + 1); }
    const F = (lam[j - 1] / ((q - j + 1) * (M - j + 1))) / (pool / dof);
    sl.push(100 * fTail(F, 1, s - j));
  }
  const nAt = a => { for (let j = s - 1; j >= 1; j--) if (sl[j - 1] < a) return j; return 0; };
  const cong = opals(B.X, Math.min(st.kv, q - 1), r);
  let nOp = 0; while (nOp < cong.length && cong[nOp] >= 0.9) nOp++;
  return {
    sl, n5: nAt(5), n10: nAt(10), cong, nOp,
    B, r, cum,
    relErr: cum.map(c => 100 * Math.sqrt(Math.max(total - c, 0) / total)),
    noiseRelErr: 100 * Math.sqrt(sumSq(B.noise) / total),
    level: st.noise * (Math.sqrt(st.q) + Math.sqrt(M)),
  };
}
/**
 * OPALS: key spectra by the orthogonal projection approach, one
 * least-squares step with non-negative, unimodal profiles, the rebuilt
 * matrix, and the congruence of its loadings with those of X.
 */
function opals(X, p, r) {
  const q = X.length, m = X[0].length, unit = v => { const L = Math.hypot(...v) || 1; return Array.from(v, x => x / L); };
  const R = X.map(unit), mean = unit(Array.from({ length: m }, (_, j) => X.reduce((s, row) => s + row[j], 0) / q)), sel = [];
  const dot = (a, b) => { let s = 0; for (let j = 0; j < m; j++) s += a[j] * b[j]; return s; };
  for (let t = 0; t < p; t++) {
    const refs = t ? sel.map(i => R[i]) : [mean];
    let best = -1, bd = -1;
    for (let i = 0; i < q; i++) {
      if (sel.includes(i)) continue;
      const Y = [...refs, R[i]], d = det(Y.map(a => Y.map(b => dot(a, b))));
      if (d > bd) { bd = d; best = i; }
    }
    sel.push(best);
  }
  const S0 = transpose(sel.map(i => Array.from(X[i])));
  let Cs = mul(X, transpose(solveLin(mul(transpose(S0), S0), transpose(S0))));
  Cs = transpose(transpose(Cs).map(col => {   // non-negative, then unimodal about its maximum
    const c = col.map(x => Math.max(0, x)), top = c.indexOf(Math.max(...c));
    for (let i = top + 1; i < c.length; i++) c[i] = Math.min(c[i], c[i - 1]);
    for (let i = top - 1; i >= 0; i--) c[i] = Math.min(c[i], c[i + 1]);
    return c;
  }));
  const Ss = transpose(mul(solveLin(mul(transpose(Cs), Cs), transpose(Cs)), X));
  const r2 = svd(mul(Cs, transpose(Ss)));
  return r.v.slice(0, Math.min(NTAB, r2.v.length)).map((v, k) => Math.abs(dot(v, r2.v[k])));
}
