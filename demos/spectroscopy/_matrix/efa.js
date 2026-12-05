/**
 * Evolving factor analysis, free of any page: the singular values of the
 * first k spectra (forward) and of the spectra from k to the end
 * (backward), the windows they give each species (first in, first out), and
 * Maeder's non-iterative profiles C = U R from those windows. Used by the
 * EFA page (rank/efa/) and as an initial guess for MCR-ALS (mcr-als/als.js).
 *
 *   efa(X, { n, thr, noise, ne })
 *     n      species looked for
 *     thr    a singular value counts as signal above thr × the noise level of its part
 *     noise  standard deviation of the noise (0: a floor of 1e-6 of the largest singular value)
 *     ne     singular values kept per part (default 6)
 *   returns { G, r, fwd, bwd, lvF, lvB, n, nf, nb, present, Un, profiles }
 *     G         X Xᵀ, whose sub-blocks give every part's singular values
 *     r         the SVD of X
 *     fwd, bwd  per spectrum k, the first ne singular values of X[0..k] and of X[k..q)
 *     lvF, lvB  the noise level of those parts, ε (√rows + √m)
 *     nf, nb    how many are above the threshold, capped at n
 *     present   per species (in order of appearance), per spectrum: inside its window
 *     profiles  per species, its profile scaled to a maximum of 1, or null
 *               when its window spans the whole run (nothing to fix it with)
 */
import { svd, gram, symEig, symEigValues } from '../../../assets/linalg.js';

export function efa(X, { n: nWanted, thr, noise, ne = 6 }) {
  const q = X.length, m = X[0].length, G = gram(X);
  const sub = (a, b) => G.slice(a, b).map(row => row.slice(a, b));
  const top = vals => vals.slice(0, ne).map(v => Math.sqrt(Math.max(v, 0)));
  const fwd = [], bwd = [];
  for (let k = 1; k <= q; k++) fwd.push(top(symEigValues(sub(0, k))));
  for (let k = 0; k < q; k++) bwd.push(top(symEigValues(sub(k, q))));
  const r = svd(X), s1 = r.s[0];
  const lvF = k => (noise > 0 ? noise * (Math.sqrt(k + 1) + Math.sqrt(m)) : 1e-6 * s1);   // part of k + 1 spectra
  const lvB = k => (noise > 0 ? noise * (Math.sqrt(q - k) + Math.sqrt(m)) : 1e-6 * s1);   // part from spectrum k to the end
  const n = Math.min(nWanted, ne);
  const nf = fwd.map((v, k) => Math.min(n, v.filter(x => x > thr * lvF(k)).length));
  const nb = bwd.map((v, k) => Math.min(n, v.filter(x => x > thr * lvB(k)).length));
  const present = Array.from({ length: n }, (_, j) => Array.from({ length: q }, (_, k) => j < nf[k] && j >= n - nb[k]));
  // profiles: C = U_n R, each r_j the smallest right singular vector of U_n outside the window
  const Un = Array.from({ length: q }, (_, i) => Array.from({ length: n }, (_, c) => r.u[c][i]));
  const profiles = present.map(pres => {
    const out = Un.filter((_, i) => !pres[i]);
    if (!out.length || out.length < 1) return null;
    const G2 = Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => out.reduce((s, row) => s + row[a] * row[b], 0)));
    const { vectors } = symEig(G2), rj = vectors[n - 1];
    let c = Un.map(row => row.reduce((s, x, a) => s + x * rj[a], 0));
    if (c.reduce((a, b) => a + b, 0) < 0) c = c.map(x => -x);
    const mx = Math.max(...c.map(Math.abs)) || 1;
    return c.map(x => x / mx);
  });
  return { G, r, fwd, bwd, lvF, lvB, n, nf, nb, present, Un, profiles };
}
