/**
 * MCR-ALS · Cases: the method run to its stop on realistic data, with every
 * setting on a control: number of components, initial guess, solver, the
 * constraints and the stop criterion. The result against the truth, the
 * residual error over the run, the residual. See the comment block in
 * index.html; the cases and solve() are in model.js, the engine is ../als.js.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { callout, frac, onPanel } from '../../../../assets/formulas.js';
import { plot, ticks, rgba, fillBetween, legend, heatmap } from '../../../../assets/plot.js';
import { shortName } from '../../../../assets/util.js';
import { svd } from '../../../../assets/linalg.js';
import {
  valueControls, foldingGroups, setSeg, rail, clamp, layout, casePage, segClick, SC, $,
} from '../../../../assets/workbench.js';
import { T_END } from '../../_matrix/mixture.js';
import { M, DATA_BASE, COLOR, DROPPED, LEVEL, fmtPct, fmtS, nameOf, SOURCES as COMMON_SOURCES } from '../../_matrix/data.js';
import {
  T_TICKS, XLAB_T, LOG_TICKS, axOf, xRangeOf, dataLimits, drawData, drawBlocks, MAP_LEGEND, BLOCK_LEGEND } from '../../_matrix/draw.js';
import { dataControls, carriedData, lin, log } from '../../_matrix/data-controls.js';
import { EQ_BILINEAR, EQ_RESIDUAL } from '../../_matrix/formulas.js';
import { run, congruence } from '../als.js';
import { NMAX, CASES, windowsOn } from './model.js';
import { background } from '../../../../assets/background.js';

initShell({ page: 'demo', views: true });
layout();

/* Locators read from the PDFs: Bro & Sidiropoulos 1998, p. 229 (a rising and a falling regression either side
   of a fixed peak position) and p. 230 (the search over all peak positions); Tauler 1995, p. 139 (the constraints:
   non-negativity, selectivity and zero-concentration windows, unimodality,
   closure) and p. 141 (the run ends when the residual error changes by less
   than 0.1 % between iterations, footnote of the table). */
const SOURCES = {
  ...COMMON_SOURCES,
  tauler: { key: 'Tauler.MultivariateCurveResolution.1995', journal: 'Chemom. Intell. Lab. Syst.' },
  bro: { key: 'Bro.FastNonnegativityconstrainedLeast.1997', journal: 'J. Chemom.' },
  unimodal: { key: 'Bro.LeastSquaresAlgorithms.1998', journal: 'J. Chemom.' },
  hardsoft: { key: 'deJuan.CombiningHardSoftmodelling.2000', lead: 'Tauler', journal: 'Chemom. Intell. Lab. Syst.' },
};

const DISPLAY_ONLY = ['view1', 'view2', 'spread'];

