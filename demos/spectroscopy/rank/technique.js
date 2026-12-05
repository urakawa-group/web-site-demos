/**
 * The technique switch of the Rank pages: the same data on the sibling page
 * (SVD, PCA, EFA), or on to MCR-ALS with the number of components chosen here.
 */
import { setSeg, $ } from '../../../assets/workbench.js';
import { DATA_KEYS } from '../_matrix/data.js';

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
