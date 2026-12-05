/**
 * MCR-ALS · Solvers Compared: the four solvers of ../als.js on the same
 * data, from the same initial guess, with the same budget of rounds. Four
 * panels, four aspects, all four solvers in each: the lack of fit over the
 * run, the likeness to the truth over the run, what each makes of one
 * species, and how much each depends on the initial guess. See the comment
 * block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { plot, ticks } from '../../../../assets/plot.js';
import { renderCitations } from '../../../../assets/cite.js';
import { svd } from '../../../../assets/linalg.js';
import {
  fitWorkbench, initWorkbench, valueControls, foldingGroups, caseSelector,
  setSeg, rail, clamp, reserveLegends,
} from '../../../../assets/workbench.js';
import { T_END, build } from '../../rank/mixture.js';
import {
  $, clone, SOURCES as COMMON_SOURCES, DATA_BASE, caseOf, COLOR, DROPPED, LEVEL,
  fmtPct, SC, T_TICKS, XLAB_T, LOG_TICKS, legend, legendHtml, lin, axOf, xRangeOf,
  dataLimits, dataControls, carriedData, nameOf, callout, frac, EQ_BILINEAR,
} from '../../rank/common.js';
import { run, match, congruence, volume } from '../als.js';

initShell({ page: 'demo', views: true });

const SOURCES = {
  ...COMMON_SOURCES,
  tauler: { key: 'Tauler.MultivariateCurveResolution.1995', journal: 'Chemom. Intell. Lab. Syst.' },
  bro: { key: 'Bro.FastNonnegativityconstrainedLeast.1997', journal: 'J. Chemom.' },
  vasudevan: { key: 'Vasudevan.ClassicalMCRALSMinimumVolume.2025' },
  lin: { key: 'Lin.ProjectedGradientMethods.2007', journal: 'Neural Comput.' },
};

/* ---------------------------------------------------------------------------
   Settings: the data (rank/common.js) plus
     n       number of components
     init    'data' | 'efa' | 'svd' | 'random', the same for all four
     rounds  the budget of rounds, the same for all four
     stop    'rounds' (every solver uses the whole budget) | 'tol' (each stops
             when a round changes its lack of fit by less than tol % of its value)
     tol     that tolerance
     lambda  the weight of the volume term of the fourth solver
     sp      the species panel 3 shows, by key (display only)
     view    panel 3 shows its 'spectrum' or its 'profile' (display only)
   --------------------------------------------------------------------------- */
const NMAX = 4;
const SOLVERS = [['clip', 'ALS, negatives set to zero', 'ALS + zero'], ['nnls', 'ALS with NNLS', 'ALS + NNLS'], ['pg', 'projected gradient', 'gradient'], ['minvol', 'ALS with NNLS and minimum volume', 'min volume']];
/* one colour per solver, the same in every panel (the species have no colour on this page) */
const SCOL = [C['data-static'], C['ink-900'], C['data-off'], C['data-highlight']];
/* the initial guesses of panel 4 */
const GUESSES = [['data', 1], ['svd', 1], ['random', 1], ['random', 2], ['random', 3]];
const base = { ...clone(DATA_BASE), noise: 0.004, n: 2, init: 'random', rounds: 100, stop: 'rounds', tol: 0.1, lambda: 0.01, sp: 'B', view: 'spectrum' };
const DISPLAY_ONLY = ['view', 'sp'];
const cs = (o, f) => caseOf(base, o, f);
const NO_C = { C: { on: false, k: 0 } };

