/**
 * MCR-ALS · Solving, without the page: the settings, the cases with their texts, and
 * solve(), which turns settings into the data, the whole run sub-step by sub-step and its comparison with the truth.
 * No drawing and no document in here, so tests/claims.mjs can run every case
 * and check what its text says.
 */
import { clamp, clone } from '../../../../assets/util.js';
import { svd } from '../../../../assets/linalg.js';
import { build } from '../../_matrix/mixture.js';
import { DATA_BASE, caseOf } from '../../_matrix/data.js';
import { run, match } from '../als.js';


/* The solvers. rounds: how long the run is (a gradient step is cheap and small, so that run is ten times longer);
   steps: the four blocks of the stepper; tools: where the same idea is found in the Python packages (as tested, see the page text). */
export const NMAX = 4, LAST = 100000;   // LAST: a step beyond every run, shown as its last step
export const SOLVERS = {
  clip: {
    name: 'ALS, negatives set to zero', short: 'ALS + zero', rounds: 30,
    what: 'Alternating least squares in its simplest form: each half is an ordinary least-squares fit, and whatever comes out negative is set to zero.',
    tools: 'pymcr with its OLS regressor, SpectroChemPy <code>lstsq</code>, mcrnmf <code>FroALS</code>',
    steps: [['<b>C</b> from <b>S</b>', 'least squares, spectra held'], ['Constrain <b>C</b>', 'negative values set to zero'], ['<b>S</b> from <b>C</b>', 'least squares, profiles held'], ['Constrain <b>S</b>', 'set to zero, maximum 1']],
  },
  nnls: {
    name: 'ALS with NNLS', short: 'ALS + NNLS', rounds: 30,
    what: 'Also alternating least squares. The only difference from the one above: where a value comes out negative, that small fit is solved again by non-negative least squares (NNLS), the best fit that has no negative value.',
    tools: 'pymcr with its NNLS regressor, SpectroChemPy <code>nnls</code>',
    steps: [['<b>C</b> from <b>S</b>', 'least squares, spectra held'], ['Constrain <b>C</b>', 'solved again, none negative (NNLS)'], ['<b>S</b> from <b>C</b>', 'least squares, profiles held'], ['Constrain <b>S</b>', 'NNLS, maximum 1']],
  },
  pg: {
    name: 'Projected gradient', short: 'gradient', rounds: 300,
    what: 'No least-squares solve at all: each half takes one step downhill on the fit and then cuts off what went negative. A step is cheap and small, so the run is 300 rounds long.',
    tools: 'the plain form of what mcrnmf <code>FroFPGM</code> does with acceleration; scikit-learn <code>NMF</code> belongs to the same family with coordinate or multiplicative steps',
    steps: [['Step <b>C</b> downhill', 'one gradient step, spectra held'], ['Constrain <b>C</b>', 'negative values set to zero'], ['Step <b>S</b> downhill', 'one gradient step, profiles held'], ['Constrain <b>S</b>', 'set to zero, maximum 1']],
  },
  minvol: {
    name: 'ALS with NNLS and minimum volume', short: 'min volume', rounds: 30,
    what: 'ALS with NNLS plus one more wish: among spectra that fit, prefer those that span a small volume, weighted by <i>λ</i>. It picks one answer where the fit alone leaves many, at the price of a slightly worse fit.',
    tools: 'mcrnmf <code>MinVol</code>',
    steps: [['<b>C</b> from <b>S</b>', 'least squares, spectra held'], ['Constrain <b>C</b>', 'solved again, none negative (NNLS)'], ['<b>S</b> from <b>C</b>', 'least squares, pulled to a small volume'], ['Constrain <b>S</b>', 'NNLS with the pull, maximum 1']],
  },
};
export const base = { ...clone(DATA_BASE), n: 2, init: 'random', solver: 'nnls', lambda: 0.001, tempo: 'normal', nnC: true, nnS: true, norm: true, step: 0, k: 20, view1: 'spectra', view2: 'spectrum' };
export const cs = (o, f) => caseOf(base, o, f);
export const NO_C = { C: { on: false, k: 0 } };
export const BOTH = { A: { c: 1600, w: 120 }, B: { c: 1600, w: 40, k: 0.01 }, ...NO_C };

