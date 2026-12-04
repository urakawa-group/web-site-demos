/**
 * MCR-ALS · ALS Step: alternating least squares one sub-step at a time.
 * From an initial guess of the spectra: concentrations by least squares,
 * constrain them, spectra by least squares, constrain them, and again. The
 * whole run is computed at once (../als.js) and the page shows the state
 * at the chosen sub-step. See the comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { plot, ticks } from '../../../../assets/plot.js';
import { renderCitations } from '../../../../assets/cite.js';
import { svd } from '../../../../assets/linalg.js';
import {
  fitWorkbench, initWorkbench, valueControls, foldingGroups, caseSelector,
  setSeg, rail, grip, dragRuler, clamp, reserveLegends,
} from '../../../../assets/workbench.js';
import { T_END, build } from '../../rank/mixture.js';
import {
  $, clone, M, SOURCES as COMMON_SOURCES, DATA_BASE, caseOf, COLOR, DROPPED, LEVEL,
  fmtPct, SC, T_TICKS, XLAB_T, LOG_TICKS, legend, legendHtml, lin, axOf, xRangeOf,
  dataLimits, drawData, dataLegends, drawBlocks, BLOCK_LEGEND, dataControls, carriedData, nameOf, dragDataK,
  callout, frac, sum, EQ_BILINEAR,
} from '../../rank/common.js';
import { run, match, congruence } from '../als.js';

initShell({ page: 'demo', views: true });

const SOURCES = { ...COMMON_SOURCES };

/* ---------------------------------------------------------------------------
   Settings: the data (rank/common.js) plus
     n      number of components
     init   the initial guess of the spectra: 'data' | 'efa' | 'svd' | 'random'
            (EFA uses the noise of the data and a threshold of 2 × its level, as the EFA page does)
     how    how non-negativity is enforced: 'nnls' | 'clip'
     nnC    concentrations must not be negative
     nnS    spectra must not be negative
     norm   each spectrum scaled to a maximum of 1 after every round
     step   the sub-step shown, 0 (the initial guess) to 4 × ITERS (display only)
     k      the spectrum the green line stands at (display only)
     view1  'spectra' | 'map' | 'truth';  view2 'spectrum' | 'matrix' | 'fit'
   --------------------------------------------------------------------------- */
const ITERS = 30, NSTEP = 4 * ITERS, NMAX = 4;
const base = { ...clone(DATA_BASE), n: 2, init: 'random', how: 'nnls', nnC: true, nnS: true, norm: true, step: 0, k: 20, view1: 'spectra', view2: 'spectrum' };
const DISPLAY_ONLY = ['step', 'k', 'view1', 'view2'];
const cs = (o, f) => caseOf(base, o, f);
const NO_C = { C: { on: false, k: 0 } };

