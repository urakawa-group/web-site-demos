/**
 * Lineshapes | When Lines Overlap: the page. State, controls, drawing and play; the numbers come from model.js. See
 * the comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { CHART } from '../../../../assets/tokens.js';
import { eqNumber, onPanel } from '../../../../assets/formulas.js';
import { plot, ticks } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, layout, casePage, segClick, SC, $, lin, log, clamp, dragRuler, grip, rail, tipRow, tableHead as head, tableGroup } from '../../../../assets/workbench.js';
import { SHAPES, KINDS, paramOf, shortName } from '../lines.js';
import { SOURCES, EQ_OF, EQ_TWO_LINES, EQ_DROP_LINE, num } from '../equations.js';
import { LOOK, nameLines, cornerNames, sweeper, playSwitch, TEMPO } from '../draw.js';
import { CASES, DISPLAY_ONLY, LIMITS, X_RANGE, solve } from './model.js';

initShell({ page: 'demo' });
layout();

const TWO = 'Two Lines and Their Sum', DROP = 'Drop Line';
const EQUATIONS = [onPanel(EQ_TWO_LINES, [1, 2, 3]), onPanel(EQ_DROP_LINE, 4), ...KINDS.map(k => EQ_OF[k])];
const GENERAL = `<h2>What This Page Shows</h2>
  <p>Two lines of one shape, A with its maximum at 0 and width 1, B at a distance <i>d</i> from it, right of A when positive and left when negative, with its own height or area and width. Only their sum is measured. Panel 1 is the two lines and the sum; panels 2 to 4 follow the sum over every distance from −3 to 3 widths: how deep the dip between its maxima is, where its maxima are against where the lines are, and what a drop line at the valley gives each line.</p>
  <p>The distance at which a sum first shows two maxima depends on the shape, not only on the width: a Lorentzian is narrower at the top than a Gaussian of the same width and shows two maxima sooner, but its tails reach farther into the neighbour. A maximum that can be seen is not a line that can be measured.</p>
  <h2>Using the Plots</h2>
  <p>The switch on panel 1 shows the first or the second derivative of the lines instead. The second derivative is the usual way to find a line hidden under another: a line too close to show a maximum of its own can still give the sum a dip of its own there (green marks).</p>
  <p>Play moves B from −3 to 3 and back, slowly or fast; or drag the green ruler in panel 2, 3 or 4. In panel 1 the dots are the maxima of the sum and the green dot with its dashed line the valley and its drop line. Pick the shape and set where B is, its height or area and its width on the left. For a shape that leans to one side, B in front of A and B in its tail are not the same. A case only sets values; hover it for what it shows.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null };
const cache = new Map();
let R = null;
function compute() { R = solve(state.s, cache); }

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
const lab = (v, d = 1) => String(+v.toFixed(d)), D = [-3, 3];
const plots = {};
/** +1 when B is right of A, −1 when left: the names go on the outer side of each line. */
const outer = () => (state.s.separation < 0 ? -1 : 1);
const rulerAt = (p, top) => { const d = state.s.separation; p.line([d, d], top, LOOK.now, 1.2, [4, 3]); };

/** The shape and its parameters, as the name in the corner of the panels. */
const title = () => [shortName(state.s.kind), ...SHAPES[state.s.kind].params.map(q => `${q.sym} = ${state.s[q.key].toFixed(q.d)}`)].join(', ');

/** Panel 1: the lines and their sum, or the first or second derivative of each. */
const drawPanel1 = (cv, sc) => (state.s.view === 'sum' ? drawPair(cv, sc) : drawSlopes(cv, sc));