export const CASES = [
  {
    id: 'one', title: 'One Species', s: cs({ n: 1 }, { B: { on: false }, ...NO_C }),
    text: `<p>One species that decays, and a random guess of its spectrum. Step 1 finds, for every measured spectrum, how much of the guessed spectrum fits it best; these numbers are the profile. With one species that is already the true decay, whatever the guess, because every spectrum is the same shape times an amount.</p><p>Step 3 does the reverse: with the profile held, the spectrum that fits best at every wavenumber. After one round the fit is exact and nothing changes any more.</p>`,
  },
  {
    id: 'two', title: 'Two Species, Bands Apart', s: cs({}, NO_C),
    text: `<p>A turns into B; both spectra start as random numbers. The first profiles are poor, and the spectra step 3 finds for them are partly negative. Steps 2 and 4 correct whatever comes out negative, and round by round both approach the truth (dashed).</p><p>Panel 2 shows one spectrum taken apart with the current pure spectra; the green line in panel 3 picks another. The bands are apart, so there is one answer and the run finds it.</p>`,
  },
  {
    id: 'free', title: 'No Constraints', s: cs({ nnC: false, nnS: false }, NO_C),
    text: `<p>The same data and guess, with steps 2 and 4 switched off. After one round the fit is as good as it can be and the run stops moving. The profiles are not the true ones, and both spectra have a negative band where the other species absorbs.</p><p>Without constraints, alternating least squares returns the first pair of profiles and spectra that fits; which one depends only on the initial guess. The Ambiguity page shows how many such pairs there are.</p>`,
  },
  {
    id: 'overlap', title: 'Overlapping Bands', s: cs({ noise: 0.004 }, { B: { c: 1620, w: 50 }, ...NO_C }),
    text: `<p>The two bands overlap, with noise. The run needs more rounds: each step can move only as far as the other half, held fixed, allows. The fit view in panel 2 shows a fast drop in the first rounds, then a slow tail towards the level of two SVD components.</p><p>Programs stop when a round changes the fit by less than a set amount. Where that leaves the run on a slow tail is part of the result.</p>`,
  },
  {
    id: 'three', title: 'Three Species with Noise', s: cs({ n: 3, init: 'data', noise: 0.004 }),
    text: `<p>A → B → C. The initial guess is three measured spectra, picked to be as different as possible. It is close for A and C, which are alone at the start and at the end, and worst for B, which never is.</p><p>Over the first rounds B's spectrum loses the bands of A and C, quickly and then slowly: after 30 rounds a little of both is still in it. A guess from the data starts near the answer, so it is the usual choice.</p>`,
  },
  {
    id: 'clip', title: 'Setting Negatives to Zero', s: cs({ n: 3, init: 'data', noise: 0.004, solver: 'clip' }),
    text: `<p>The three species again, with negative values simply set to zero in steps 2 and 4. The values left untouched were fitted together with the negative ones and no longer fit best without them [@bro, pp. 393–394].</p><p>Compare the final residual error with the case before, where each constrained step is solved again as a least-squares problem without negative values. Setting to zero ends with a worse fit, and its residual error can rise from one step to the next.</p>`,
  },
  {
    id: 'guess', title: 'Another Initial Guess', s: cs({ init: 'data', noise: 0.004, step: LAST }, BOTH),
    text: `<p>A narrow band inside a broad one and a reaction that stops halfway: the case of the Ambiguity page where an area of answers fits. The run is shown at its end, started from spectra taken from the data.</p><p>Switch the initial guess to random or to the SVD; the page stays at the last step. The residual error is nearly the same, the profiles and spectra are not. Alternating least squares finds an answer that fits and obeys the constraints, not a unique one.</p>`,
  },
  {
    id: 'gradient', title: 'Small Steps Downhill', s: cs({ noise: 0.004, solver: 'pg', view2: 'fit' }, { B: { c: 1620, w: 50 }, ...NO_C }),
    text: `<p>The overlapping bands with projected gradient. It never solves a least-squares problem: steps 1 and 3 move the profiles and the spectra a little in the direction that lowers the misfit fastest, and steps 2 and 4 cut off what went negative.</p><p>One step is far less work than a least-squares solve and achieves far less, so the run is 300 rounds, not 30. With the tempo on fast, the fit view shows the same floor reached by many small moves.</p>`,
  },
  {
    id: 'minvol', title: 'Minimum Volume Picks One', s: cs({ noise: 0.004, solver: 'minvol', lambda: 0.01, step: LAST }, BOTH),
    text: `<p>The data of "Another Initial Guess", where an area of answers fits. Minimum volume prefers, of all spectra that fit, those that span the smallest volume: here, spectra as alike as the data allow.</p><p>With any initial guess the run ends in the same place, at a residual error a little above ALS with NNLS. A lower <i>λ</i> is too weak to decide within 30 rounds; a higher one costs fit. The answer is reproducible by choice, not by the data, and here it is not the true one.</p>`,
  },
];

/** The data, the whole run, and which true species each component is. */
export function solve(st, seed = 1, gseed = 1) {
  const B = build(st, seed), n = clamp(st.n, 1, NMAX);
  const ITERS = SOLVERS[st.solver].rounds;
  const s = svd(B.X).s, tot = s.reduce((a, x) => a + x * x, 0);
  const tr = run(B.X, { n, init: st.init, seed: gseed, noise: st.noise, thr: 2, nnC: st.nnC, nnS: st.nnS, solver: st.solver, lambda: st.lambda, norm: st.norm, iters: ITERS });
  // the truth in the page's scale: spectra at a maximum of 1, profiles times the height the spectra had
  const truth = st.species.filter(sp => sp.on).map(sp => {
    const mx = Math.max(...B.pure[sp.key]) || 1;
    return { sp, c: B.prof[sp.key].map(x => x * mx), s: B.pure[sp.key].map(x => x / mx) };
  });
  const fin = tr[tr.length - 1], pick = match(fin.S, truth.map(t => t.s));
  return {
    B, n, tr, truth, of: pick.map(j => (j < 0 ? null : truth[j])),
    floor: tot > 0 ? 100 * Math.sqrt(s.slice(n).reduce((a, x) => a + x * x, 0) / tot) : 0,
  };
}