const EQUATIONS = [
  onPanel(EQ_BILINEAR, 1),
  callout({
    title: 'When the Run Stops', panel: 2,
    math: `${frac('| err<sub><i>r</i> − 1</sub> − err<sub><i>r</i></sub> |', 'err<sub><i>r</i> − 1</sub>')} · 100 &lt; tolerance`,
    text: 'After every round the residual error is compared with the one before. The run ends when it changes by less than the tolerance, 0.1 % in the original method [@tauler, p. 141], or at the largest number of rounds. A flat stretch is not the end of the road: a run can crawl for a long time and still be moving.',
    symbols: [['err<sub><i>r</i></sub>', 'the residual error after round <i>r</i>, in %']],
  }),
  callout({
    title: 'Closure', panel: 3,
    math: `<i>c<sub>ki</sub></i> ← ${frac('<i>c<sub>ki</sub></i>', 'Σ<sub><i>i</i></sub> <i>c<sub>ki</sub></i>')}`,
    text: 'The concentrations of every spectrum are divided by their sum, so that they add up to 1 [@tauler, p. 139]. This is a mass balance, and the only constraint here that fixes the scale. Under closure the spectra are not scaled to a maximum of 1; they come out in units of signal per unit concentration.',
    symbols: [['<i>c<sub>ki</sub></i>', 'concentration of species <i>i</i> in spectrum <i>k</i>']],
  }),
  callout({
    title: 'Unimodality and Windows', panel: 3,
    math: ['<b>c</b><sub><i>i</i></sub> ← the closest curve with one maximum;', '<i>c<sub>ki</sub></i> ← 0 outside the window of species <i>i</i>'],
    text: 'Unimodality replaces each profile by the nearest one that rises to a single maximum and falls again, found by fitting a rising and a falling curve on either side of every possible peak position [@unimodal, pp. 229–230]. Windows set a concentration to zero where the species is known to be absent; here the windows are those of evolving factor analysis [@tauler, p. 139].',
    symbols: [],
  }),
  callout({
    title: 'Fixed Bands or a Moving One', panel: 2,
    math: `<b>x̃</b><sub><i>k</i></sub> = ${frac('<b>x</b><sub><i>k</i></sub>', 'Σ<sub><i>j</i></sub> <i>x<sub>kj</sub></i>')} = <i>α<sub>k</sub></i> <b>s̃</b><sub>1</sub> + (1 − <i>α<sub>k</sub></i>) <b>s̃</b><sub>2</sub>`,
    text: 'In a region with two fixed bands, every spectrum scaled to the same area is a mixture of the two scaled shapes: the scaled spectra lie on a straight line, and after taking off their mean one component describes them. A band that moves has no two such shapes; its path is bent and a second component rises above the noise. A small shift bends the path too little to see, and three species in one region bend it as well. This follows from the bilinear model; it is not taken from a paper.',
    symbols: [['<b>x̃</b><sub><i>k</i></sub>', 'spectrum <i>k</i> in the region, scaled to an area of 1'], ['<b>s̃</b><sub>1</sub>, <b>s̃</b><sub>2</sub>', 'the two band shapes, scaled the same way'], ['<i>α<sub>k</sub></i>', 'the share of the first shape in spectrum <i>k</i>']],
  }),
  callout({
    title: 'The Kinetic Model', panel: 3,
    math: `${frac('d<i>c</i><sub>1</sub>', 'd<i>t</i>')} = −<i>k</i><sub>1</sub> <i>c</i><sub>1</sub>, &emsp; ${frac('d<i>c</i><sub>2</sub>', 'd<i>t</i>')} = <i>k</i><sub>1</sub> <i>c</i><sub>1</sub> − <i>k</i><sub>2</sub> <i>c</i><sub>2</sub>, &emsp; …`,
    text: 'Consecutive first-order steps 1 → 2 → … → <i>N</i>. In every round the components are put in the order in which they peak, the rate constants are fitted to their profiles, and the profiles are replaced by the model, each times its own scale [@hardsoft]. The page offers this one mechanism; a real analysis has to choose its own.',
    symbols: [['<i>k</i><sub>1</sub>, <i>k</i><sub>2</sub>', 'rate constants, fitted between 0.001 and 2 min⁻¹']],
  }),
  onPanel(EQ_RESIDUAL, 2),
];