/** Panel 1, derivatives: of A, B and the sum; in the second, the dips of the sum marked, one per line it holds. */
function drawSlopes(cv, sc) {
  const key = state.s.view === 'first' ? 'first' : 'second', peak = ys => ys.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const lim = 1.1 * (peak(R.slopes.A[key]) + peak(R.slopes.B[key]));   // A and B keep their shape as d changes, so the axis stays
  const p = plot(cv, { x: X_RANGE, y: [-lim, lim], xlabel: '*x* / *w*_A_', ylabel: key === 'first' ? 'd*y*/d*x* / –' : 'd^2^*y*/d*x*^2^ / –', xticks: ticks(...X_RANGE, 8, v => lab(v)), yticks: ticks(-lim, lim, 4, v => String(+v.toPrecision(2))), scale: sc });
  p.hline(0, LOOK.reference, 1);
  p.line(R.xs, R.slopes.A[key], LOOK.a, CHART.lineThin);
  p.line(R.xs, R.slopes.B[key], LOOK.b, CHART.lineThin);
  p.line(R.xs, R.slopes.sum[key], LOOK.sum, CHART.lineData * 1.4);
  if (key === 'second') for (const x of R.hidden) { p.line([x, x], [-lim, -0.85 * lim], LOOK.now, 2); }
  cornerNames(p, [[title(), LOOK.sum], [`${key} derivative`, LOOK.data]]);
  const o = outer();
  nameLines(p, [{ xs: R.xs, ys: R.slopes.A[key], at: -0.9 * o, text: 'A', color: LOOK.a, align: o > 0 ? 'right' : 'left' }, { xs: R.xs, ys: R.slopes.B[key], at: state.s.separation + 1.1 * o * state.s.widthRatio, text: 'B', color: LOOK.b, align: o > 0 ? 'left' : 'right' }]);
  p.axes();
  plots.pair = p;
}

/** Panel 1, lines: A, B and their sum; maxima of the sum as dots, the valley and its drop line in green. */
function drawPair(cv, sc) {
  const s = state.s, hA = s.scale === 'height' ? 1 : R.line.height, hB = s.scale === 'height' ? s.ratio : R.line.height * s.ratio / s.widthRatio, top = 1.08 * (hA + hB);
  const p = plot(cv, { x: X_RANGE, y: [0, top], xlabel: '*x* / *w*_A_', ylabel: 'height / –', xticks: ticks(...X_RANGE, 8, v => lab(v)), yticks: ticks(0, top, 5, v => lab(v, 2)), scale: sc });
  p.line(R.xs, R.A, LOOK.a, CHART.lineData);
  p.line(R.xs, R.B, LOOK.b, CHART.lineData);
  p.line(R.xs, R.sum, LOOK.sum, CHART.lineData * 1.4);
  if (R.now.valley != null) {
    const i = Math.round((R.now.valley - X_RANGE[0]) * 100);
    p.line([R.now.valley, R.now.valley], [0, R.sum[i]], LOOK.now, 1.2, [4, 3]);
    p.dot(R.now.valley, R.sum[i], LOOK.now);
  }
  for (const m of R.now.maxima) p.dot(m, R.sum[Math.round((m - X_RANGE[0]) * 100)], LOOK.sum);
  const o = outer(), side = o > 0 ? ['right', 'left'] : ['left', 'right'];
  nameLines(p, [{ xs: R.xs, ys: R.A, at: -0.9 * o, text: 'A', color: LOOK.a, align: side[0] }, { xs: R.xs, ys: R.B, at: s.separation + 0.9 * o * s.widthRatio, text: 'B', color: LOOK.b, align: side[1] }, { xs: R.xs, ys: R.sum, at: s.separation + 1.6 * o * s.widthRatio, text: 'sum', color: LOOK.sum, align: side[1] }]);
  cornerNames(p, [[title(), LOOK.sum]]);
  p.axes();
  plots.pair = p;
}

/** Panel 2: depth of the dip over the distance, for the shape and the two references. */
function drawDip(cv, sc) {
  const p = plot(cv, { x: D, y: [0, 1], xlabel: 'distance *d* / *w*_A_', ylabel: 'dip / –', xticks: ticks(...D, 6, v => lab(v)), yticks: ticks(0, 1, 5, v => lab(v)), scale: sc });
  const refs = ['gaussian', 'lorentzian'].filter(k => k !== state.s.kind);   // a reference equal to the shape is not drawn twice
  if (refs.includes('gaussian')) p.line(R.separations, R.dips.gaussian, LOOK.reference, CHART.lineThin, LOOK.gaussianDash);
  if (refs.includes('lorentzian')) p.line(R.separations, R.dips.lorentzian, LOOK.reference, CHART.lineThin, LOOK.lorentzianDash);
  p.line(R.separations, R.dips.line, LOOK.sum, CHART.lineData * 1.4);
  if (Number.isFinite(R.resolved.line)) { p.line([R.resolved.line, R.resolved.line], [0, 0.06], LOOK.sum, 1.5); p.text(`${num(R.resolved.line, 2)}`, R.resolved.line + Math.sign(R.resolved.line) * 0.04, 0.05, LOOK.sum, R.resolved.line < 0 ? 'right' : 'left'); }
  rulerAt(p, [0, 1]); p.dot(state.s.separation, R.now.dip, LOOK.sum);
  cornerNames(p, [[title(), LOOK.sum]]);
  nameLines(p, [{ xs: R.separations, ys: R.dips.lorentzian, at: 2.7, text: 'Lorentzian', color: LOOK.reference, below: true }, { xs: R.separations, ys: R.dips.gaussian, at: 2.2, text: 'Gaussian', color: LOOK.reference, align: 'right' }].filter(it => refs.includes(it.text.toLowerCase())));
  p.axes(); grip(p, p.X(state.s.separation), LOOK.now);
  plots.dip = p;
}

