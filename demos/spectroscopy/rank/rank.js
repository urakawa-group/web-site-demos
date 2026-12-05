/**
 * What only the three Rank pages share (SVD, PCA, EFA): the preprocessing,
 * the residual after n components, and the technique switch that carries
 * the data to the sibling page or on to MCR-ALS.
 */
import { setSeg } from '../../../assets/workbench.js';
import { $, DATA_KEYS, M } from '../_matrix/data.js';

export const PREP_NAME = { raw: 'raw', centre: 'centred', auto: 'autoscaled' };
/** What the decomposition sees: X itself, X minus the mean spectrum, or that divided by each column's standard deviation. */
export function prepare(X, noise, prep) {
  if (prep === 'raw') return { Xp: X, Np: noise, mean: null, sd: null };
  const q = X.length, mu = new Float64Array(M), nmu = new Float64Array(M), sd = new Float64Array(M).fill(1);
  for (const r of X) for (let j = 0; j < M; j++) mu[j] += r[j] / q;
  for (const r of noise) for (let j = 0; j < M; j++) nmu[j] += r[j] / q;
  if (prep === 'auto') {
    sd.fill(0);
    for (const r of X) for (let j = 0; j < M; j++) sd[j] += (r[j] - mu[j]) ** 2 / Math.max(q - 1, 1);
    for (let j = 0; j < M; j++) sd[j] = Math.sqrt(sd[j]) || 1;
  }
  return {
    Xp: X.map(r => r.map((x, j) => (x - mu[j]) / sd[j])),
    Np: noise.map(r => r.map((x, j) => (x - nmu[j]) / sd[j])),
    mean: mu, sd: prep === 'auto' ? sd : null,
  };
}
/** The residual of the rebuild from the first n components of an SVD r of Xp. */
export function residual(Xp, r, n) {
  const { s, u, v } = r;
  return Xp.map((row, i) => {
    const e = Float64Array.from(row);
    for (let k = 0; k < Math.min(n, s.length); k++) { const a = s[k] * u[k][i], vk = v[k]; for (let j = 0; j < M; j++) e[j] -= a * vk[j]; }
    return e;
  });
}
/* ---------------------------------------------------------------------------
   The technique switch: the same data on the sibling page
   --------------------------------------------------------------------------- */
export const TECHNIQUES = [['svd', 'SVD'], ['pca', 'PCA'], ['efa', 'EFA']];
/** Wire the switch: a click opens the sibling page with the current data in the address. */
export function techniqueSwitch(current, state) {
  setSeg($('techSeg'), current);
  $('techSeg').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.dataset.v === current) return;
    const data = Object.fromEntries(DATA_KEYS.map(k => [k, state.s[k]]));
    location.href = `../${b.dataset.v}/index.html?data=${encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(data)))))}`;
  });
  // the step after the rank: the same data on the MCR-ALS pages, with the number of components chosen here
  // (not from PCA: after centring its count is one short of the number of species)
  $('toMcr')?.addEventListener('click', () => {
    const data = Object.fromEntries(DATA_KEYS.map(k => [k, state.s[k]])), n = state.s.n;
    location.href = `../../mcr-als/cases/index.html?data=${encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(data)))))}${current !== 'pca' && Number.isFinite(n) ? `&n=${n}` : ''}`;
  });
}