const GENERAL = `<h2>What This Page Shows</h2>
  <p>The Solving page takes the method apart step by step. This page runs it to its stop, as it is used, and puts every choice an analysis makes on a control: the number of components, the initial guess, the solver, the constraints [@tauler, p. 139] and the stop criterion.</p>
  <p>Panel 1 is the data. Panel 2 is the run: the residual error after every round against the level the SVD leaves, or the residual as a map, or the model as matrices. Panels 3 and 4 are the resolved profiles and spectra (solid) over the true ones (dashed). A component has the colour of the true species its spectrum is closest to; one without a partner is grey.</p>
  <p>Two numbers on the right are worth watching in every case: the residual error against the SVD level, which says whether the constraints agree with the data, and how like the truth each profile and spectrum is, which a measurement can never show. Several cases have a good first number and a bad second one.</p>
  <h2>Using the Plots</h2>
  <p>Every setting is on the left and stays there; a case only sets values, hover it for what it shows. Most case texts end with something to change.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null, seed: 1, gseed: 1 };
let D = null, LIM = null;
const NEG = rgba(C['map-neg'], 0.55), STOP = C['data-highlight'];
let relimitDue = false;
const solveBg = background(new URL('../worker.js', import.meta.url), r => { D = r.D; if (relimitDue) { limits(); relimitDue = false; } draw(); });
/** Solve in the background (../background.js) and draw when it is done; relimit: the plot limits follow the new result. */
function compute(relimit = false) {
  relimitDue ||= relimit;
  solveBg({ page: 'cases', s: state.s, seed: state.seed, gseed: state.gseed }, [state.s.spread ? 'solving, then again from 8 initial guesses …' : 'solving …']);
}
function limits() {
  const st = state.s, L = dataLimits(D.B.X, D.B.pure);
  const cm = st.closure ? 1 : Math.max(0.1, ...D.truth.map(t => Math.max(...t.c)));
  const sm = st.closure ? Math.max(0.1, ...D.truth.map(t => Math.max(...t.s))) : 1;
  const lo = clamp(Math.floor(Math.log10(Math.max(D.floor, 1e-12))), -4, 0);
  LIM = { ...L, c: [-0.3 * cm, 1.5 * cm], s: [-0.3 * sm, 1.3 * sm], relErr: [lo, 2.5], rounds: Math.max(60, clamp(Math.round(st.maxit), 2, 500) <= 60 ? 60 : 0) };
}
const colourFor = t => (t.base ? C['ink-300'] : COLOR[t.sp.key]);
const colourOf = i => (D.of[i] ? colourFor(D.of[i]) : DROPPED);
const compName = i => (D.of[i] ? D.of[i].sp.key : `${i + 1}`);
const residual = () => D.X.map((row, i) => { const e = Float64Array.from(row); for (let a = 0; a < D.n; a++) { const w = D.fin.C[a][i], s = D.fin.S[a]; for (let j = 0; j < M; j++) e[j] -= w * s[j]; } return e; });

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
function drawDataPanel() {
  const st = state.s, o = drawData($('cData'), { st, B: D.B, Xp: D.X, lim: LIM, view: st.view1, ylabel: 'signal / –' });
  $('subData').textContent = st.base === 'subtract' && st.view1 !== 'truth' ? `${o.sub.slice(0, -1)}, after a straight line through both ends of each spectrum was taken off.` : o.sub; legend($('legData'), o.leg);
}

const fitLegend = () => [['residual error', C['ink-700'], ''], [`the first ${D.n} of the SVD`, LEVEL, 'dashed'], ['where the run stopped', STOP, 'dot']];
function drawFit() {
  const cv = $('cRun'), L = LIM.relErr, xmax = Math.max(60, D.rounds), relErrs = D.relErrs;
  const lg = v => clamp(Math.log10(Math.max(v, 1e-300)), L[0], L[1]);
  const p = plot(cv, { x: [0, xmax], y: L, xlabel: 'round / –', ylabel: 'residual error / %', xticks: ticks(0, xmax, 6, v => v.toFixed(0)).filter(([v]) => v < xmax), yticks: LOG_TICKS.filter(([v]) => v >= L[0] && v <= L[1]), scale: SC() });
  p.line([0, xmax], [lg(D.floor), lg(D.floor)], LEVEL, CHART.lineThin, CHART.dash);
  p.line(relErrs.map((_, i) => i + 1), relErrs.map(lg), C['ink-700'], CHART.lineData);
  p.dot(relErrs.length, lg(relErrs[relErrs.length - 1]), STOP, 5);
  p.text(`${D.rounds} rounds`, Math.min(relErrs.length + 0.03 * xmax, 0.8 * xmax), lg(relErrs[relErrs.length - 1]) + 0.12 * (L[1] - L[0]), STOP, 'left');
  p.axes();
  $('subRun').textContent = D.stopped === 'tol' ? `Residual error after every round, log scale. Stopped by the tolerance after ${D.rounds} rounds.` : `Residual error after every round, log scale. Not settled after ${D.rounds} rounds, the most allowed.`;
  legend($('legRun'), fitLegend());
}
function drawResidual() {
  const st = state.s, ax = axOf(st), E = residual(), q = E.length;
  let mx = 0; for (const row of E) for (const x of row) mx = Math.max(mx, Math.abs(x));
  heatmap($('cRun'), { x: xRangeOf(st), y: [0, T_END], xlabel: ax.label, ylabel: XLAB_T, xticks: ax.ticks, yticks: T_TICKS, scale: SC() }, q, M, (i, j) => E[i][j], mx || 1);
  $('subRun').innerHTML = 'What the model leaves over, <b>E</b>, time upwards. Noise has no pattern; bands or stripes mean something is missing.';
  legend($('legRun'), MAP_LEGEND(mx || 1));
}
function drawMatrices() {
  const X = D.X, q = X.length, c = D.fin, n = D.n, E = residual();
  drawBlocks($('cRun'), [
    { label: 'X', role: 'data', rows: q, cols: M, h: 'q', w: 'm', at: (r, j) => X[r][j], max: LIM.map }, '≈',
    { label: 'C', role: 'score', rows: q, cols: n, h: 'q', w: 'n', at: (r, a) => c.C[a][r] }, ' ',
    { label: 'S^T^', role: 'load', rows: n, cols: M, h: 'n', w: 'm', at: (r, j) => c.S[r][j] }, '+',
    { label: 'E', role: 'data', rows: q, cols: M, h: 'q', w: 'm', at: (r, j) => E[r][j], max: LIM.map },
  ], { mode: 'numbers' });
  $('subRun').innerHTML = 'The data, the model <b>C</b> <b>S</b><sup>T</sup> at the end of the run and what it leaves over, on the colour scale of the data.';
  legend($('legRun'), BLOCK_LEGEND.slice(0, 2));
}
/** What the band test says of a region: one shape, two, or a bent path. */
const verdictOf = r => (!r.s.length ? 'too little signal' : r.moves ? 'bent: a band moves, or three species' : r.s[0] > 2 * r.level ? 'two shapes: two fixed bands, or a small shift' : 'one fixed band');
const rangeOf = r => `${D.B.grid[r.from].toFixed(0)}–${D.B.grid[r.to].toFixed(0)}`;
/**
 * Panel 2, "bands": the region that departs most from one fixed band. Every spectrum, scaled to the same area and
 * with the mean taken off, is one dot at its first two scores, on equal axes: dots within the noise for one fixed
 * band, a straight line for two fixed bands, an arc for a band that moves.
 */
function drawBands() {
  const cv = $('cRun'), r = [...D.bands].filter(b => b.s.length).sort((a, b) => b.s[0] / b.level - a.s[0] / a.level)[0];
  if (!r) { plot(cv, { x: [-1, 1], y: [-1, 1], xlabel: 'score 1 / –', ylabel: 'score 2 / –', xticks: [], yticks: [], scale: SC() }).axes(); $('subRun').textContent = 'No region with enough signal.'; legend($('legRun'), []); return; }
  // a singular value gathers all the spectra: for one dot, what noise reaches is smaller by the root of their number
  const dot = 2 * r.level / Math.sqrt(r.rows.length);
  const lim = 1.15 * Math.max(...r.scores.map(t => Math.max(Math.abs(t[0]), Math.abs(t[1]))), dot);
  const tk = ticks(-lim, lim, 4, v => (Math.abs(v) < 1e-12 ? '0' : `${v < 0 ? '−' : ''}${fmtS(Math.abs(v))}`));
  const p = plot(cv, { x: [-lim, lim], y: [-lim, lim], xlabel: 'score 1 / –', ylabel: 'score 2 / –', xticks: tk, yticks: tk, scale: SC() });
  p.hline(0); p.vline(0, C['line-zero'], 1, []);
  // what noise alone reaches, in both directions
  p.line([-dot, dot, dot, -dot, -dot], [-dot, -dot, dot, dot, -dot], LEVEL, CHART.lineThin, CHART.dash);
  p.line(r.scores.map(t => t[0]), r.scores.map(t => t[1]), C['data-faint'], CHART.lineThin);
  r.scores.forEach(t => p.dot(t[0], t[1], C['ink-700'], 2.5));
  p.dot(r.scores[0][0], r.scores[0][1], STOP, 5);
  p.axes();
  $('subRun').textContent = `Region ${rangeOf(r)}: ${verdictOf(r)}. One dot per spectrum, scaled to the same area.`;
  legend($('legRun'), [['a spectrum', C['ink-700'], 'dot'], ['the first one used', STOP, 'dot'], ['twice the noise', LEVEL, 'dashed']]);
}
function drawRun() {
  const v = state.s.view2;
  if (v === 'residual') drawResidual(); else if (v === 'matrices') drawMatrices(); else if (v === 'bands') drawBands(); else drawFit();
}

const curveLegend = () => [
  ...Array.from({ length: D.n }, (_, i) => D.of[i] && (D.of[i].base ? ['baseline', colourOf(i), ''] : [shortName(D.of[i].sp.label), colourOf(i), '', nameOf(state.s, state.s.species.findIndex(sp => sp.key === D.of[i].sp.key))])),
  // the components no species answers to share one entry: they are drawn in one grey
  (lone => lone.length > 0 && [`component${lone.length > 1 ? 's' : ''} ${lone.join(', ')}, no partner`, colourOf(lone[0] - 1), ''])(Array.from({ length: D.n }, (_, i) => i + 1).filter(i => !D.of[i - 1])),
  ['true', C['ink-500'], 'dashed'], ['negative', NEG, 'bar'], ...(state.s.spread ? [['range over 8 initial guesses', rgba(C['ink-700'], 0.16), 'bar']] : []),
];
/** Panels 3 and 4: the resolved curves over the true ones. Every true species is drawn, resolved or not. */
function drawCurves(cv, opts, xs, now, tru) {
  const p = plot(cv, { ...opts, scale: SC() });
  p.hline(0);
  for (let i = 0; i < D.n; i++) fillBetween(p, xs, now[i].map(v => Math.min(v, 0)), xs.map(() => 0), NEG);
  if (D.spread) D.truth.forEach((t, j) => { const b = D.spread.band[j][tru]; if (b) fillBetween(p, xs, b.min, b.max, rgba(colourFor(t), 0.16)); });
  for (const t of D.truth) p.line(xs, t[tru], colourFor(t), CHART.lineThin, CHART.dash);
  for (let i = 0; i < D.n; i++) p.line(xs, now[i], colourOf(i), CHART.lineData);
  p.axes();
}
function drawC() {
  drawCurves($('cC'), { x: [0, T_END], y: LIM.c, xlabel: XLAB_T, ylabel: 'concentration / –', xticks: T_TICKS, yticks: ticks(LIM.c[0], LIM.c[1], 4) }, D.B.ts, D.fin.C, 'c');
  $('subC').textContent = state.s.closure ? 'The profiles at the end of the run; under closure they add up to 1.' : 'The profiles at the end of the run.';
  legend($('legC'), curveLegend());
}
function drawS() {
  const st = state.s, ax = axOf(st);
  drawCurves($('cS'), { x: xRangeOf(st), y: LIM.s, xlabel: ax.label, ylabel: 'pure spectrum / –', xticks: ax.ticks, yticks: ticks(LIM.s[0], LIM.s[1], 4) }, D.B.grid, D.fin.S, 's');
  $('subS').textContent = st.known.length ? `The pure spectra at the end of the run; that of ${st.known.join(' and ')} was given.` : 'The pure spectra at the end of the run.';
  legend($('legS'), curveLegend());
}

function drawTable() {
  const st = state.s, c = D.fin, f3 = v => v.toFixed(3), f4 = v => v.toFixed(4);
  let rows = `<tr><th>the run</th><th>rounds</th><th>stopped by</th></tr>
    <tr><td></td><td>${D.rounds}</td><td>${D.stopped === 'tol' ? 'tolerance' : 'the limit'}</td></tr>
    <tr><th>residual error / %</th><th>at the end</th><th>SVD, ${D.n}</th></tr>
    <tr><td></td><td>${fmtPct(c.relErr)}</td><td>${fmtPct(D.floor)}</td></tr>
    <tr><td>8 guesses</td><td colspan="2">${D.spread ? `${fmtPct(D.spread.lo)} … ${fmtPct(D.spread.hi)}` : '–'}</td></tr>
    <tr><th>like the truth</th><th>profile</th><th>spectrum</th></tr>`;
  for (let i = 0; i < D.n; i++) {
    const t = D.of[i];
    rows += `<tr><td style="color:${colourOf(i)}">${t && t.base ? 'base' : compName(i)}</td><td>${t ? f3(congruence(c.C[i], t.c)) : '–'}</td><td>${t ? f3(congruence(c.S[i], t.s)) : '–'}</td></tr>`;
  }
  // fixed bands or a moving one: the first two singular values of every region over what noise gives
  rows += '<tr><th>bands, region</th><th>over the noise</th><th>reads as</th></tr>';
  for (const r of D.bands) rows += `<tr><td>${rangeOf(r)}</td><td>${r.s.length ? `${(r.s[0] / r.level).toFixed(1)} · ${(r.s[1] / r.level).toFixed(1)}` : '–'}</td><td title="${verdictOf(r)}">${!r.s.length ? '–' : r.moves ? 'bent' : r.s[0] > 2 * r.level ? 'two shapes' : 'one band'}</td></tr>`;
  rows += '<tr><th><i>k</i> / min⁻¹</th><th>fitted</th><th>true</th></tr>';
  for (let i = 0; i < NMAX - 1; i++) {
    const k = st.hard && c.ks ? c.ks[i] : null, t = D.trueK ? D.trueK[i] : null;
    rows += `<tr><td><i>k</i><sub>${i + 1}</sub></td><td>${k != null ? f4(k) : '–'}</td><td>${st.hard && k != null ? (t != null ? f4(t) : 'no such step') : '–'}</td></tr>`;
  }
  $('readout').innerHTML = rows;
  const notes = [];
  if (D.fallback) notes.push('Evolving factor analysis found no window for every species, so the run started from spectra taken from the data.');
  if (st.windows && !D.windows) notes.push('The windows are not applied: they need the EFA initial guess, a window for every species and no known spectrum.');
  if (st.base === 'component' && st.closure && st.baseClosure) notes.push('Closure counts the baseline as a species here, which it is not.');
  if (st.closure && st.norm) notes.push('Under closure the spectra are not scaled to a maximum of 1.');
  $('sideNote').innerHTML = `${notes.length ? `<b>${notes.join(' ')}</b> ` : ''}The residual error is the size of what the model leaves over, as a percentage of the size of the data; "SVD, ${D.n}" is the least ${D.n === 1 ? 'one component' : `${D.n} components`} can leave. "like the truth" is the cosine of the angle between a curve and the true one: 1 for the same shape, whatever the scale. "8 guesses" is the range of the residual error when the same run starts from eight different initial guesses (data, EFA, SVD and five random ones); the shaded ranges in panels 3 and 4 are what those runs returned. A true rate constant is shown where the species that are switched on form the consecutive steps the model assumes.`;
}

function draw() {
  if (D) { drawDataPanel(); drawRun(); drawC(); drawS(); drawTable(); }   // no result yet on the first load
  sums(); controls.refresh();
}
function update() { compute(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const data = dataControls(state, caseS);
const SOLVER_NAME = { nnls: 'ALS with NNLS', clip: 'ALS, negatives set to zero', minvol: 'ALS with NNLS and minimum volume' };
const BOOLS = ['nnC', 'nnS', 'norm', 'closure', 'unimodal', 'windows', 'hard'];
const sums = foldingGroups(() => {
  const st = state.s, on = [st.nnC && 'C ≥ 0', st.nnS && 'S ≥ 0', st.closure && 'closure', st.unimodal && 'one maximum', windowsOn(st) && 'windows', st.hard && 'kinetics', st.known.length && `known ${st.known.join(', ')}`, st.base !== 'none' && `baseline ${st.base === 'subtract' ? 'subtracted' : 'component'}`].filter(Boolean);
  return {
    case: `${state.idx + 1} · ${CASES[state.idx].title}`,
    run: `<i>N</i> = ${st.n} · guess: ${{ data: 'data', efa: 'EFA', svd: 'SVD', random: 'random' }[st.init]} · ${st.tol.toPrecision(1)} %`,
    constraints: on.join(' · ') || 'none',
    ...data.summaries(),
  };
});
const logBind = (key, label, unit, lo, hi, def) => ({ label, unit, ...log(lo, hi), get: () => state.s[key], set: v => { state.s[key] = clamp(v, lo, hi); }, caseV: () => caseS()[key], def, redraw: 'update' });
function bindOf(key) {
  const b = data.bind(key);
  if (b) return b;
  if (key === 'tol') return logBind('tol', 'stop tolerance', '%', 0.001, 1, 0.1);
  if (key === 'lambda') return { ...logBind('lambda', 'volume weight <i>λ</i>', '', 1e-4, 0.1, 0.01), off: () => state.s.solver !== 'minvol' };
  if (key === 'maxit') return { label: 'most rounds', unit: '', ...lin(10, 500, 10, 0), get: () => state.s.maxit, set: v => { state.s.maxit = clamp(Math.round(v), 2, 500); }, caseV: () => caseS().maxit, def: 200, redraw: 'update' };
  throw new Error(`no control ${key}`);
}
const controls = valueControls({
  bindOf, update, draw,
  after: () => {
    if (!state.s) return;
    const st = state.s;
    setSeg($('nSeg'), st.n); setSeg($('initSeg'), st.init); $('solver').value = st.solver;
    for (const k of BOOLS) setSeg($(k), st[k] ? 1 : 0);
    setSeg($('baseSeg'), st.base); setSeg($('spread'), st.spread ? 1 : 0);
    // the choices for the baseline as a component act only while it is one
    setSeg($('baseHeld'), st.baseHeld ? 1 : 0); setSeg($('baseClosure'), st.baseClosure ? 1 : 0);
    $('baseNeg').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(!(b.dataset.v === 'c' ? st.baseNNc : st.baseNNs))));
    for (const id of ['baseHeld', 'baseNeg', 'baseClosure']) { $(id).querySelectorAll('button').forEach(b => { b.disabled = st.base !== 'component'; }); $(id).title = st.base === 'component' ? '' : 'Acts when the baseline is one more component'; }
    for (const k of ['view1', 'view2']) setSeg($(k), st[k]);
    $('reguess').disabled = st.init !== 'random';
    // what cannot act at the moment is greyed, with the reason on hover; its value stays
    const winOk = st.init === 'efa' && !st.known.length && st.base !== 'component';
    $('windows').querySelectorAll('button').forEach(b => { b.disabled = !winOk; });
    $('windows').title = winOk ? '' : 'Windows come from evolving factor analysis: they need the EFA initial guess and no known spectrum or baseline component';
    $('norm').querySelectorAll('button').forEach(b => { b.disabled = st.closure; });
    $('norm').title = st.closure ? 'Closure sets the scale itself' : '';
    $('knownSeg').querySelectorAll('button').forEach(b => {
      const sp = st.species.find(x => x.key === b.dataset.v);
      b.setAttribute('aria-pressed', String(st.known.includes(b.dataset.v)));
      b.disabled = !sp.on;
    });
    data.refresh();
  },
});
data.attach(controls, { update, changed: () => page.markChanged(), labels: () => { drawDataPanel(); drawC(); drawS(); }, relimit: () => { compute(true); page.markChanged(); } });

segClick('nSeg', v => { state.s.n = clamp(+v, 1, NMAX); update(); });
segClick('initSeg', v => { state.s.init = v; update(); });
for (const k of BOOLS) segClick(k, v => { state.s[k] = v === '1'; if (k === 'closure') { compute(true); page.markChanged(); } else update(); });
segClick('baseSeg', v => { state.s.base = v; compute(true); page.markChanged(); });
segClick('baseHeld', v => { state.s.baseHeld = v === '1'; update(); });
segClick('baseClosure', v => { state.s.baseClosure = v === '1'; update(); });
segClick('baseNeg', v => { const k = v === 'c' ? 'baseNNc' : 'baseNNs'; state.s[k] = !state.s[k]; update(); });
segClick('spread', v => { state.s.spread = v === '1'; compute(); });
segClick('knownSeg', v => { const i = state.s.known.indexOf(v); if (i < 0) state.s.known.push(v); else state.s.known.splice(i, 1); state.s.known.sort(); update(); });
for (const k of ['view1', 'view2']) segClick(k, x => { state.s[k] = x; draw(); });
$('solver').innerHTML = Object.entries(SOLVER_NAME).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
$('solver').addEventListener('change', e => { state.s.solver = e.target.value; update(); });
$('reguess').addEventListener('click', () => { state.gseed += 1; update(); });

/* ---------------------------------------------------------------------------
   Panels and the rail
   --------------------------------------------------------------------------- */
function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const st = state.s, changed = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }),
      `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1} · ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changed ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changed }), rail.rule,
    rail.fly('n', rail.btn('nFly', `N${st.n}`, 'Components', { text: true }),
      `<div class="fly-title">Components <i>N</i></div>${Array.from({ length: NMAX }, (_, i) => rail.item('n', i + 1, `N = ${i + 1}`, i + 1 === st.n)).join('')}`),
    rail.btn('closure', 'Σ', `Closure: ${st.closure ? 'on' : 'off'}. Click to switch`, { text: true, on: st.closure }),
    rail.btn('hard', 'k', `Kinetic model: ${st.hard ? 'on' : 'off'}. Click to switch`, { text: true, on: st.hard }), rail.rule,
    ...st.species.map((sp, i) => rail.btn(`sp${i}`, sp.key, `${nameOf(st, i)}: ${sp.on ? 'on. Click to switch off' : 'off. Click to switch on'}`, { text: true, on: sp.on, style: `--c:${COLOR[sp.key]}` })),
    rail.rule, rail.btn('reseed', '⟳', 'New noise', { text: true }),
  ].join('');
}
function onRail(r, b) {
  if (r === 'n') { state.s.n = +b.dataset.v; update(); return; }
  if (r === 'closure') { state.s.closure = !state.s.closure; compute(true); page.markChanged(); return; }
  if (r === 'hard') { state.s.hard = !state.s.hard; update(); return; }
  if (r === 'reseed') { state.seed += 1; update(); return; }
  if (r.startsWith('sp')) { const sp = state.s.species[+r.slice(2)]; sp.on = !sp.on; data.renderSpecies(); update(); }
}

/** state.s is new: a case picked or reset, or data carried from another page. */
function apply() {
  data.renderSpecies();
  compute(true);
}
const page = casePage({
  state, cases: CASES, displayOnly: DISPLAY_ONLY, dropParams: ['data', 'n'], apply, draw, changed: () => data.refresh(), renderRail, onRail,
  general: GENERAL, equations: EQUATIONS, sources: SOURCES,
});

$('knownSeg').innerHTML = DATA_BASE.species.map(sp => `<button type="button" data-v="${sp.key}" title="The spectrum of ${sp.key} is known and held">${sp.key}</button>`).join('');
controls.fill(document);
const carried = carriedData(), nCarried = parseInt(new URLSearchParams(location.search).get('n'), 10);
if (carried) carried.n = clamp(nCarried >= 1 ? nCarried : (carried.species ?? []).filter(sp => sp.on).length || 1, 1, NMAX);
page.start(carried);