/** Panel 3: the maxima of the sum over the distance, against where A and B really are. */
function drawMaxima(cv, sc) {
  const p = plot(cv, { x: D, y: [-3.5, 3.5], xlabel: 'distance *d* / *w*_A_', ylabel: 'position / *w*_A_', xticks: ticks(...D, 6, v => lab(v)), yticks: ticks(-3, 3, 6, v => lab(v)), scale: sc });
  p.line(D, [0, 0], LOOK.a, CHART.lineThin, CHART.dash);
  p.line(D, D, LOOK.b, CHART.lineThin, CHART.dash);
  R.sweep.forEach((q, i) => { for (const m of q.maxima) p.dot(R.separations[i], m, LOOK.sum, 2); });
  rulerAt(p, [-3.5, 3.5]);
  for (const m of R.now.maxima) p.dot(state.s.separation, m, LOOK.now, 4.5);
  nameLines(p, [{ xs: D, ys: [0, 0], at: 2.6, text: 'A', color: LOOK.a, below: true }, { xs: D, ys: D, at: 2.4, text: 'B', color: LOOK.b, align: 'right' }]);
  cornerNames(p, [['maxima of the sum', LOOK.sum]]);
  p.axes(); grip(p, p.X(state.s.separation), LOOK.now);
  plots.maxima = p;
}

/** Panel 4: what a drop line at the valley gives each line, as a share of its true area. */
function drawSplit(cv, sc) {
  const p = plot(cv, { x: D, y: [0, 2], xlabel: 'distance *d* / *w*_A_', ylabel: 'drop-line area / true area', xticks: ticks(...D, 6, v => lab(v)), yticks: ticks(0, 2, 4, v => lab(v)), scale: sc });
  p.hline(1, LOOK.reference, 1);
  for (const [k, color] of [['a', LOOK.a], ['b', LOOK.b]]) {
    // a line only where the sum has a valley: runs of separations with a split
    let run = [];
    const flush = () => { if (run.length > 1) p.line(run.map(q => q[0]), run.map(q => q[1]), color, CHART.lineData); run = []; };
    R.split.forEach((q, i) => { if (q) run.push([R.separations[i], Math.min(q[k], 2.5)]); else flush(); });
    flush();
    if (R.splitNow) p.dot(state.s.separation, R.splitNow[k], color);
  }
  // the names on the two lines, where they have a value
  const named = k => { const xs = [], ys = []; R.split.forEach((q, i) => { if (q) { xs.push(R.separations[i]); ys.push(Math.min(q[k], 2.5)); } }); return { xs, ys }; };
  // each name on the side of its line away from the other, where the two are farthest apart
  const A = named('a'), B = named('b');
  let at = A.xs[0] ?? 2, gap = -1;
  A.xs.forEach((x, i) => { const g = Math.abs(A.ys[i] - B.ys[i]); if (g > gap && outer() * x > 0.3 && outer() * x < 2.6) { gap = g; at = x; } });
  const aAbove = A.ys[A.xs.indexOf(at)] >= B.ys[B.xs.indexOf(at)];
  nameLines(p, [{ ...A, at, text: 'A', color: LOOK.a, align: 'left', below: !aAbove }, { ...B, at, text: 'B', color: LOOK.b, align: 'left', below: aAbove }]);
  rulerAt(p, [0, 2]);
  if (!R.splitNow) p.text('one maximum: no valley to drop a line from', 0, 1.7, LOOK.data, 'center', undefined, false);
  p.axes(); grip(p, p.X(state.s.separation), LOOK.now);
  plots.split = p;
}

