/**
 * MCR-ALS · Solvers Compared: the four solvers of ../als.js on the same
 * data, from the same initial guess, with the same budget of rounds. Four
 * panels, four aspects, all four solvers in each: the residual error over the
 * run, the likeness to the truth over the run, what each makes of one
 * species, and how much each depends on the initial guess. See the comment
 * block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { callout, frac } from '../../../../assets/formulas.js';
import { plot, ticks, legend } from '../../../../assets/plot.js';
import { shortName } from '../../../../assets/util.js';
import { svd } from '../../../../assets/linalg.js';
import {
  valueControls, foldingGroups, setSeg, rail, clamp, layout, casePage, segClick, SC, $,
} from '../../../../assets/workbench.js';
import { T_END } from '../../_matrix/mixture.js';
import { LEVEL, fmtPct, SOURCES as COMMON_SOURCES } from '../../_matrix/data.js';
import { T_TICKS, XLAB_T, LOG_TICKS, axOf, xRangeOf, dataLimits } from '../../_matrix/draw.js';
import { lin, dataControls, carriedData, log } from '../../_matrix/data-controls.js';
import { EQ_BILINEAR } from '../../_matrix/formulas.js';
import { run, volume } from '../als.js';
import { NMAX, SOLVERS, GUESSES, CASES } from './model.js';
import { background } from '../../../../assets/background.js';

initShell({ page: 'demo', views: true });
layout();

const SOURCES = {
  ...COMMON_SOURCES,
  tauler: { key: 'Tauler.MultivariateCurveResolution.1995', journal: 'Chemom. Intell. Lab. Syst.' },
  bro: { key: 'Bro.FastNonnegativityconstrainedLeast.1997', journal: 'J. Chemom.' },
  vasudevan: { key: 'Vasudevan.ClassicalMCRALSMinimumVolume.2025' },
  lin: { key: 'Lin.ProjectedGradientMethods.2007', journal: 'Neural Comput.' },
};

/* ---------------------------------------------------------------------------
   Settings: the data (_matrix/data.js) plus
     n       number of components
     init    'data' | 'efa' | 'svd' | 'random', the same for all four
     rounds  the budget of rounds, the same for all four
     stop    'rounds' (every solver uses the whole budget) | 'tol' (each stops
             when a round changes its residual error by less than tol % of its value)
     tol     that tolerance
     lambda  the weight of the volume term of the fourth solver
     sp      the species panel 3 shows, by key (display only)
     view    panel 3 shows its 'spectrum' or its 'profile' (display only)
   --------------------------------------------------------------------------- */
/* one colour per solver, the same in every panel (the species have no colour on this page) */
const SCOL = [C['data-static'], C['ink-900'], C['data-off'], C['data-highlight']];
const DISPLAY_ONLY = ['view', 'sp'];
const EQUATIONS = [
  EQ_BILINEAR,
  callout({
    title: 'What the Four Have in Common', panel: 1,
    math: 'min ‖<b>X</b> − <b>C</b> <b>S</b><sup>T</sup>‖² &emsp; with <b>C</b> ≥ 0, <b>S</b> ≥ 0',
    text: 'All four look for non-negative profiles and spectra that rebuild the data, and all four take turns: <b>C</b> with <b>S</b> held, then <b>S</b> with <b>C</b> held [@tauler, p. 139]. They differ in how a turn is taken.',
    symbols: [],
  }),
  callout({
    title: 'How a Turn Is Taken',
    math: `<b>C</b> = <b>X</b> <b>S</b> (<b>S</b><sup>T</sup> <b>S</b>)<sup>−1</sup> &emsp; or &emsp; <b>C</b> ← <b>C</b> − ${frac('1', '<i>L</i>')} (<b>C</b> <b>S</b><sup>T</sup> <b>S</b> − <b>X</b> <b>S</b>)`,
    text: 'Left, alternating least squares: the best <b>C</b> for the current <b>S</b> in one solve; negative values are then set to zero, or the fit is solved again with none allowed (NNLS). Setting to zero is not a least-squares fit any more [@bro, pp. 393–394]. Right, projected gradient [@lin]: one step against the slope of the misfit, then negative values set to zero. The step is cheap, and many are needed.',
    symbols: [['<i>L</i>', 'the largest eigenvalue of <b>S</b><sup>T</sup> <b>S</b>: the steepest the misfit can be, which keeps the step from overshooting']],
  }),
  callout({
    title: 'Minimum Volume',
    math: 'min ‖<b>X</b> − <b>C</b> <b>S</b><sup>T</sup>‖² + <i>λ</i>′ log det(<b>S</b> <b>S</b><sup>T</sup> + <i>δ</i> <b>I</b>)',
    text: 'One more term: the volume the spectra span, small when they are alike. Where many answers fit, it prefers one [@vasudevan]. This page uses a simple form of the idea, alternating least squares with NNLS in which the term is replaced by its tangent in every round; it is not the algorithm of that paper.',
    symbols: [['<i>λ</i>′', 'the weight <i>λ</i> on the left, scaled to the size of <b>C</b> and <b>S</b>'], ['<i>δ</i>', 'a small number that keeps the logarithm finite']],
  }),
];

