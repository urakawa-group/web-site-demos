/**
 * MCR-ALS · Ambiguity, without the page: the settings, the cases with their texts, and
 * solve() and mix(): the data of two species, and what the mixing by T makes of them.
 * No drawing and no document in here, so tests/claims.mjs can run every case
 * and check what its text says.
 */
import { clone } from '../../../../assets/util.js';
import { svd } from '../../../../assets/linalg.js';
import { build } from '../../_matrix/mixture.js';
import { DATA_BASE, caseOf, XAS_SPECIES } from '../../_matrix/data.js';
import { rotate, bounds, negativity, lackOfFit, envelope } from '../rotate.js';


export const TWO = data => (data.species ? { ...data, species: data.species.slice(0, 2) } : data);
export const base = { ...TWO(clone(DATA_BASE)), a: 0, b: 0, d: 1, nnC: true, nnS: true, tol: 0, view1: 'spectra', view2: 'plane' };
export const cs = (o, f) => caseOf(base, o, f);
export const INSIDE = { A: { c: 1600, w: 120 }, B: { c: 1600, w: 40 } };

export const CASES = [
  {
    id: 'apart', title: 'Two Species, Bands Apart', s: cs(),
    text: `<p>A turns into B, each with a band of its own. The page starts from the true profiles and spectra and mixes them with a matrix <b>T</b>: <i>a</i> adds A's profile to B's and takes B's band out of A's spectrum, <i>b</i> does the reverse. The product <b>C S</b><sup>T</sup>, and with it the fit, never changes [@dejuan].</p>
      <p>Drag the green point in panel 2. Almost any step away from zero makes something negative: a profile, because at the start there is A and no B, or a spectrum, because each band stands where the other species has none. The green area is nearly a point; <i>b</i> keeps a little room because A is not quite used up at the end.</p>`,
  },
  {
    id: 'scale', title: 'Scale Is Free', s: cs({ d: 2 }),
    text: `<p>A's profile doubled, A's spectrum halved: the same data. No constraint on the sign can tell the two apart. The scale of each species stays open [@dejuan] until something fixes it: a known concentration, a mass balance that closes, or a spectrum set to a fixed height.</p>
      <p>Move <i>d</i> and watch the lack of fit on the right: it does not move. Whatever a resolved profile says about how much of a species there is, it says only in relative terms, unless the scale came from somewhere else.</p>`,
  },
  {
    id: 'free', title: 'No Constraints', s: cs({ a: 0.3, b: -0.3, nnC: false, nnS: false }),
    text: `<p>Both constraints off. Every <b>T</b> that can be inverted gives the same fit: profiles that go below zero, spectra with negative bands, all equally good by the numbers. This is the rotational ambiguity [@dejuan] [@golshan]: the data fix the plane the profiles lie in, not the profiles.</p>
      <p>A lack of fit says how well two components describe the data, never whether they are the right two. Switch the constraints on one at a time and see which limits each one draws in panel 2.</p>`,
  },
  {
    id: 'inside', title: 'A Band Inside a Band', s: cs({ noise: 0.004 }, INSIDE),
    text: `<p>B's narrow band sits inside A's broad one. Now <i>a</i> is free upwards: taking B's band out of A's spectrum leaves a dip, not a negative value, and B's profile then starts above zero. Both are allowed. The data cannot say whether the narrow feature in the first spectrum belongs to A or to some B that was already there.</p>
      <p><i>b</i> stays near zero, because A's band reaches where B has nothing. The shaded bands in panels 3 and 4 are everything non-negativity allows. A species is pinned where it has a region to itself, in time or in the spectrum, and free where it has none [@manne, Theorems 1 and 2, pp. 91–92].</p>`,
  },
  {
    id: 'incomplete', title: 'Incomplete Conversion', s: cs({ noise: 0.004 }, { B: { k: 0.01 } }),
    text: `<p>The bands are apart again, but the reaction is slow: at the end more than half of A is left. Now <i>b</i> is free downwards. A's profile may fall faster than it really does, if B's spectrum takes over a share of A's band.</p>
      <p>With A never gone, no spectrum shows B alone, so the data cannot say whether B absorbs where A does. A reference spectrum of B, or a run to full conversion analysed together with this one, would settle it.</p>`,
  },
  {
    id: 'both', title: 'Both at Once', s: cs({ noise: 0.004 }, { A: INSIDE.A, B: { ...INSIDE.B, k: 0.01 } }),
    text: `<p>The band inside a band and the slow reaction together: <i>a</i> and <i>b</i> are both free, and the green area is a rectangle with room in it. Every point of it fits the data equally and breaks no constraint, so an alternating least-squares run can stop anywhere in it; where, depends on its initial guess.</p>
      <p>The bands in panels 3 and 4 are the honest result for these data: a range for every profile and spectrum [@lawton] [@bands, Section 3.2, pp. 99–100], not one curve.</p>`,
  },
  {
    id: 'overlap', title: 'Overlapping Bands, Within the Noise', s: cs({ noise: 0.004, tol: 0.01 }, { B: { c: 1620, w: 50 } }),
    text: `<p>Two overlapping bands of the same width, with noise. Taken exactly, a Gaussian band never reaches zero, so each species keeps a far wing to itself, and with the tolerance at zero the answer is nearly unique. No measurement sees that wing.</p>
      <p>Here a curve may go below zero by 1 % of its maximum, about what noise does to it, and the area opens. Move the tolerance: the more has to be forgiven, the more answers there are.</p>`,
  },
  {
    id: 'xas', title: 'XAS: Edges a Few eV Apart', s: cs({ axis: 'xas', noise: 0.002 }, { A: XAS_SPECIES.A, B: XAS_SPECIES.B }),
    text: `<p>Two absorption edges 3 eV apart. A's edge rises first, so between the edges A absorbs and B does not: that pins <i>b</i>. But wherever B absorbs, A does too, so <i>a</i> is free: B's spectrum can be taken out of A's without anything going negative, and B's profile then holds a share of A's.</p>
      <p>For spectra that are positive nearly everywhere, non-negativity does little. Such data need more: closure, windows where a species is absent, a known spectrum.</p>`,
  },
];