const CASES = [
  {
    id: 'one', title: 'One Species', s: cs({ n: 1 }, { B: { on: false }, ...NO_C }),
    text: `<p>One species that decays, and a guess of its spectrum made of random numbers. Press ▶. Step 1 asks, for every measured spectrum, how much of the guessed spectrum fits it best: one number per spectrum, and together they are the profile. With one species that already gives the true decay, whatever the guess was, because every spectrum is the same shape times an amount.</p>
      <p>Step 3 turns it round: with the profile held, the spectrum that fits best at every wavenumber. After one round the fit is exact and nothing changes any more. That is all alternating least squares does; the rest of this page is what happens when there is more than one species.</p>`,
  },
  {
    id: 'two', title: 'Two Species, Bands Apart', s: cs({}, NO_C),
    text: `<p>A turns into B, and both spectra start as random numbers. The first profiles are poor and partly negative. Step 2 does not allow that, step 3 finds the spectra for the corrected profiles, step 4 corrects those, and round after round both come closer to the truth (dashed).</p>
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
    id: 'clip', title: 'Setting Negatives to Zero', s: cs({ n: 3, init: 'data', noise: 0.004, how: 'clip' }),
    text: `<p>The three species again, with the simplest way to enforce non-negativity: whatever comes out negative is set to zero. It is easy to follow in steps 2 and 4, but the values left untouched were fitted together with the negative ones and no longer fit best without them.</p>
      <p>Compare the lack of fit at the end with the case before, where each constrained step is solved again as a least-squares problem that allows no negative value. Setting to zero ends with a worse fit, and its lack of fit can rise from one step to the next.</p>`,
  },
  {
    id: 'guess', title: 'Another Initial Guess', s: cs({ init: 'data', noise: 0.004, step: NSTEP }, { A: { c: 1600, w: 120 }, B: { c: 1600, w: 40, k: 0.01 }, ...NO_C }),
    text: `<p>A narrow band inside a broad one, and a reaction that stops halfway: the case of the Ambiguity page where a whole area of answers fits. The run is shown at its end, started from spectra taken from the data.</p>
      <p>Now switch the initial guess to random or to the SVD; the page stays at the last step. The lack of fit is nearly the same, the profiles and spectra are not. Every run did its job. Alternating least squares finds an answer that fits and obeys the constraints, not the answer, when there is more than one.</p>`,
  },
];

const EQUATIONS = [
  EQ_BILINEAR,
  callout({
    title: 'Steps 1 and 3: Least Squares, Alternating',
    math: `<b>C</b> = <b>X</b> <b>S</b> (<b>S</b><sup>T</sup> <b>S</b>)<sup>−1</sup>, &emsp; <b>S</b><sup>T</sup> = (<b>C</b><sup>T</sup> <b>C</b>)<sup>−1</sup> <b>C</b><sup>T</sup> <b>X</b>`,
    text: 'With the spectra held, the profiles that make ‖<b>X</b> − <b>C</b> <b>S</b><sup>T</sup>‖ smallest; then, with those profiles held, the spectra that do. Neither half is hard: the model is linear in <b>C</b> when <b>S</b> is known and linear in <b>S</b> when <b>C</b> is known. Solving for both at once is not linear, which is why the two are taken in turn [@dejuan].',
    symbols: [['(<b>S</b><sup>T</sup> <b>S</b>)<sup>−1</sup>', 'the inverse of an <i>N</i> × <i>N</i> matrix: how much the pure spectra overlap'], ['‖ ‖', 'the root of the sum of all squared elements']],
  }),
  callout({
    title: 'One Spectrum at a Time',
    math: `<b>x</b><sub><i>k</i></sub> ≈ ${sum('<i>i</i> = 1', '<i>N</i>')} <i>c<sub>ki</sub></i> <b>s</b><sub><i>i</i></sub>`,
    text: 'Step 1 is the same small problem once per spectrum: the weights of the <i>N</i> pure spectra that rebuild spectrum <i>k</i> best. Panel 2 shows it for the spectrum the green line stands at. Step 3 is its mirror image, once per point of the spectrum: the weights of the <i>N</i> profiles that rebuild the trace of that point in time.',
    symbols: [['<b>x</b><sub><i>k</i></sub>', 'spectrum <i>k</i>, a row of <b>X</b>'], ['<i>c<sub>ki</sub></i>', 'concentration of species <i>i</i> in spectrum <i>k</i>']],
  }),
  callout({
    title: 'Steps 2 and 4: Non-Negativity',
    math: 'min ‖<b>x</b><sub><i>k</i></sub> − <b>S</b> <b>c</b><sub><i>k</i></sub>‖ &ensp; with every <i>c<sub>ki</sub></i> ≥ 0 &emsp; or &emsp; <i>c<sub>ki</sub></i> ← max(<i>c<sub>ki</sub></i>, 0)',
    text: 'Two ways to remove negative values. Non-negative least squares solves the small problem again and allows no negative weight: the best fit among the allowed ones. Setting to zero keeps the unconstrained weights and cuts off what is negative, which is simpler and no longer a best fit. The page does one or the other, for <b>C</b> in step 2 and for <b>S</b> in step 4; with <i>N</i> this small it finds the non-negative solution exactly, by trying every choice of which weights are zero.',
    symbols: [['<b>c</b><sub><i>k</i></sub>', 'the <i>N</i> concentrations of spectrum <i>k</i>']],
  }),
  callout({
    title: 'Step 4: The Scale',
    math: `<b>s</b><sub><i>i</i></sub> ← ${frac('<b>s</b><sub><i>i</i></sub>', 'max <b>s</b><sub><i>i</i></sub>')}, &emsp; <b>c</b><sub><i>i</i></sub> ← <b>c</b><sub><i>i</i></sub> · max <b>s</b><sub><i>i</i></sub>`,
    text: 'The product <b>c</b><sub><i>i</i></sub> <b>s</b><sub><i>i</i></sub><sup>T</sup> does not change when one factor is multiplied and the other divided by the same number, so the scale of each species has to be set by hand. Here every spectrum gets a maximum of 1. The true curves are drawn the same way, the true spectra at a maximum of 1 and the true profiles times the height their spectra had.',
    symbols: [],
  }),
  callout({
    title: 'Lack of Fit',
    math: `LoF (%) = 100 √(${frac('Σ <i>e<sub>ij</sub></i>²', 'Σ <i>x<sub>ij</sub></i>²')}), &emsp; <b>E</b> = <b>X</b> − <b>C</b> <b>S</b><sup>T</sup>`,
    text: 'The fit measure reported for MCR-ALS [@ch29, Eq. 29.2, p. 627], here after every sub-step. A least-squares step can only lower it or leave it; a constraint step can raise it. It cannot fall below what the first <i>N</i> components of the SVD leave.',
    symbols: [['<i>e<sub>ij</sub></i>, <i>x<sub>ij</sub></i>', 'an element of the residual and of the data']],
  }),
];

const GENERAL = `<h2>What This Page Shows</h2>
  <p>Multivariate curve resolution by alternating least squares looks for profiles <b>C</b> and pure spectra <b>S</b> whose product rebuilds the data [@dejuan]. It starts from a guess of one of the two, here the spectra, and then repeats four steps: profiles from the spectra, constrain the profiles, spectra from the profiles, constrain the spectra. This page runs it one step at a time.</p>
  <p>Panel 1 is the data. Panel 2 is the current step: one spectrum taken apart into the current pure spectra times their concentrations, or the whole model as matrices with what is left over, or the lack of fit over the run. Panels 3 and 4 are the profiles and spectra after this step (solid), before it (grey) and the true ones (dashed). On the right, the four steps of a round: the one the page stands at is coloured and explained, and the panel it changes carries the same colour. A component has the colour of the true species its final spectrum is closest to.</p>
  <p>The true curves are there because the data are made up. A measurement has only the lack of fit to go by, and several cases show how little that says.</p>
  <h2>Using the Plots</h2>
  <p>Step with ◀ and ▶ on the left or with the arrow keys, or let it play; a click on one of the four blocks on the right goes to that step of the round. In the fit view of panel 2, drag the green line through the run. In panel 3, drag the green line to choose the spectrum panel 2 takes apart. Every setting is on the left and stays there; an input only sets values, hover it for what it shows.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null, seed: 1, gseed: 1 };
let D = null, LIM = null;
const rgba = (hex, al) => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},${al})`;
const CUT = C['data-highlight'], ACT = C.accent, NEG = rgba(C['map-neg'], 0.55), BEFORE = C['data-faint'], SUM = C['ink-900'];

/** The data, the whole run, and which true species each component is. */
function compute() {
  const st = state.s, B = build(st, state.seed), n = clamp(st.n, 1, NMAX);
  const s = svd(B.X).s, tot = s.reduce((a, x) => a + x * x, 0);
  const tr = run(B.X, { n, init: st.init, seed: state.gseed, noise: st.noise, thr: 2, nnC: st.nnC, nnS: st.nnS, how: st.how, norm: st.norm, iters: ITERS });
  // the truth in the page's scale: spectra at a maximum of 1, profiles times the height the spectra had
  const truth = st.species.filter(sp => sp.on).map(sp => {
    const mx = Math.max(...B.pure[sp.key]) || 1;
    return { sp, c: B.prof[sp.key].map(x => x * mx), s: B.pure[sp.key].map(x => x / mx) };
  });
  const fin = tr[tr.length - 1], pick = match(fin.S, truth.map(t => t.s));
  D = {
    B, n, tr, truth, of: pick.map(j => (j < 0 ? null : truth[j])),
    floor: tot > 0 ? 100 * Math.sqrt(s.slice(n).reduce((a, x) => a + x * x, 0) / tot) : 0,
  };
}
function limits() {
  const L = dataLimits(D.B.X, D.B.pure);
  const cm = Math.max(0.1, ...D.truth.map(t => Math.max(...t.c)));
  const lo = clamp(Math.floor(Math.log10(Math.max(D.floor, 1e-12))), -4, 0);
  LIM = { ...L, c: [-0.3 * cm, 1.5 * cm], s: [-0.3, 1.3], lof: [lo, 2.5] };
}
const stepIdx = () => clamp(state.s.step, 0, D.tr.length - 1);
const cur = () => D.tr[stepIdx()];
const prev = () => (stepIdx() > 0 ? D.tr[stepIdx() - 1] : null);
const kIdx = () => clamp(state.s.k, 0, state.s.q - 1);
const colourOf = i => (D.of[i] ? COLOR[D.of[i].sp.key] : DROPPED);
const compName = i => (D.of[i] ? D.of[i].sp.key : `${i + 1}`);

/** What the current step does and what it did this time, for the stepper in the right panel. */
function explain() {
  const st = state.s, c = cur(), N = D.n, again = st.how === 'clip' ? 'The negative values are set to zero and the rest is left as it was.' : 'Where a value came out negative, the small fit of step {n} is done again with no negative weight allowed.';
  const lof = c.lof == null ? '' : ` <b>Lack of fit now: ${fmtPct(c.lof)} %.</b>`;
  if (c.kind === 'init') {
    const fromData = `${N === 1 ? 'the largest measured spectrum' : `${N} measured spectra, picked to be as different from each other as possible`}`;
    const what = c.fallback ? `Evolving factor analysis found no window for every species in these data, so there are no profiles to start from; the guess is ${fromData} instead.`
      : st.init === 'data' ? `Here it is ${fromData}.`
        : st.init === 'efa' ? 'Evolving factor analysis gives a window in time for each species and from the windows a first profile; the guess is the spectra that fit those profiles best.'
          : st.init === 'svd' ? `Here it is the first ${N === 1 ? 'loading' : `${N} loadings`} of the SVD. They rebuild the data as well as ${N === 1 ? 'one component' : `${N} components`} can, but they are not spectra: they are at right angles to each other and go below zero.`
            : 'Here it is random numbers between 0 and 1.';
    return `The run needs something to start from: a guess of the pure spectra. ${what} There are no concentrations yet. Press ▶.`;
  }
  if (c.kind === 'lsC') return `The spectra in panel 4 are held. Every measured spectrum is fitted as a sum of them, and the ${N === 1 ? 'weight it needs is its concentration' : `${N} weights it needs are its concentrations`}. All spectra together give the profiles in panel 3. Panel 2 shows the fit of spectrum <i>k</i>.${lof}`;
  if (c.kind === 'lsS') return `Now the profiles in panel 3 are held. At every wavenumber, the trace of the signal in time is fitted as a sum of the profiles, and the weights are the pure spectra at that wavenumber. All wavenumbers together give the spectra in panel 4.${lof}`;
  if (c.kind === 'conC') return (!st.nnC ? 'A concentration cannot be negative, but this constraint is switched off: nothing changes.' : c.changed ? `A concentration cannot be negative. ${again.replace('{n}', '1')}` : 'A concentration cannot be negative. None came out negative this time, so nothing changes.') + lof;
  const neg = !st.nnS ? 'A spectrum should not be negative either, but this constraint is switched off.' : c.changed ? `A spectrum cannot be negative either. ${again.replace('{n}', '3')}` : 'A spectrum cannot be negative either. Nothing is negative this time.';
  return `${neg}${st.norm ? ' Then each spectrum is divided by its maximum and its profile multiplied by it: the product stays the same, and the scale is fixed.' : ''}${lof}`;
}
const STEPS = [
  ['lsC', '1', '<b>C</b> from <b>S</b>', 'least squares, spectra held'],
  ['conC', '2', 'Constrain <b>C</b>', 'no negative concentration'],
  ['lsS', '3', '<b>S</b> from <b>C</b>', 'least squares, profiles held'],
  ['conS', '4', 'Constrain <b>S</b>', 'no negative spectrum, maximum 1'],
];
/** The stepper: the block of the current step in the accent colour, its explanation under the blocks, and the same colour on the panel the step acts on. */
function drawStepper() {
  const c = cur();
  $('stepper').innerHTML = `<button type="button" class="st slim${c.kind === 'init' ? ' on' : ''}" data-s="init" title="Go to the initial guess"><span class="st-n">0</span><span class="st-t">Initial guess of <b>S</b></span></button>`
    + STEPS.map(([k, n, t, d]) => `<button type="button" class="st${c.kind === k ? ' on' : ''}" data-s="${k}" title="Go to step ${n} of this round"><span class="st-n">${n}</span><span class="st-t">${t}</span><span class="st-d">${d}</span></button>`).join('');
  $('stepText').innerHTML = explain();
  $('vStep').textContent = c.kind === 'init' ? 'before round 1' : `round ${c.it} of ${ITERS}`;
  $('pC').classList.toggle('acting', c.kind === 'lsC' || c.kind === 'conC');
  $('pS').classList.toggle('acting', c.kind === 'init' || c.kind === 'lsS' || c.kind === 'conS');
}
/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
function drawDataPanel() {
  const st = state.s, o = drawData($('cData'), { st, B: D.B, Xp: D.B.X, lim: LIM, view: st.view1, ylabel: 'signal / –', k: kIdx() });
  $('subData').textContent = o.sub; legend($('legData'), o.leg);
}

let P2 = null;
const partsLegend = () => [['spectrum <i>k</i>', CUT, ''], ...Array.from({ length: D.n }, (_, i) => [`<i>c</i> · <b>s</b> of ${compName(i)}`, colourOf(i), '']), ['their sum', SUM, 'dashed']];
const fitLegend = () => [['lack of fit', C['ink-700'], ''], [`the first ${D.n} of the SVD`, LEVEL, 'dashed'], ['this step', CUT, 'dashed']];
function drawParts() {
  const st = state.s, cv = $('cStep'), ax = axOf(st), c = cur(), k = kIdx(), grid = D.B.grid;
  const p = plot(cv, { x: xRangeOf(st), y: LIM.y, xlabel: ax.label, ylabel: 'signal / –', xticks: ax.ticks, yticks: ticks(LIM.y[0], LIM.y[1], 4), scale: SC() });
  p.hline(0);
  p.line(grid, D.B.X[k], CUT, CHART.lineHighlight);
  if (c.C) {
    const total = new Float64Array(M);
    for (let i = 0; i < D.n; i++) {
      const part = c.S[i].map(v => v * c.C[i][k]);
      for (let j = 0; j < M; j++) total[j] += part[j];
      p.line(grid, part, colourOf(i), CHART.lineData);
    }
    p.line(grid, total, SUM, CHART.lineData, CHART.dash);
  } else p.text('no concentrations yet: press ▶', (xRangeOf(st)[0] + xRangeOf(st)[1]) / 2, LIM.y[0] + 0.85 * (LIM.y[1] - LIM.y[0]), C['ink-500']);
  p.axes();
  legend($('legStep'), partsLegend());
}
function drawMatrix() {
  const X = D.B.X, q = X.length, c = cur(), n = D.n;
  const sT = { label: 'S^T^', role: 'load', rows: n, cols: M, h: 'n', w: 'm', at: (r, j) => c.S[r][j], mark: ['init', 'lsS', 'conS'].includes(c.kind) ? ACT : null };
  const x = { label: 'X', role: 'data', rows: q, cols: M, h: 'q', w: 'm', at: (r, j) => X[r][j], max: LIM.map };
  if (!c.C) { drawBlocks($('cStep'), [x, ' ', ' ', sT], { mode: 'numbers' }); legend($('legStep'), BLOCK_LEGEND.slice(0, 2)); return; }
  const E = X.map((row, i) => { const e = Float64Array.from(row); for (let a = 0; a < n; a++) { const w = c.C[a][i], s = c.S[a]; for (let j = 0; j < M; j++) e[j] -= w * s[j]; } return e; });
  drawBlocks($('cStep'), [
    x, '≈',
    { label: 'C', role: 'score', rows: q, cols: n, h: 'q', w: 'n', at: (r, a) => c.C[a][r], mark: ['lsC', 'conC'].includes(c.kind) ? ACT : null }, ' ',
    sT, '+',
    { label: 'E', role: 'data', rows: q, cols: M, h: 'q', w: 'm', at: (r, j) => E[r][j], max: LIM.map },
  ], { mode: 'numbers' });
  legend($('legStep'), BLOCK_LEGEND.slice(0, 2));
}
function drawFit() {
  const cv = $('cStep'), L = LIM.lof, tr = D.tr;
  const lg = v => clamp(Math.log10(Math.max(v, 1e-300)), L[0], L[1]);
  const p = plot(cv, { x: [0, ITERS], y: L, xlabel: 'round / –', ylabel: 'lack of fit / %', xticks: ticks(0, ITERS, 6, v => v.toFixed(0)).filter(([v]) => v < ITERS), yticks: LOG_TICKS.filter(([v]) => v >= L[0] && v <= L[1]), scale: SC() });
  p.line([0, ITERS], [lg(D.floor), lg(D.floor)], LEVEL, CHART.lineThin, CHART.dash);
  const xs = [], ys = [];
  for (let i = 1; i < tr.length; i++) { xs.push(i / 4); ys.push(lg(tr[i].lof)); }
  p.line(xs, ys, C['ink-700'], CHART.lineData);
  const x = stepIdx() / 4;
  p.line([x, x], L, CUT, CHART.lineData, CHART.dash);
  grip(p, p.X(x), CUT);
  if (cur().lof != null) p.dot(x, lg(cur().lof), CUT);
  p.axes();
  P2 = { p, rx: p.X(x) };
  legend($('legStep'), fitLegend());
}
function drawStep() {
  P2 = null;
  const v = state.s.view2;
  if (v === 'matrix') drawMatrix(); else if (v === 'fit') drawFit(); else drawParts();
  $('subStep').innerHTML = v === 'matrix' ? 'The data, the model <b>C</b> <b>S</b><sup>T</sup> and what it leaves over, <b>E</b>; framed: what this step changes.' : v === 'fit' ? 'Lack of fit after every step, log scale. Drag the green line through the run.' : 'Spectrum <i>k</i> as a sum of the pure spectra, each times its concentration.';
}

/** Fill between two curves, inside the frame. */
function fillBetween(p, xs, lo, hi, color) {
  const { ctx, inner } = p, n = xs.length;
  ctx.save();
  ctx.beginPath(); ctx.rect(inner.l, inner.t, inner.r - inner.l, inner.b - inner.t); ctx.clip();
  ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < n; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, p.X(xs[i]), p.Y(hi[i]));
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(p.X(xs[i]), p.Y(lo[i]));
  ctx.closePath(); ctx.fill(); ctx.restore();
}
const curveLegend = withK => [
  ...Array.from({ length: D.n }, (_, i) => [D.of[i] ? nameOf(state.s, state.s.species.indexOf(D.of[i].sp)) : `component ${i + 1}`, colourOf(i), '']),
  ['true', C['ink-500'], 'dashed'], ['before this step', BEFORE, ''], ['below zero', NEG, 'bar'],
  ...(withK ? [['spectrum <i>k</i>', CUT, 'dashed']] : []),
];
/** Panels 3 and 4: the curves after this step, before it, and the true ones. Returns the plot. */
function drawCurves(cv, opts, xs, now, before, tru) {
  const p = plot(cv, { ...opts, scale: SC() });
  p.hline(0);
  if (!now) { p.text('no concentrations yet', (opts.x[0] + opts.x[1]) / 2, (opts.y[0] + opts.y[1]) / 2, C['ink-500']); return p; }
  for (let i = 0; i < D.n; i++) fillBetween(p, xs, now[i].map(v => Math.min(v, 0)), xs.map(() => 0), NEG);
  if (before) for (let i = 0; i < D.n; i++) p.line(xs, before[i], BEFORE, CHART.lineData);
  for (let i = 0; i < D.n; i++) if (D.of[i]) p.line(xs, D.of[i][tru], colourOf(i), CHART.lineThin, CHART.dash);
  for (let i = 0; i < D.n; i++) p.line(xs, now[i], colourOf(i), CHART.lineData);
  return p;
}
let P3 = null;
function drawC() {
  const c = cur(), pv = prev(), ts = D.B.ts, k = kIdx();
  const p = drawCurves($('cC'), { x: [0, T_END], y: LIM.c, xlabel: XLAB_T, ylabel: 'concentration / –', xticks: T_TICKS, yticks: ticks(LIM.c[0], LIM.c[1], 4) }, ts, c.C, pv?.C, 'c');
  p.line([ts[k], ts[k]], LIM.c, CUT, CHART.lineData, CHART.dash);
  grip(p, p.X(ts[k]), CUT);
  if (c.C) for (let i = 0; i < D.n; i++) p.dot(ts[k], clamp(c.C[i][k], LIM.c[0], LIM.c[1]), colourOf(i));
  p.axes();
  P3 = { p, rx: p.X(ts[k]) };
  $('subC').textContent = 'The profiles after this step.';
  legend($('legC'), curveLegend(true));
}
function drawS() {
  const st = state.s, c = cur(), pv = prev(), ax = axOf(st);
  const p = drawCurves($('cS'), { x: xRangeOf(st), y: LIM.s, xlabel: ax.label, ylabel: 'pure spectrum / –', xticks: ax.ticks, yticks: ticks(LIM.s[0], LIM.s[1], 4) }, D.B.grid, c.S, pv?.S, 's');
  p.axes();
  $('subS').textContent = 'The pure spectra after this step.';
  legend($('legS'), curveLegend(false));
}

function drawTable() {
  const c = cur(), f3 = v => v.toFixed(3);
  let rows = `<tr><th>lack of fit / %</th><th>now</th><th>SVD, ${D.n}</th></tr>
    <tr><td>this step</td><td>${c.lof == null ? '–' : fmtPct(c.lof)}</td><td>${fmtPct(D.floor)}</td></tr>
    <tr><td>at the end</td><td>${fmtPct(D.tr[D.tr.length - 1].lof)}</td><td></td></tr>
    <tr><th>like the truth</th><th>profile</th><th>spectrum</th></tr>`;
  for (let i = 0; i < D.n; i++) {
    const t = D.of[i];
    rows += `<tr><td style="color:${colourOf(i)}">${compName(i)}</td><td>${t && c.C ? f3(congruence(c.C[i], t.c)) : '–'}</td><td>${t ? f3(congruence(c.S[i], t.s)) : '–'}</td></tr>`;
  }
  $('readout').innerHTML = rows;
  $('sideNote').innerHTML = `The lack of fit is the size of what the model leaves over, <b>E</b> = <b>X</b> − <b>C</b> <b>S</b><sup>T</sup>, as a percentage of the size of the data: 0 % rebuilds the data exactly, 100 % explains nothing. "like the truth" is the cosine of the angle between a curve and the true one: 1 for the same shape, whatever the scale. "SVD, ${D.n}" is the lack of fit the first ${D.n === 1 ? 'component' : `${D.n} components`} of the SVD ${D.n === 1 ? 'leaves' : 'leave'}, which no run can beat. The run is ${ITERS} rounds of four steps and does not stop early.`;
}

function draw() {
  const st = state.s;
  reserveLegends([...dataLegends(st, LIM), legendHtml(partsLegend()), legendHtml(fitLegend()), legendHtml(BLOCK_LEGEND.slice(0, 2)), legendHtml(curveLegend(true))]);
  drawDataPanel(); drawStep(); drawC(); drawS(); drawTable(); drawStepper();
  sums(); controls.refresh();
}
function update() { stop(); compute(); draw(); markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const snap = s => JSON.stringify(Object.fromEntries(Object.entries(s).filter(([k]) => !DISPLAY_ONLY.includes(k))));
const caseS = () => CASES[state.idx].s;
const data = dataControls(state, caseS);
function markChanged() { selector.changed(snap(state.s) !== snap(caseS())); data.refresh(); renderRail(); }
const onOff = v => (v ? 'on' : 'off');
const sums = foldingGroups(() => ({
  case: `${state.idx + 1} · ${CASES[state.idx].title}`,
  run: `step ${stepIdx()} of ${NSTEP}`,
  als: `<i>N</i> = ${state.s.n} · guess: ${{ data: 'data', efa: 'EFA', svd: 'SVD', random: 'random' }[state.s.init]}`,
  constraints: `<b>C</b> ${onOff(state.s.nnC)} · <b>S</b> ${onOff(state.s.nnS)} · ${state.s.how === 'clip' ? 'set to zero' : 'NNLS'} · scale ${onOff(state.s.norm)}`,
  ...data.summaries(),
}));
function bindOf(key) {
  const b = data.bind(key);
  if (b) return b;
  if (key === 'step') return { label: 'step', unit: `of ${NSTEP}`, ...lin(0, NSTEP, 1, 0), get: () => stepIdx(), set: v => { state.s.step = clamp(Math.round(v), 0, NSTEP); }, caseV: () => caseS().step, def: 0, redraw: 'draw' };
  throw new Error(`no control ${key}`);
}
const controls = valueControls({
  bindOf, update, draw,
  after: () => {
    if (!state.s) return;
    const st = state.s;
    setSeg($('nSeg'), st.n); setSeg($('initSeg'), st.init); setSeg($('howSeg'), st.how);
    setSeg($('nnC'), st.nnC ? 1 : 0); setSeg($('nnS'), st.nnS ? 1 : 0); setSeg($('norm'), st.norm ? 1 : 0);
    for (const k of ['view1', 'view2']) setSeg($(k), st[k]);
    $('reguess').disabled = st.init !== 'random';
    $('stPlay').textContent = timer ? 'pause' : 'play';
    data.refresh();
  },
});
data.attach(controls, { update, changed: markChanged, labels: () => { drawDataPanel(); drawC(); drawS(); }, relimit: () => { stop(); compute(); limits(); draw(); markChanged(); } });

const segClick = (id, fn) => $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) fn(b.dataset.v); });
segClick('nSeg', v => { state.s.n = clamp(+v, 1, NMAX); update(); });
segClick('initSeg', v => { state.s.init = v; update(); });
segClick('howSeg', v => { state.s.how = v; update(); });
for (const k of ['nnC', 'nnS', 'norm']) segClick(k, v => { state.s[k] = v === '1'; update(); });
for (const k of ['view1', 'view2']) segClick(k, x => { state.s[k] = x; draw(); });
$('reguess').addEventListener('click', () => { state.gseed += 1; update(); });
$('resetCase').addEventListener('click', () => selectCase(state.idx, false));

/* stepping: one sub-step back or on, to the start, a whole round on, or playing */
let timer = null;
function stop() { if (timer) { clearInterval(timer); timer = null; } }
function goto(step) { state.s.step = clamp(step, 0, NSTEP); draw(); }
function play() {
  if (timer) { stop(); draw(); return; }
  if (stepIdx() >= NSTEP) state.s.step = 0;
  timer = setInterval(() => { if (stepIdx() >= NSTEP) { stop(); draw(); return; } goto(stepIdx() + 1); }, 350);
  draw();
}
$('stFirst').addEventListener('click', () => { stop(); goto(0); });
$('stPrev').addEventListener('click', () => { stop(); goto(stepIdx() - 1); });
$('stNext').addEventListener('click', () => { stop(); goto(stepIdx() + 1); });
$('stRound').addEventListener('click', () => { stop(); goto(stepIdx() + 4); });
$('stLast').addEventListener('click', () => { stop(); goto(NSTEP); });
$('stPlay').addEventListener('click', play);
/* a click on a block of the stepper goes to that step of the current round */
$('stepper').addEventListener('click', e => {
  const b = e.target.closest('.st'); if (!b) return;
  stop();
  const i = STEPS.findIndex(s => s[0] === b.dataset.s), round = Math.max(cur().it, 1);
  goto(i < 0 ? 0 : (round - 1) * 4 + i + 1);
});
document.addEventListener('keydown', e => {
  if (e.target.closest?.('input, select, textarea, [contenteditable], #caseMenu')) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); stop(); goto(stepIdx() + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); goto(stepIdx() - 1); }
});

/* spectrum k: the ruler in panel 1 (map, species) and in panel 3; the step: the ruler in the fit view of panel 2 */
const setK = k => { const c = clamp(Math.round(k), 0, state.s.q - 1); if (c !== state.s.k) { state.s.k = c; drawDataPanel(); drawStep(); drawC(); } };
dragDataK($('cData'), setK);
dragRuler($('cC'), {
  rulerXs: () => (P3 ? [P3.rx] : []), plotOf: () => P3?.p,
  onDrag: x => { const { inner } = P3.p; setK(clamp((x - inner.l) / (inner.r - inner.l), 0, 1) * (state.s.q - 1)); },
});
dragRuler($('cStep'), {
  rulerXs: () => (P2 ? [P2.rx] : []), plotOf: () => P2?.p,
  onDrag: x => { const { inner } = P2.p; stop(); goto(Math.round(clamp((x - inner.l) / (inner.r - inner.l), 0, 1) * NSTEP)); },
});

/* ---------------------------------------------------------------------------
   Panels and the rail
   --------------------------------------------------------------------------- */
function renderRail() {
  if (panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const st = state.s, changed = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Input', { text: true, on: true }),
      `<div class="fly-title">Input</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1} · ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changed ? 'Reset to the input' : 'Nothing changed from the input', { disabled: !changed }), rail.rule,
    rail.btn('first', '⏮', 'Back to the initial guess', { text: true }),
    rail.btn('prev', '◀', 'One step back', { text: true }),
    rail.btn('next', '▶', 'One step on', { text: true }),
    rail.btn('play', timer ? '⏸' : '⏵', timer ? 'Pause' : 'Play the run', { text: true, on: !!timer }), rail.rule,
    rail.fly('n', rail.btn('nFly', `N${st.n}`, 'Components', { text: true }),
      `<div class="fly-title">Components <i>N</i></div>${Array.from({ length: NMAX }, (_, i) => rail.item('n', i + 1, `N = ${i + 1}`, i + 1 === st.n)).join('')}`),
    ...st.species.map((sp, i) => rail.btn(`sp${i}`, sp.key, `${nameOf(st, i)}: ${sp.on ? 'on. Click to switch off' : 'off. Click to switch on'}`, { text: true, on: sp.on, style: `--c:${COLOR[sp.key]}` })),
    rail.rule, rail.btn('reseed', '⟳', 'New noise', { text: true }),
  ].join('');
}
$('rail').addEventListener('click', e => {
  const b = e.target.closest('[data-r]');
  if (!b) return;
  const r = b.dataset.r;
  rail.open = null;
  if (r === 'open') { panels.left = true; panels.set(); return; }
  if (r === 'case') { selectCase(+b.dataset.v); return; }
  if (r === 'reset') { selectCase(state.idx, false); return; }
  if (r === 'first') { stop(); goto(0); renderRail(); return; }
  if (r === 'prev') { stop(); goto(stepIdx() - 1); renderRail(); return; }
  if (r === 'next') { stop(); goto(stepIdx() + 1); renderRail(); return; }
  if (r === 'play') { play(); renderRail(); return; }
  if (r === 'n') { state.s.n = +b.dataset.v; update(); return; }
  if (r === 'reseed') { state.seed += 1; update(); return; }
  if (r.startsWith('sp')) { const sp = state.s.species[+r.slice(2)]; sp.on = !sp.on; data.renderSpecies(); update(); }
});

