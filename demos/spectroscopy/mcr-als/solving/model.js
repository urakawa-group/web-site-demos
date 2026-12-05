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
    text: `<p>One species that decays, and a guess of its spectrum made of random numbers. Press ▶. Step 1 asks, for every measured spectrum, how much of the guessed spectrum fits it best: one number per spectrum, and together they are the profile. With one species that already gives the true decay, whatever the guess was, because every spectrum is the same shape times an amount.</p>
      <p>Step 3 turns it round: with the profile held, the spectrum that fits best at every wavenumber. After one round the fit is exact and nothing changes any more. That is all alternating least squares does; the rest of this page is what happens when there is more than one species.</p>`,
  },
  {
    id: 'two', title: 'Two Species, Bands Apart', s: cs({}, NO_C),
    text: `<p>A turns into B, and both spectra start as random numbers. The first profiles are poor, and the spectra step 3 finds for them are partly negative. Step 4 does not allow that; steps 2 and 4 set right whatever comes out negative, and round after round both come closer to the truth (dashed).</p>
      <p>Panel 2 shows one spectrum taken apart with the current pure spectra; drag the green line in panel 3 to pick another. Switch panel 2 to the fit to see the lack of fit fall. Here the bands are apart, so there is one answer and the run finds it.</p>`,
  },
  {
    id: 'free', title: 'No Constraints', s: cs({ nnC: false, nnS: false }, NO_C),
    text: `<p>The same data and the same guess, but steps 2 and 4 are not allowed to correct anything. After one round the fit is as good as it can be, and the run stops moving: least squares is satisfied.</p>
      <p>Yet the profiles are not the true ones, and both spectra have a negative band where the other species absorbs. Without constraints, alternating least squares returns the first pair of profiles and spectra that fits, and which one that is depends only on the initial guess. The Ambiguity page shows how many such pairs there are.</p>`,
  },
  {
    id: 'overlap', title: 'Overlapping Bands', s: cs({ noise: 0.004 }, { B: { c: 1620, w: 50 }, ...NO_C }),
    text: `<p>The two bands now overlap, and there is noise. The run still gets there, but it needs more rounds: each step can only move as far as the other half, held fixed, lets it. Watch the fit view in panel 2: a fast drop in the first rounds, then a long, slow tail towards the level the first two components of the SVD leave.</p>
      <p>Real programs stop when a round changes the fit by less than a set amount. Where that leaves the run on a slow tail is part of the result.</p>`,
  },
  {
    id: 'three', title: 'Three Species with Noise', s: cs({ n: 3, init: 'data', noise: 0.004 }),
    text: `<p>A turns into B and B into C. The initial guess is no longer random: three measured spectra, picked to be as different from each other as possible. Such a guess is already close for the species that are alone at some time, A at the start and C at the end, and worst for B, which never is.</p>
      <p>Step through the first rounds and watch B's spectrum shed the bands of A and C, quickly at first and then slowly: after 30 rounds a little of both is still in it. The run starts near the answer and so needs less correcting, which is why a guess from the data is the usual choice.</p>`,
  },
  {
    id: 'clip', title: 'Setting Negatives to Zero', s: cs({ n: 3, init: 'data', noise: 0.004, solver: 'clip' }),
    text: `<p>The three species again, with the simplest way to enforce non-negativity: whatever comes out negative is set to zero. It is easy to follow in steps 2 and 4, but the values left untouched were fitted together with the negative ones and no longer fit best without them [@bro, pp. 393–394].</p>
      <p>Compare the lack of fit at the end with the case before, where each constrained step is solved again as a least-squares problem that allows no negative value. Setting to zero ends with a worse fit, and its lack of fit can rise from one step to the next.</p>`,
  },
  {
    id: 'guess', title: 'Another Initial Guess', s: cs({ init: 'data', noise: 0.004, step: LAST }, BOTH),
    text: `<p>A narrow band inside a broad one, and a reaction that stops halfway: the case of the Ambiguity page where a whole area of answers fits. The run is shown at its end, started from spectra taken from the data.</p>
      <p>Now switch the initial guess to random or to the SVD; the page stays at the last step. The lack of fit is nearly the same, the profiles and spectra are not. Every run did its job. Alternating least squares finds an answer that fits and obeys the constraints, not the answer, when there is more than one.</p>`,
  },
  {
    id: 'gradient', title: 'Small Steps Downhill', s: cs({ noise: 0.004, solver: 'pg', view2: 'fit' }, { B: { c: 1620, w: 50 }, ...NO_C }),
    text: `<p>The overlapping bands again, with another solver. Projected gradient never solves a least-squares problem: steps 1 and 3 move the profiles and the spectra a little in the direction that lowers the misfit fastest, and steps 2 and 4 cut off what went negative.</p>
      <p>One step is far less work than a least-squares solve and achieves far less, so the run here is 300 rounds, not 30. Set the tempo to fast and watch the fit view: the same floor is reached, by many small moves. Programs built on such steps do thousands of them and add tricks to speed them up.</p>`,
  },
  {
    id: 'minvol', title: 'Minimum Volume Picks One', s: cs({ noise: 0.004, solver: 'minvol', lambda: 0.01, step: LAST }, BOTH),
    text: `<p>The data of "Another Initial Guess", where a whole area of answers fits. Minimum volume adds a preference: of all spectra that fit, those that span the smallest volume, which here means spectra as alike as the data allow.</p>
      <p>Change the initial guess: the run now ends in the same place every time, at a lack of fit a little above what ALS with NNLS reaches. Lower <i>λ</i> and the pull gets too weak to decide within 30 rounds; raise it and the fit suffers. The answer is reproducible because of a choice that was made, not because the data fix it, and here it is not the true one.</p>`,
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