/** The data: X, its two-component floor, and the two species. */
export function solve(st, seed = 1) {
  const B = build(st, seed), on = st.species.filter(sp => sp.on);
  const s = svd(B.X).s, tot = s.reduce((a, x) => a + x * x, 0);
  return {
    B, pair: on,
    pca2: tot > 0 ? 100 * Math.sqrt(s.slice(2).reduce((a, x) => a + x * x, 0) / tot) : 0,
    truth: on.length === 2 ? { cA: B.prof[on[0].key], cB: B.prof[on[1].key], sA: B.pure[on[0].key], sB: B.pure[on[1].key] } : null,
  };
}
/** The mixing: limits of a and b, the mixed curves, their bands and the fit. */
export function mix(D, st) {
  if (!D.truth) return null;
  const bd = bounds(D.truth, st), cur = rotate(D.truth, st.a, st.b, st.d), any = st.nnC || st.nnS;
  const env = (f, r) => (any ? envelope(f, r.lo, r.hi) : null);
  return {
    bd, cur,
    neg: { cA: negativity(cur.cA), cB: negativity(cur.cB), sA: negativity(cur.sA), sB: negativity(cur.sB) },
    band: {
      cA: env(t => rotate(D.truth, st.a, t, st.d).cA, bd.b), cB: env(t => rotate(D.truth, t, st.b, st.d).cB, bd.a),
      sA: env(t => rotate(D.truth, t, st.b, st.d).sA, bd.a), sB: env(t => rotate(D.truth, st.a, t, st.d).sB, bd.b),
    },
    lof: lackOfFit(D.B.X, cur),
    inA: st.a >= bd.a.lo - 1e-9 && st.a <= bd.a.hi + 1e-9, inB: st.b >= bd.b.lo - 1e-9 && st.b <= bd.b.hi + 1e-9,
  };
}