const CASES = [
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

const EQUATIONS = [
  EQ_BILINEAR,
  callout({
    title: 'What the Four Have in Common',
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
  <p>Panel 1 is the lack of fit over the run: how fast each gets there and where it ends. Panel 2 is something a measurement cannot show: how like the truth the worst resolved spectrum is, round by round. A solver can have the best fit and not the best answer. Panel 3 is what each solver makes of one species, its spectrum or its profile, over the true one; choose the species on the left. Panel 4 runs every solver from five initial guesses to its stop and marks where each ends: a solver whose points lie on top of each other does not care where it started.</p>
  <p>The table on the right has the numbers: rounds, time in this browser, lack of fit, likeness of the worst spectrum and the volume the spectra span. The time is measured on this machine and changes from run to run. On data this small a gradient round costs about as much as a least-squares round, so what shows is only how many more rounds the gradient needs.</p>
  <h2>Using the Plots</h2>
  <p>Every setting is on the left and stays there; a case only sets values, hover it for what it shows. Panel 4 is redrawn a moment after the others, because it takes twenty runs.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null, seed: 1, gseed: 1 };
let D = null, LIM = null;
const rgba = (hex, al) => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},${al})`;

function compute() {
  const st = state.s, B = build(st, state.seed), n = clamp(st.n, 1, NMAX);
  const s = svd(B.X).s, tot = s.reduce((a, x) => a + x * x, 0);
  const truth = st.species.filter(sp => sp.on).map(sp => {
    const mx = Math.max(...B.pure[sp.key]) || 1;
    return { sp, c: B.prof[sp.key].map(x => x * mx), s: B.pure[sp.key].map(x => x / mx) };
  });
  const runs = SOLVERS.map(([solver]) => {
    const t0 = performance.now();
    const tr = run(B.X, { n, init: st.init, seed: state.gseed, noise: st.noise, thr: 2, solver, lambda: st.lambda, iters: clamp(Math.round(st.rounds), 2, 500), tol: st.stop === 'tol' ? st.tol : null });
    const ms = performance.now() - t0, fin = tr[tr.length - 1], of = match(fin.S, truth.map(t => t.s)).map(j => (j < 0 ? null : truth[j]));
    const like = of.map((t, i) => (t ? congruence(fin.S[i], t.s) : null)).filter(v => v != null);
    // how like the truth the worst spectrum is after every round, with the pairing of the end
    const ends = tr.filter(t => t.kind === 'conS'), worstOf = S => { const v = of.map((t, i) => (t ? congruence(S[i], t.s) : null)).filter(x => x != null); return v.length ? Math.min(...v) : null; };
    return { solver, tr, fin, of, ms, rounds: tr.rounds, lofs: ends.map(t => t.lof), likes: ends.map(t => worstOf(t.S)), worst: like.length ? Math.min(...like) : null, vol: volume(fin.S) };
  });
  if (!truth.some(t => t.sp.key === st.sp)) st.sp = truth[truth.length > 1 ? 1 : 0]?.sp.key ?? 'A';
  D = { B, n, truth, runs, spread: null, floor: tot > 0 ? 100 * Math.sqrt(s.slice(n).reduce((a, x) => a + x * x, 0) / tot) : 0 };
}
/** Panel 4: every solver from five initial guesses, each run to its stop (0.1 % by default, or the whole budget if smaller): the worst-spectrum likeness and the lack of fit at the end. */
function computeSpread() {
  const st = state.s, truthS = D.truth.map(t => t.s);
  D.spread = SOLVERS.map(([solver]) => GUESSES.map(([init, seed]) => {
    const tr = run(D.B.X, { n: D.n, init, seed, noise: st.noise, thr: 2, solver, lambda: st.lambda, iters: clamp(Math.round(st.rounds), 2, 500), tol: st.stop === 'tol' ? st.tol : 0.1 });
    const fin = tr[tr.length - 1], v = match(fin.S, truthS).map((j, i) => (j < 0 ? null : congruence(fin.S[i], truthS[j]))).filter(x => x != null);
    return { like: v.length ? Math.min(...v) : null, lof: fin.lof };
  }));
}
let spreadTimer = null;
/** The twenty runs of panel 4 are started a moment after the last change, so a slider stays smooth. */
function spreadSoon() {
  clearTimeout(spreadTimer);
  spreadTimer = setTimeout(() => { computeSpread(); drawGuess(); }, 250);
}
function limits() {
  const L = dataLimits(D.B.X, D.B.pure), cm = Math.max(0.1, ...D.truth.map(t => Math.max(...t.c)));
  LIM = { ...L, c: [-0.3 * cm, 1.5 * cm], s: [-0.3, 1.3], lof: [clamp(Math.floor(Math.log10(Math.max(D.floor, 1e-12))), -4, 0), 2.5] };
}

/* ---------------------------------------------------------------------------
   Drawing: one panel per solver
   --------------------------------------------------------------------------- */
const solverLegend = () => SOLVERS.map(([, , short], k) => [short, SCOL[k], '']);
const LIKE = [0.5, 1.03];
const roundsAxis = () => { const xmax = clamp(Math.round(state.s.rounds), 2, 500); return { xmax, xticks: ticks(0, xmax, 5, v => v.toFixed(0)).filter(([v]) => v < xmax) }; };
function drawFit() {
  const L = LIM.lof, { xmax, xticks } = roundsAxis(), lg = v => clamp(Math.log10(Math.max(v, 1e-300)), L[0], L[1]);
  const p = plot($('c0'), { x: [0, xmax], y: L, xlabel: 'round / –', ylabel: 'lack of fit / %', xticks, yticks: LOG_TICKS.filter(([v]) => v >= L[0] && v <= L[1]), scale: SC() });
  p.line([0, xmax], [lg(D.floor), lg(D.floor)], LEVEL, CHART.lineThin, CHART.dash);
  D.runs.forEach((r, k) => { p.line(r.lofs.map((_, i) => i + 1), r.lofs.map(lg), SCOL[k], CHART.lineData); p.dot(r.lofs.length, lg(r.lofs[r.lofs.length - 1]), SCOL[k], 4); });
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
  $('sub2').textContent = t ? `The ${prof ? 'profile' : 'spectrum'} each solver gives ${nameOf(st, st.species.indexOf(t.sp))}, over the true one.` : 'No species is switched on.';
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
  $('readout').innerHTML = `<tr><th>solver</th><th>rounds</th><th>ms</th><th>LoF / %</th><th>worst <b>s</b></th><th>volume</th></tr>${
    D.runs.map((r, k) => `<tr><td style="color:${SCOL[k]}">${['zero', 'NNLS', 'grad.', 'min vol'][k]}</td><td>${r.rounds}</td><td>${r.ms < 10 ? r.ms.toFixed(1) : r.ms.toFixed(0)}</td><td>${fmtPct(r.fin.lof)}</td><td>${f3(r.worst)}</td><td>${r.vol.toPrecision(3)}</td></tr>`).join('')
  }<tr><td>SVD</td><td></td><td></td><td>${fmtPct(D.floor)}</td><td></td><td></td></tr>`;
  $('sideNote').innerHTML = `The rows are the four solvers (ALS with negatives set to zero, ALS with NNLS, projected gradient, minimum volume), for the run from the initial guess chosen on the left. "ms" is the time the run took in this browser, and changes from run to run. "LoF" is the lack of fit at the end; the last row is the least ${D.n === 1 ? 'one component' : `${D.n} components`} can leave. "worst <b>s</b>" is how like its true spectrum the worst resolved spectrum is (1: the same shape). "volume" is √det(<b>S</b> <b>S</b><sup>T</sup>): small when the spectra are alike.`;
}
function draw() {
  reserveLegends([legendHtml([...solverLegend(), [`the first ${D.n} of the SVD`, LEVEL, 'dashed']])]);
  drawFit(); drawLike(); drawSpecies(); drawGuess();
  drawTable(); sums(); controls.refresh();
}
function update() { compute(); draw(); markChanged(); spreadSoon(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const snap = s => JSON.stringify(Object.fromEntries(Object.entries(s).filter(([k]) => !DISPLAY_ONLY.includes(k))));
const caseS = () => CASES[state.idx].s;
const data = dataControls(state, caseS);
function markChanged() { selector.changed(snap(state.s) !== snap(caseS())); data.refresh(); renderRail(); }
const sums = foldingGroups(() => {
  const st = state.s;
  return {
    case: `${state.idx + 1} · ${CASES[state.idx].title}`,
    show: `${st.sp} · ${st.view}`,
    run: `<i>N</i> = ${st.n} · guess: ${{ data: 'data', efa: 'EFA', svd: 'SVD', random: 'random' }[st.init]} · ${st.rounds} rounds${st.stop === 'tol' ? ` or ${st.tol.toPrecision(1)} %` : ''}`,
    ...data.summaries(),
  };
});
const logBind = (key, label, unit, lo, hi, def, off) => {
  const a = Math.log10(lo), span = Math.log10(hi) - a;
  return { label, unit, min: 0, max: 40, step: 1, toR: v => Math.round(40 * (Math.log10(clamp(v, lo, hi)) - a) / span), fromR: r => 10 ** (a + span * r / 40), fmt: v => (+v).toPrecision(2), get: () => state.s[key], set: v => { state.s[key] = clamp(v, lo, hi); }, caseV: () => caseS()[key], def, off, redraw: 'update' };
};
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
data.attach(controls, { update, changed: markChanged, labels: draw, relimit: () => { compute(); limits(); draw(); markChanged(); spreadSoon(); } });

const segClick = (id, fn) => $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) fn(b.dataset.v); });
segClick('nSeg', v => { state.s.n = clamp(+v, 1, NMAX); update(); });
segClick('initSeg', v => { state.s.init = v; update(); });
segClick('stopSeg', v => { state.s.stop = v; update(); });
segClick('view', v => { state.s.view = v; draw(); });
segClick('spSeg', v => { state.s.sp = v; draw(); });
$('reguess').addEventListener('click', () => { state.gseed += 1; update(); });
$('resetCase').addEventListener('click', () => selectCase(state.idx, false));

function renderRail() {
  if (panels.left || !state.s) { $('rail').innerHTML = ''; return; }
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
$('rail').addEventListener('click', e => {
  const b = e.target.closest('[data-r]');
  if (!b) return;
  const r = b.dataset.r;
  rail.open = null;
  if (r === 'open') { panels.left = true; panels.set(); return; }
  if (r === 'case') { selectCase(+b.dataset.v); return; }
  if (r === 'reset') { selectCase(state.idx, false); return; }
  if (r === 'view') { state.s.view = b.dataset.v; draw(); renderRail(); return; }
  if (r === 'reguess') { state.gseed += 1; update(); }
});

const panels = initWorkbench({ redraw: draw, renderRail });
const selector = caseSelector({ list: CASES, onSelect: i => selectCase(i) });

function selectCase(idx, push = true, carried = null) {
  state.idx = idx;
  state.s = { ...clone(CASES[idx].s), ...(carried ? clone(carried) : {}) };
  selector.mark(idx);
  data.renderSpecies();
  compute(); limits(); spreadSoon();
  if (push) { try { const u = new URL(location.href); u.searchParams.set('case', CASES[idx].id); u.searchParams.delete('data'); history.replaceState(null, '', u); } catch { /* not essential */ } }
  draw(); markChanged();
}

$('general').innerHTML = GENERAL;
$('equations').innerHTML = `<h2>Equations</h2>${EQUATIONS.join('')}`;
$('caseTexts').innerHTML = CASES.map(c => `<div>${c.text}</div>`).join('');
state.s = clone(CASES[state.idx].s);
controls.fill(document);
const wanted = new URLSearchParams(location.search).get('case');
const start = CASES.findIndex(c => c.id === wanted);
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
  fitWorkbench();
  selectCase(start < 0 ? state.idx : start, false, carriedData());
  renderCitations([$('general'), $('equations'), $('caseTexts')], $('refs'), SOURCES);
});
