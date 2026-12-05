/**
 * Rank · EFA, without the page: the settings, the cases with their texts, and
 * solve(): evolving factor analysis forward, backward and in a moving window, its windows and profiles.
 * No drawing and no document in here, so tests/claims.mjs can run every case
 * and check what its text says.
 */
import { clone } from '../../../../assets/util.js';
import { symEigValues } from '../../../../assets/linalg.js';
import { efa } from '../../_matrix/efa.js';
import { build } from '../../_matrix/mixture.js';
import { M, DATA_BASE, caseOf, XAS_SPECIES } from '../../_matrix/data.js';


export const NMAX = 10, NE = 6;
export const base = { ...clone(DATA_BASE), n: 3, thr: 2, win: 7, k: 20, view1: 'spectra', view2: 'evolving', view3: 'blocks', view4: 'windows' };
export const cs = (o, f) => caseOf(base, o, f);

export const CASES = [
  {
    id: 'three', title: 'Three Species, Forward and Backward', s: cs({ noise: 0.004 }),
    text: `<p>Forward (solid), the SVD of the first <i>k</i> spectra: each time a species starts to contribute, a singular value rises out of its noise level [@maeder]. Backward (dashed), the SVD of the last spectra: a line drops into the noise where a species is gone for good [@ch29, p. 628].</p><p>A and B are there from the first spectra, so two forward lines rise almost at once; C is detected a little later. Backward, A's line falls first: the first species to appear is the first to go.</p>`,
  },
  {
    id: 'clean', title: 'No Noise, No Window', s: cs({ noise: 0, k: 30 }),
    text: `<p>Without noise nothing drops below the floor: A decays exponentially and is never exactly zero, so every species is present in every spectrum, down to rounding. All windows span the whole run, and the profiles in panel 3 cannot be found: a window only helps where a species is absent.</p><p>EFA relies on noise: a window is where a species is detectable, not where it exists. With noise the windows close.</p>`,
  },
  {
    id: 'noisy', title: 'More Noise, Shorter Windows', s: cs({ noise: 0.012, view4: 'profiles' }),
    text: `<p>Three times the noise. The windows close while a species is still clearly present: they are detection windows, not existence windows. Maeder and Zilian found the same with tailing peaks in chromatography [@maeder].</p><p>Setting a profile to zero outside a window that closed too early pulls its tail down: compare the estimated and true profiles in panel 3. The result is an initial guess for MCR-ALS, which the chapter recommends for any evolving process [@ch29, p. 630], not the answer.</p>`,
  },
  {
    id: 'slow', title: 'A Slow Second Step', s: cs({ noise: 0.004, k1: 0.15, k2: 0.03 }),
    text: `<p>A is gone fast, B lives long, C builds up slowly. The windows are distinct: A's closes early, C's opens late, B's overlaps both. EFA works best here, because each species is absent from part of the run.</p><p>A is there from the first spectrum and C until the last, so two of the six window edges are the edges of the experiment and carry no information.</p>`,
  },
  {
    id: 'window', title: 'A Fixed-Size Moving Window', s: cs({ noise: 0.004, k1: 0.15, k2: 0.03, view2: 'window', k: 30 }),
    text: `<p>A window of a fixed number of spectra slides through the run; its singular values are drawn at its middle. The window always holds the same number of spectra, so the noise level is a horizontal line, and a small contribution is easier to tell from noise [@keller, p. 220, Fig. 8].</p><p>The count above the line is the local rank: how many species are there at that time. Windows of 5 to 7 spectra are usual; with a smaller one the noise level is less stable [@keller, p. 220].</p>`,
  },
  {
    id: 'help', title: 'Selective Regions (HELP)', s: cs({ noise: 0.004, k1: 0.3, k2: 0.15, view2: 'window', view4: 'help', k: 45 }),
    text: `<p>Heuristic evolving latent projections look for selective regions: stretches of the run with one species only. In the latent-projective graph, the first two scores of the uncentred data against each other, the spectra of such a region lie on a straight line through the origin, because they differ only in amount [@liang, p. 118, Fig. 3].</p><p>Here A and B are gone in the last part of the run, so C has such a region; the moving window marks it as local rank 1. HELP takes C's spectrum from it, strips its contribution off the data and repeats on what is left [@liang, Eq. 1, p. 118].</p>`,
  },
  {
    id: 'coevolve', title: 'Two Species, One Profile', s: cs({ noise: 0.004, n: 3 }, { D: { on: true } }),
    text: `<p>D forms with exactly the profile of C. Forward and backward EFA find three species, not four: C and D appear and disappear together, so they share one window, and the profile EFA gives is that of both.</p><p>The same rank deficiency as on the SVD page [@ch29, p. 633]: EFA finds the rank in time and cannot see what never varies independently.</p>`,
  },
  {
    id: 'xas', title: 'XAS: Edges a Few eV Apart', s: cs({ axis: 'xas', noise: 0.002, k1: 0.15, k2: 0.03 }, XAS_SPECIES),
    text: `<p>The slow second step on an absorption edge. The common step makes the first singular value large from the first spectrum on, but the forward and backward lines of the edges that move still rise and fall as on the IR axis.</p><p>The chapter's quick-XAS example uses EFA in this role, to start MCR-ALS on a temperature-programmed reduction [@ch29, Fig. 29.3].</p>`,
  },
];

export function solve(st, seed = 1) {
  const B = build(st, seed), X = B.X, q = X.length;
  // forward and backward, the windows and the profiles: _matrix/efa.js, shared with the MCR-ALS pages
  const { G, r, fwd, bwd, lvF, lvB, n, nf, nb, present, profiles } = efa(X, { n: st.n, thr: st.thr, noise: st.noise, ne: NE });
  const sub = (a, b) => G.slice(a, b).map(row => row.slice(a, b));
  const top = vals => vals.slice(0, NE).map(v => Math.sqrt(Math.max(v, 0)));
  const w = Math.min(st.win, q), s1 = r.s[0];
  const fsmw = Array.from({ length: q }, (_, k) => (k >= w - 1 ? top(symEigValues(sub(k - w + 1, k + 1))) : null));
  // the true species in order of appearance, for colours and the comparison
  const onSp = st.species.filter(sp => sp.on);
  const first = sp => { const p = B.prof[sp.key], mx = Math.max(...p) || 1; return p.findIndex(x => x > 0.05 * mx); };
  const order = onSp.slice().sort((a, b) => first(a) - first(b));
  const truth = order.map(sp => { const p = B.prof[sp.key], mx = Math.max(...p) || 1; return { sp, c: p.map(x => x / mx) }; });
  const rms = profiles.map((c, j) => (c && truth[j] ? Math.sqrt(c.reduce((a, x, i) => a + (x - truth[j].c[i]) ** 2, 0) / q) : null));
  const lvW = st.noise > 0 ? st.noise * (Math.sqrt(w) + Math.sqrt(M)) : 1e-6 * s1;
  const nw = fsmw.map(v => (v ? v.filter(x => x > st.thr * lvW).length : null));
  return { B, fwd, bwd, fsmw, w, lvW, nw, r, lvF, lvB, nf, nb, n, present, profiles, truth, rms };
}
