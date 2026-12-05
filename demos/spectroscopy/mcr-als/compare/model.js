/**
 * MCR-ALS · Solvers Compared, without the page: the settings, the cases with their texts, and
 * solve() and spreadOf(), which run the four solvers on the same data and guess and from five guesses.
 * No drawing and no document in here, so tests/claims.mjs can run every case
 * and check what its text says.
 */
import { clamp, clone } from '../../../../assets/util.js';
import { svd } from '../../../../assets/linalg.js';
import { build } from '../../_matrix/mixture.js';
import { DATA_BASE, caseOf } from '../../_matrix/data.js';
import { run, match, congruence, volume } from '../als.js';


export const NMAX = 4;
export const SOLVERS = [['clip', 'ALS, negatives set to zero', 'ALS + zero'], ['nnls', 'ALS with NNLS', 'ALS + NNLS'], ['pg', 'projected gradient', 'gradient'], ['minvol', 'ALS with NNLS and minimum volume', 'min volume']];
/* the initial guesses of panel 4 */
export const GUESSES = [['data', 1], ['svd', 1], ['random', 1], ['random', 2], ['random', 3]];
export const base = { ...clone(DATA_BASE), noise: 0.004, n: 2, init: 'random', rounds: 100, stop: 'rounds', tol: 0.1, lambda: 0.01, sp: 'B', view: 'spectrum' };
export const cs = (o, f) => caseOf(base, o, f);
export const NO_C = { C: { on: false, k: 0 } };

export const CASES = [
  {
    id: 'overlap', title: 'Overlapping Bands', s: cs({}, { B: { c: 1620, w: 50 }, ...NO_C }),
    text: `<p>Two overlapping bands, one random initial guess, a hundred rounds for everyone. The two forms of alternating least squares end in almost the same place. Projected gradient is still on its way after the same number of rounds: its steps are small. On data this small one of its rounds costs about as much time as a least-squares round, so nothing is gained here; cheap steps pay off on large data.</p>
      <p>Minimum volume fits a little worse on purpose. Panel 1 has the four runs together; raise the rounds to watch the gradient run catch up.</p>`,
  },
  {
    id: 'three', title: 'Three Species with Noise', s: cs({ n: 3, init: 'data' }),
    text: `<p>Three species, starting from spectra taken from the data. Setting negatives to zero ends with a visibly worse fit than NNLS and a poorer spectrum for B, the species that is never alone. This is the difference between the two that matters in practice: the simple form can settle where no least-squares fit would.</p>
      <p>Projected gradient, given enough rounds, ends close to the NNLS answer: both obey the constraint properly, by different routes.</p>`,
  },
  {
    id: 'ambiguous', title: 'More Than One Answer', s: cs({}, { A: { c: 1600, w: 120 }, B: { c: 1600, w: 40, k: 0.01 }, ...NO_C }),
    text: `<p>A narrow band inside a broad one and a conversion that stops halfway: an area of answers fits these data equally. The two forms of alternating least squares land in one place, projected gradient in another, although all started from the same guess. Panel 3 shows what each makes of B, and panel 4 where each ends from five different guesses. Which answer comes out is then a property of the solver and its start, not of the data.</p>
      <p>Minimum volume lands in one fixed place whatever the guess: its points in panel 4 lie on top of each other. That is its selling point, and its risk: here the place it picks is not the truth.</p>`,
  },
  {
    id: 'stop', title: 'One Stop Rule for All', s: cs({ stop: 'tol', rounds: 300 }, { B: { c: 1620, w: 50 }, ...NO_C }),
    text: `<p>The overlapping bands again, but now every solver stops by itself when a round changes its lack of fit by less than 0.1 % of its value, the rule made for alternating least squares [@tauler, p. 141].</p>
      <p>Alternating least squares is done after about twenty-five rounds. Projected gradient needs about four times as many and still stops a little further from the SVD level: its rounds are small, so a small change per round is normal and not a sign of having arrived. A stop rule belongs to a solver, and the same tolerance does not mean the same thing for another one.</p>`,
  },
];

export function solve(st, seed = 1, gseed = 1) {
  const B = build(st, seed), n = clamp(st.n, 1, NMAX);
  const s = svd(B.X).s, tot = s.reduce((a, x) => a + x * x, 0);
  const truth = st.species.filter(sp => sp.on).map(sp => {
    const mx = Math.max(...B.pure[sp.key]) || 1;
    return { sp, c: B.prof[sp.key].map(x => x * mx), s: B.pure[sp.key].map(x => x / mx) };
  });
  const runs = SOLVERS.map(([solver]) => {
    const t0 = performance.now();
    const tr = run(B.X, { n, init: st.init, seed: gseed, noise: st.noise, thr: 2, solver, lambda: st.lambda, iters: clamp(Math.round(st.rounds), 2, 500), tol: st.stop === 'tol' ? st.tol : null });
    const ms = performance.now() - t0, fin = tr[tr.length - 1], of = match(fin.S, truth.map(t => t.s)).map(j => (j < 0 ? null : truth[j]));
    const like = of.map((t, i) => (t ? congruence(fin.S[i], t.s) : null)).filter(v => v != null);
    // how like the truth the worst spectrum is after every round, with the pairing of the end
    const ends = tr.filter(t => t.kind === 'conS'), worstOf = S => { const v = of.map((t, i) => (t ? congruence(S[i], t.s) : null)).filter(x => x != null); return v.length ? Math.min(...v) : null; };
    return { solver, tr, fin, of, ms, rounds: tr.rounds, lofs: ends.map(t => t.lof), likes: ends.map(t => worstOf(t.S)), worst: like.length ? Math.min(...like) : null, vol: volume(fin.S) };
  });
  return { B, n, truth, runs, spread: null, floor: tot > 0 ? 100 * Math.sqrt(s.slice(n).reduce((a, x) => a + x * x, 0) / tot) : 0 };
}
/** Panel 4: every solver from five initial guesses, each run to its stop (0.1 % by default, or the whole budget if smaller): the worst-spectrum likeness and the lack of fit at the end. */
export function spreadOf(D, st) {
  const truthS = D.truth.map(t => t.s);
  return SOLVERS.map(([solver]) => GUESSES.map(([init, seed]) => {
    const tr = run(D.B.X, { n: D.n, init, seed, noise: st.noise, thr: 2, solver, lambda: st.lambda, iters: clamp(Math.round(st.rounds), 2, 500), tol: st.stop === 'tol' ? st.tol : 0.1 });
    const fin = tr[tr.length - 1], v = match(fin.S, truthS).map((j, i) => (j < 0 ? null : congruence(fin.S[i], truthS[j]))).filter(x => x != null);
    return { like: v.length ? Math.min(...v) : null, lof: fin.lof };
  }));
}