const panels = initWorkbench({ redraw: draw, renderRail });
const selector = caseSelector({ list: CASES, onSelect: i => selectCase(i) });

function selectCase(idx, push = true, carried = null) {
  stop();
  state.idx = idx;
  state.s = { ...clone(CASES[idx].s), ...(carried ? clone(carried) : {}) };
  state.s.k = clamp(state.s.k, 0, state.s.q - 1);
  selector.mark(idx);
  data.renderSpecies();
  compute(); limits();
  if (push) { try { const u = new URL(location.href); u.searchParams.set('case', CASES[idx].id); u.searchParams.delete('data'); history.replaceState(null, '', u); } catch { /* not essential */ } }
  draw(); markChanged();
}

$('general').innerHTML = GENERAL;
$('equations').innerHTML = `<h2>Equations</h2>${EQUATIONS.join('')}`;
$('caseTexts').innerHTML = CASES.map(c => `<div>${c.text}</div>`).join('');
state.s = clone(CASES[state.idx].s);
compute(); limits();
controls.fill(document);
const wanted = new URLSearchParams(location.search).get('case');
const start = CASES.findIndex(c => c.id === wanted);
/* data carried from a Rank page open on the three-species input (a guess from the data, no stored step), with the number of components chosen there */
const carried = carriedData(), nCarried = parseInt(new URLSearchParams(location.search).get('n'), 10);
if (carried) carried.n = clamp(nCarried >= 1 ? nCarried : (carried.species ?? []).filter(sp => sp.on).length || 1, 1, NMAX);   // no number given: one component per species switched on
const CARRIED_CASE = CASES.findIndex(c => c.id === 'three');
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
  fitWorkbench();
  selectCase(start >= 0 ? start : carried ? CARRIED_CASE : state.idx, false, carried);
  renderCitations([$('general'), $('equations'), $('caseTexts')], $('refs'), SOURCES);
});