function drawPanels() {
  const sc = SC(), name = shortName(state.s.kind);
  drawPanel1($('cPair'), sc); drawDip($('cDip'), sc); drawMaxima($('cMaxima'), sc); drawSplit($('cSplit'), sc);
  $('subPair').innerHTML = state.s.view !== 'sum' ? `The ${state.s.view} derivative of A, B and their sum.${state.s.view === 'second' ? ' Green: the dips of the sum, one for every line it can resolve.' : ''}` : `Two ${name} lines${state.s.scale === 'area' ? ', A of area 1,' : ''} and their sum, with ${R.now.maxima.length === 1 ? 'one maximum' : `${R.now.maxima.length} maxima`}. Dots: the maxima; green: the valley and its drop line.`;
  $('subDip').innerHTML = 'How far the sum falls between its two maxima, as a share of the lower one; 0 where it has only one. The mark: where the second maximum appears.';
  $('subMaxima').innerHTML = 'The maxima of the sum over the distance (dots), against the true positions of A and B (dashed).';
  $('subSplit').innerHTML = 'The area on each side of the valley over the true area of the line on that side; 1 is right.';
  setSeg($('scale'), state.s.scale); setSeg($('view'), state.s.view); $('kind').value = state.s.kind;
  playState();
}

function drawTable() {
  const s = state.s, eq = t => eqNumber(EQUATIONS, t);
  let r = head('the sum', LOOK.sum);
  r += tipRow('maxima', String(R.now.maxima.length), 'How many maxima the sum of the two lines has.', TWO, eq);
  r += tipRow('dip', `${num(100 * R.now.dip, 1)} %`, 'How far the sum falls between its first two maxima, as a share of the lower maximum.', TWO, eq);
  r += tipRow('dips of d²<i>y</i>/d<i>x</i>²', String(R.hidden.length), 'How many minima the second derivative of the sum has below zero: the lines it can tell apart, also where the sum itself shows only one maximum.', TWO, eq);
  r += tipRow('distance read off', Number.isFinite(R.readSeparation) ? `${num(R.readSeparation, 3)} <i>w</i>` : '–', 'Distance between the two maxima of the sum: what is read off the curve. The true distance is <i>d</i>.', TWO, eq);
  r = tableGroup(r, LOOK.sum);
  let g = head('two maxima from');
  g += tipRow(shortName(s.kind), Number.isFinite(R.resolved.line) ? `${num(Math.abs(R.resolved.line), 3)} <i>w</i>` : '> 3 <i>w</i>', 'The smallest distance at which the sum has two maxima, for these two lines.', TWO, eq);
  if (s.kind !== 'gaussian') g += tipRow('Gaussian', `${num(Math.abs(R.resolved.gaussian), 3)} <i>w</i>`, 'The same for two Gaussians of the same ratios: 0.849 for equal lines.', TWO, eq);
  if (s.kind !== 'lorentzian') g += tipRow('Lorentzian', `${num(Math.abs(R.resolved.lorentzian), 3)} <i>w</i>`, 'The same for two Lorentzians: 0.577 for equal lines.', TWO, eq);
  r += tableGroup(g);
  for (const [k, color, word] of [['a', LOOK.a, 'A'], ['b', LOOK.b, 'B']]) {
    let h = head(word, color);
    h += tipRow('true area', num(R.areas[k], 4), `The area of ${word}, with the width of A as the unit.`);
    h += tipRow('drop line', R.splitNow ? `${num(100 * R.splitNow[k], 1)} %` : '–', `The area on the side of the valley where ${word} stands, as a share of the true area of ${word}.`, DROP, eq);
    h += tipRow('beyond the midpoint', `${num(100 * R.farSide[k], 2)} %`, `Share of the area of ${word} on the far side of the point halfway between the two lines.`);
    r += tableGroup(h, color);
  }
  $('readout').innerHTML = r;
  $('sideNote').innerHTML = 'Hover a row for what it is. Lengths in widths of A.';
}