const GENERAL = `<h2>What This Page Shows</h2>
  <p>The Solving page shows how each solver works, one step at a time. This page puts the four into the same plots: the same data, the same initial guess, the same budget of rounds, one colour per solver.</p>
  <p>Panel 1 is the residual error over the run: how fast each gets there and where it ends. Panel 2 is something a measurement cannot show: how like the truth the worst resolved spectrum is, round by round. A solver can have the best fit and not the best answer. Panel 3 is what each solver makes of one species, its spectrum or its profile, over the true one; choose the species on the left. Panel 4 runs every solver from five initial guesses to its stop and marks where each ends: a solver whose points lie on top of each other does not care where it started.</p>
  <p>The table on the right has the numbers: rounds, time in this browser, residual error, likeness of the worst spectrum and the volume the spectra span. The time is measured on this machine and changes from run to run. On data this small a gradient round costs about as much as a least-squares round, so what shows is only how many more rounds the gradient needs.</p>
  <h2>Using the Plots</h2>
  <p>Every setting is on the left and stays there; a case only sets values, hover it for what it shows. Panel 4 is redrawn a moment after the others, because it takes twenty runs.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null, seed: 1, gseed: 1 };
let D = null, LIM = null;
let relimitDue = false;
/** The four runs come first and are drawn; the twenty runs of panel 4 follow from the same worker. */
const solveBg = background(new URL('../worker.js', import.meta.url), r => {
  if (r.spread) { D.spread = r.spread; drawGuess(); return; }
  D = r.D;
  const st = state.s, truth = D.truth;   // the species of panel 3: one that is there
  if (!truth.some(t => t.sp.key === st.sp)) st.sp = truth[truth.length > 1 ? 1 : 0]?.sp.key ?? 'A';
  if (relimitDue) { limits(); relimitDue = false; }
  draw();
});
/** Solve in the background (../background.js); relimit: the plot limits follow the new result. */
function compute(relimit = false) {
  relimitDue ||= relimit;
  solveBg({ page: 'compare', s: state.s, seed: state.seed, gseed: state.gseed, spread: true }, ['running the four solvers …', 'panel 4: twenty runs from five initial guesses …']);
}
function limits() {
  const L = dataLimits(D.B.X, D.B.pure), cm = Math.max(0.1, ...D.truth.map(t => Math.max(...t.c)));
  LIM = { ...L, c: [-0.3 * cm, 1.5 * cm], s: [-0.3, 1.3], relErr: [clamp(Math.floor(Math.log10(Math.max(D.floor, 1e-12))), -4, 0), 2.5] };
}

/* ---------------------------------------------------------------------------
   Drawing: one panel per solver
   --------------------------------------------------------------------------- */
const solverLegend = () => SOLVERS.map(([, , short], k) => [short, SCOL[k], '']);
const LIKE = [0.5, 1.03];
const roundsAxis = () => { const xmax = clamp(Math.round(state.s.rounds), 2, 500); return { xmax, xticks: ticks(0, xmax, 5, v => v.toFixed(0)).filter(([v]) => v < xmax) }; };
function drawFit() {
  const L = LIM.relErr, { xmax, xticks } = roundsAxis(), lg = v => clamp(Math.log10(Math.max(v, 1e-300)), L[0], L[1]);
  const p = plot($('c0'), { x: [0, xmax], y: L, xlabel: 'round / –', ylabel: 'residual error / %', xticks, yticks: LOG_TICKS.filter(([v]) => v >= L[0] && v <= L[1]), scale: SC() });
  p.line([0, xmax], [lg(D.floor), lg(D.floor)], LEVEL, CHART.lineThin, CHART.dash);
  D.runs.forEach((r, k) => { p.line(r.relErrs.map((_, i) => i + 1), r.relErrs.map(lg), SCOL[k], CHART.lineData); p.dot(r.relErrs.length, lg(r.relErrs[r.relErrs.length - 1]), SCOL[k], 4); });
  p.axes();
  $('sub0').textContent = 'How well each rebuilds the data after every round, log scale; a point where a run ends.';
  legend($('leg0'), [...solverLegend(), [`the first ${D.n} of the SVD`, LEVEL, 'dashed']]);
}
function drawLike() {
  const { xmax, xticks } = roundsAxis();
  const p = plot($('c1'), { x: [0, xmax], y: LIKE, xlabel: 'round / –', ylabel: 'likeness / –', xticks, yticks: ticks(0.5, 1, 5), scale: SC() });
  p.line([0, xmax], [1, 1], LEVEL, CHART.lineThin, CHART.dash);
  D.runs.forEach((r, k) => { const ys = r.likes.map(v => clamp(v ?? 0, LIKE[0], LIKE[1])); p.line(ys.map((_, i) => i + 1), ys, SCOL[k], CHART.lineData); p.dot(ys.length, ys[ys.length - 1], SCOL[k], 4); });
  p.axes();
  $('sub1').textContent = 'How like its true spectrum the worst resolved one is after every round; 1 is the same shape.';
  legend($('leg1'), [...solverLegend(), ['the truth', LEVEL, 'dashed']]);
}
function drawSpecies() {
  const st = state.s, t = D.truth.find(x => x.sp.key === st.sp), prof = st.view === 'profile', ax = axOf(st), xs = prof ? D.B.ts : D.B.grid, lim = prof ? LIM.c : LIM.s, key = prof ? 'c' : 's';
  const p = plot($('c2'), prof
    ? { x: [0, T_END], y: lim, xlabel: XLAB_T, ylabel: 'concentration / –', xticks: T_TICKS, yticks: ticks(lim[0], lim[1], 4), scale: SC() }
    : { x: xRangeOf(st), y: lim, xlabel: ax.label, ylabel: 'pure spectrum / –', xticks: ax.ticks, yticks: ticks(lim[0], lim[1], 4), scale: SC() });
  p.hline(0);
  if (t) {
    D.runs.forEach((r, k) => { const i = r.of.indexOf(t); if (i >= 0) p.line(xs, (prof ? r.fin.C : r.fin.S)[i], SCOL[k], CHART.lineData); });
    p.line(xs, t[key], C['ink-500'], CHART.lineHighlight, CHART.dash);
  }
  p.axes();
  $('sub2').textContent = t ? `The ${prof ? 'profile' : 'spectrum'} each solver gives ${shortName(t.sp.label)}, over the true one.` : 'No species is switched on.';
  legend($('leg2'), [...solverLegend(), ['true', C['ink-500'], 'dashed']]);
}
function drawGuess() {
  const p = plot($('c3'), { x: [0.4, SOLVERS.length + 0.6], y: LIKE, xlabel: 'solver', ylabel: 'likeness / –', xticks: SOLVERS.map(([, , short], k) => [k + 1, short]), yticks: ticks(0.5, 1, 5), scale: SC() });
  p.line([0.4, SOLVERS.length + 0.6], [1, 1], LEVEL, CHART.lineThin, CHART.dash);
  if (D.spread) D.spread.forEach((runs, k) => runs.forEach((r, g) => { if (r.like != null) p.dot(k + 1 + (g - (GUESSES.length - 1) / 2) * 0.09, clamp(r.like, LIKE[0], LIKE[1]), SCOL[k], 5); }));
  else p.text('running from five initial guesses …', (SOLVERS.length + 1) / 2, 0.76, C['ink-500']);
  p.axes();
  $('sub3').textContent = 'Each solver run to its stop from five initial guesses (data, SVD, three random): one point per run.';
  legend($('leg3'), [...solverLegend(), ['the truth', LEVEL, 'dashed']]);
}
function drawTable() {
  const f3 = v => (v == null ? '–' : v.toFixed(3));
  $('readout').innerHTML = `<tr><th>solver</th><th>rounds</th><th>ms</th><th>error / %</th><th>worst <b>s</b></th><th>volume</th></tr>${
    D.runs.map((r, k) => `<tr><td style="color:${SCOL[k]}">${['zero', 'NNLS', 'grad.', 'min vol'][k]}</td><td>${r.rounds}</td><td>${r.ms < 10 ? r.ms.toFixed(1) : r.ms.toFixed(0)}</td><td>${fmtPct(r.fin.relErr)}</td><td>${f3(r.worst)}</td><td>${r.vol.toPrecision(3)}</td></tr>`).join('')
  }<tr><td>SVD</td><td></td><td></td><td>${fmtPct(D.floor)}</td><td></td><td></td></tr>`;
  $('sideNote').innerHTML = `The rows are the four solvers (ALS with negatives set to zero, ALS with NNLS, projected gradient, minimum volume), for the run from the initial guess chosen on the left. "ms" is the time the run took in this browser, and changes from run to run. "error" is the residual error at the end; the last row is the least ${D.n === 1 ? 'one component' : `${D.n} components`} can leave. "worst <b>s</b>" is how like its true spectrum the worst resolved spectrum is (1: the same shape). "volume" is √det(<b>S</b> <b>S</b><sup>T</sup>): small when the spectra are alike.`;
}
function draw() {
  if (D) { drawFit(); drawLike(); drawSpecies(); drawGuess(); drawTable(); }   // no result yet on the first load
  sums(); controls.refresh();
}
function update() { compute(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const data = dataControls(state, caseS);
const sums = foldingGroups(() => {
  const st = state.s;
  return {
    case: `${state.idx + 1} · ${CASES[state.idx].title}`,
    show: `${st.sp} · ${st.view}`,
    run: `<i>N</i> = ${st.n} · guess: ${{ data: 'data', efa: 'EFA', svd: 'SVD', random: 'random' }[st.init]} · ${st.rounds} rounds${st.stop === 'tol' ? ` or ${st.tol.toPrecision(1)} %` : ''}`,
    ...data.summaries(),
  };
});
const logBind = (key, label, unit, lo, hi, def, off) => ({ label, unit, ...log(lo, hi), get: () => state.s[key], set: v => { state.s[key] = clamp(v, lo, hi); }, caseV: () => caseS()[key], def, off, redraw: 'update' });
function bindOf(key) {
  const b = data.bind(key);
  if (b) return b;
  if (key === 'rounds') return { label: 'rounds', unit: '', ...lin(10, 300, 10, 0), get: () => state.s.rounds, set: v => { state.s.rounds = clamp(Math.round(v), 2, 500); }, caseV: () => caseS().rounds, def: 100, redraw: 'update' };
  if (key === 'tol') return logBind('tol', 'stop tolerance', '%', 0.001, 1, 0.1, () => state.s.stop !== 'tol');
  if (key === 'lambda') return logBind('lambda', 'volume weight <i>λ</i> (solver 4)', '', 1e-4, 0.1, 0.01);
  throw new Error(`no control ${key}`);
}
const controls = valueControls({
  bindOf, update, draw,
  after: () => {
    if (!state.s) return;
    const st = state.s;
    setSeg($('nSeg'), st.n); setSeg($('initSeg'), st.init); setSeg($('stopSeg'), st.stop); setSeg($('view'), st.view);
    $('spSeg').innerHTML = st.species.map(sp => `<button type="button" data-v="${sp.key}" aria-pressed="${sp.key === st.sp}"${sp.on ? '' : ' disabled'}>${sp.key}</button>`).join('');
    $('reguess').disabled = st.init !== 'random';
    data.refresh();
  },
});
data.attach(controls, { update, changed: () => page.markChanged(), labels: draw, relimit: () => { compute(true); page.markChanged(); } });

segClick('nSeg', v => { state.s.n = clamp(+v, 1, NMAX); update(); });
segClick('initSeg', v => { state.s.init = v; update(); });
segClick('stopSeg', v => { state.s.stop = v; update(); });
segClick('view', v => { state.s.view = v; draw(); });
segClick('spSeg', v => { state.s.sp = v; draw(); });
$('reguess').addEventListener('click', () => { state.gseed += 1; update(); });

function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const st = state.s, changed = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }),
      `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1} · ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changed ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changed }), rail.rule,
    rail.fly('view', rail.btn('viewFly', st.view[0].toUpperCase(), 'What panel 3 shows', { text: true }),
      `<div class="fly-title">Panel 3</div>${[['spectrum', 'spectrum'], ['profile', 'profile']].map(([v, t]) => rail.item('view', v, t, v === st.view)).join('')}`),
    rail.btn('reguess', '⟳', 'New random guess', { text: true, disabled: st.init !== 'random' }),
  ].join('');
}
function onRail(r, b) {
  if (r === 'view') { state.s.view = b.dataset.v; draw(); renderRail(); return; }
  if (r === 'reguess') { state.gseed += 1; update(); }
}

/** state.s is new: a case picked or reset, or data carried from another page. */
function apply() {
  data.renderSpecies();
  compute(true);
}
const page = casePage({
  state, cases: CASES, displayOnly: DISPLAY_ONLY, dropParams: ['data'], apply, draw, changed: () => data.refresh(), renderRail, onRail,
  general: GENERAL, equations: EQUATIONS, sources: SOURCES,
});

controls.fill(document);
page.start(carriedData());
