/**
 * Rank · PCA, without the page: the settings, the cases with their texts, and
 * solve(): the decomposition of the raw, the centred and the autoscaled data.
 * No drawing and no document in here, so tests/claims.mjs can run every case
 * and check what its text says.
 */
import { clone } from '../../../../assets/util.js';
import { svd, sumSq } from '../../../../assets/linalg.js';
import { build } from '../../_matrix/mixture.js';
import { M, DATA_BASE, caseOf, XAS_SPECIES } from '../../_matrix/data.js';
import { prepare } from '../rank.js';


export const NMAX = 10, NTAB = 10, PREPS = ['raw', 'centre', 'auto'];
export const base = { ...clone(DATA_BASE), n: 2, prep: 'centre', pa: 1650, pb: 1500, k: 20, view1: 'spectra', view3: 'scree', view4: 'blocks' };
export const cs = (o, f) => caseOf(base, o, f);

export const CASES = [
  {
    id: 'cloud', title: 'Two Species, Two Points', s: cs({ n: 1, k1: 0.06, k2: 0, noise: 0.004 }, { C: { on: false } }),
    text: `<p>A turns into B. Panel 2 draws every spectrum as one point: its value at the band of A against its value at the band of B. Because A + B = 1, the points lie on a line from "all A" to "all B".</p>
      <p>The uncentred first direction <b>v</b>₁ (dashed) starts at the origin and points at the data, because the SVD describes the spread about zero. PCA takes the mean off first, so its first direction <b>p</b>₁ starts at the mean and lies along the line, where the data actually vary. Drag the two points in panel 1 to any other pair.</p>`,
  },
  {
    id: 'closure', title: 'Centring Costs a Component', s: cs({ n: 2, noise: 0.004 }),
    text: `<p>A → B → C, and A + B + C = 1 at every time. After the mean is taken off, the centred concentrations add up to zero, so one of them is redundant: panel 3 shows three components above the noise for the raw data and two for the centred. The third is in the mean spectrum.</p>
      <p>A centred PCA counts a closed system one short. That is not an error of the data, only of the centred view: the SVD of the raw matrix still sees all three.</p>`,
  },
  {
    id: 'change', title: 'The Change About the Mean', s: cs({ n: 2, noise: 0.002, view1: 'centred', view3: 'loadings' }),
    text: `<p>Centred, every spectrum is its difference from the mean spectrum (panel 1): early ones have more A than average and less C, late ones the other way round. The loadings describe that change. They have negative lobes where one species is used up while another forms, they are orthogonal by construction, and they are not pure spectra.</p>
      <p>The scores in time are signed mixtures of the concentration profiles. Getting from them to concentrations needs constraints: that is MCR, not PCA.</p>`,
  },
  {
    id: 'auto', title: 'Autoscaling Spectra', s: cs({ n: 3, noise: 0.004, prep: 'auto' }),
    text: `<p>Autoscaling divides every point of the spectrum by its standard deviation, so every point counts the same. Where there is no band, that standard deviation is the noise, and the noise is now blown up to the weight of the bands: in panel 3 the flat tail of the autoscaled data rises to the level of its third component.</p>
      <p>Autoscaling suits variables in different units, not the points of one spectrum. The raw and centred curves keep the noise far below the signal.</p>`,
  },
  {
    id: 'xas', title: 'XAS: A Common Step', s: cs({ axis: 'xas', n: 2, noise: 0.002, pa: 1, pb: 8 }, XAS_SPECIES),
    text: `<p>Every XAS spectrum rises to 1 after the edge. Raw, that common step is the first component and carries nearly all of the sum of squares; the edges that move are small next to it. Centring takes the step into the mean, and what is left is the change.</p>
      <p>With closure (A + B + C = 1) the centred data are rank 2 here, the raw ones rank 3, as the chapter's normalised quick-XAS data would be [@ch29, p. 627].</p>`,
  },
];

export function solve(st, seed = 1) {
  const B = build(st, seed), ways = {};
  for (const p of PREPS) {
    const P = prepare(B.X, B.noise, p), r = svd(P.Xp), total = sumSq(P.Xp) || 1;
    ways[p] = { ...P, r, total, share: r.s.map(x => 100 * x * x / total) };
  }
  return { B, ways, level: st.noise * (Math.sqrt(st.q) + Math.sqrt(M)) };
}