function draw() { if (!R) return; drawPanels(); drawTable(); sums(); controls.refresh(); }
function update() { compute(); draw(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const ownKeys = () => SHAPES[state.s.kind].params.map(q => q.key);
const PAIR = {
  separation: { label: 'B from A, <i>d</i>', unit: '<i>w</i>', ...lin(...LIMITS.separation, 0.01, 2), def: 1, info: '<div class="tip-title">Where B Is</div><p>Where B has its maximum, measured from the maximum of A (orange), in widths of A: negative puts B on the left. A stays put. For lines that lean to one side the two sides differ: B in the tail of A or in front of it. Play moves B from −3 to 3.</p>' },
  ratio: { label: 'B / A', unit: '', ...log(...LIMITS.ratio), def: 1, info: '<div class="tip-title">Amount of B</div><p>Height or area of B over that of A, as the scale says.</p>' },
  widthRatio: { label: '<i>w</i><sub>B</sub> / <i>w</i><sub>A</sub>', unit: '', ...log(...LIMITS.widthRatio), def: 1, info: '<div class="tip-title">Width of B</div><p>Full width at half maximum of B over that of A.</p>' },
};
const controls = valueControls({
  bindOf: key => {
    const set = v => { state.s[key] = clamp(key === 'n' ? Math.round(v) : v, ...LIMITS[key]); };
    if (PAIR[key]) return { ...PAIR[key], get: () => state.s[key], set, caseV: () => caseS()[key], redraw: 'update' };
    const q = paramOf(key);
    return {
      label: q.html, unit: '', ...lin(...LIMITS[key], key === 'n' ? 1 : 0.01, q.d), def: q.def,
      info: `<div class="tip-title">${q.html}, ${SHAPES[KINDS.find(k => SHAPES[k].params.includes(q))].name}</div><p>${q.what}.</p>`,
      get: () => state.s[key], set, caseV: () => caseS()[key], redraw: 'update',
    };
  },
  update, draw,
});
/** Only the parameters of the shape on the left. */
let shownKind = '';
function placeControls() {
  if (shownKind === state.s.kind) return;
  shownKind = state.s.kind;
  $('params').innerHTML = SHAPES[state.s.kind].params.map(q => `<div class="ctl vctl" data-k="${q.key}"></div>`).join('') || '<p class="side-note">No parameter of its own: its shape is fixed.</p>';
  controls.fill(document);
}
const sums = foldingGroups(() => ({
  shape: `${shortName(state.s.kind)}${ownKeys().map(k => `, ${paramOf(k).html} ${state.s[k].toFixed(paramOf(k).d)}`).join('')}`,
  pair: `<i>d</i> ${state.s.separation.toFixed(2)}, B/A ${state.s.ratio.toPrecision(2)}, ${state.s.scale === 'height' ? 'heights' : 'areas'}`,
  play: play.running() ? state.s.tempo : 'off',
}));
$('kind').innerHTML = KINDS.map(k => `<option value="${k}">${SHAPES[k].name}</option>`).join('');
$('kind').addEventListener('change', e => { const kind = e.target.value; if (kind in SHAPES) { state.s.kind = kind; placeControls(); update(); } });
segClick('view', v => { state.s.view = ['first', 'second'].includes(v) ? v : 'sum'; draw(); });
segClick('scale', v => { state.s.scale = v === 'area' ? 'area' : 'height'; update(); });
const play = sweeper({ range: () => LIMITS.separation, value: () => state.s.separation, seconds: () => TEMPO[state.s.tempo] ?? TEMPO.slow, step: v => { state.s.separation = v; update(); }, onStop: () => draw() });
const playState = playSwitch($('playSeg'), { sweep: play, tempo: () => state.s.tempo, setTempo: v => { state.s.tempo = v; }, after: draw });
for (const [id, key] of [['cDip', 'dip'], ['cMaxima', 'maxima'], ['cSplit', 'split']]) {
  dragRuler($(id), { plotOf: () => plots[key], rulerXs: () => (plots[key] ? [plots[key].X(state.s.separation)] : []), onDrag: px => { play.stop(); state.s.separation = clamp(+plots[key].xAt(px).toFixed(3), ...LIMITS.separation); update(); } });
}

function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const changed = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }), `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1}. ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changed ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changed }), rail.rule,
    rail.btn('play', play.running() ? '❚❚' : '►', play.running() ? 'Pause' : 'Move B from −3 to 3'),
  ].join('');
}
const page = casePage({
  state, cases: CASES, displayOnly: DISPLAY_ONLY, apply: () => { play.stop(); compute(); placeControls(); }, draw, renderRail, general: GENERAL, equations: EQUATIONS, sources: SOURCES,
  onRail: r => { if (r === 'play') { play.toggle(); draw(); } },
});
rowTips($('readout'));
page.start();
