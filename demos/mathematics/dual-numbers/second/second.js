/**
 * Generalized Complex Numbers | 2nd Derivative with Hyper-Dual Numbers: the page. State, controls and drawing; the numbers come from model.js. See
 * the comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { eqNumber, onPanel } from '../../../../assets/formulas.js';
import { plot, ticks } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, layout, casePage, SC, $, lin, clamp, dragRuler, grip, rail, tipRow, tableHead as head, tableGroup } from '../../../../assets/workbench.js';
import { SOURCES, EQ_HYPER, EQ_HRULES, EQ_SECOND, EQ_CROSS, num } from '../equations.js';
import { drawParts, KIND, labelLines, yRangeOf, regions } from '../parts.js';
import { CASES, FNS, LIMITS, DY, solve } from './model.js';

initShell({ page: 'demo' });
layout();

/** One colour per way and per unit on the whole page; green is the ruler of the step size. */
const WAY = { central: ['central difference', C['ink-700']], complex: ['complex step', KIND.complex], hyper: ['hyper-dual number', KIND.dual] };
const UNIT = { one: C['data-e'], two: C['data-b'], both: KIND.dual, real: C['ink-700'] };
const NOW = C['data-highlight'], FLOOR = -17, TOP = 4, ROUNDING = 5e-16;   // an error within rounding is drawn on the bottom line, one above 10⁴ on the top line
const EQUATIONS = [onPanel(EQ_HYPER, 2), onPanel(EQ_SECOND, [3, 4]), onPanel(EQ_CROSS, [1, 2]), EQ_HRULES];
const GENERAL = `<h2>What This Page Shows</h2>
  <p>A dual number carries one derivative. A hyper-dual number has two dual units, ε<sub>1</sub> and ε<sub>2</sub>, whose product is kept: sent through a function, it returns the function, a first derivative with each unit, and the second derivative with their product [@fike, Eq. 18]. With both units on one variable that is <i>f</i>″; with one unit on each of two variables it is the mixed derivative [@rehner, Eq. 9].</p>
  <p>Panel 3 compares it with the two ways that have a step size. The complex step, exact for a first derivative at any step size, has to subtract for the second [@fike, Eq. 7], and loses digits like the central difference does.</p>
  <h2>Using the Plots</h2>
  <p>Drag the green ruler in panel 1 to move <i>x</i> and the one in panel 3 to set the step size. A step size too large cuts the Taylor series off (truncation), one too small loses digits when two nearly equal values are subtracted (rounding); an error within rounding, below 5 · 10⁻¹⁶, is drawn on the bottom line. Pick the function on the left: the last two are functions of two variables. A case only sets values; hover it for what it shows.</p>`;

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
const lab = (v, d = 2) => String(+v.toFixed(d)), no = [undefined, false];
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }, sup = v => [...String(v)].map(c => SUP[c]).join('');
const lg = v => (v == null || !Number.isFinite(v) ? NaN : v <= ROUNDING ? FLOOR : Math.min(TOP, Math.log10(v)));
let P1 = null, P3 = null;

/** Panel 1. One variable: the function, its tangent and the parabola of its second derivative. Two: the function along x at three y, each with its tangent at x. */
function drawFunction(cv, sc) {
  // the x axis is the whole range of x and the y range is fixed per function (at its own y), so dragging moves only the point
  const s = state.s, [xa, xb] = LIMITS.x, half = xb - xa, xs = Array.from({ length: 241 }, (_, i) => xa + half * i / 240), D = R.D;
  const curves = R.two ? R.slices.map(q => ({ ...q, ys: xs.map(x => R.real(x, q.y)), f0: R.real(s.x, q.y) })) : [{ ys: xs.map(x => R.real(x, s.y)), f0: D.value, slope: D.first[0] }];
  const y0 = R.F.y0 ?? s.y, y = yRangeOf(R.two ? [y0 - DY, y0, y0 + DY].map(yy => xs.map(x => R.real(x, yy))) : [curves[0].ys]);
  const p = plot(cv, { x: [xa, xb], y, xlabel: '*x* / –', ylabel: R.two ? '*f*(*x*, *y*) / –' : '*f*(*x*) / –', xticks: ticks(xa, xb, 6, v => lab(v, 1)), yticks: ticks(y[0], y[1], 5, v => lab(v, 2)), scale: sc });
  const finite = ys => { const q = xs.map((x, i) => [x, ys[i]]).filter(v => Number.isFinite(v[1])); return [q.map(v => v[0]), q.map(v => v[1])]; };
  if (!R.two) {
    p.line(xs, xs.map(x => D.value + D.first[0] * (x - s.x) + D.hyper / 2 * (x - s.x) ** 2), UNIT.both, CHART.lineThin);
    p.line([s.x - half, s.x + half], [D.value - D.first[0] * half, D.value + D.first[0] * half], C['ink-300'], CHART.lineThin, CHART.dash);
  }
  curves.forEach((q, i) => {
    const mid = !R.two || i === 1;
    p.line(...finite(q.ys), mid ? C['ink-900'] : C['ink-500'], mid ? CHART.lineData : CHART.lineThin);
    if (R.two) {
      p.line([s.x - 0.35, s.x + 0.35], [q.f0 - 0.35 * q.slope, q.f0 + 0.35 * q.slope], UNIT.one, CHART.lineData);
      // the slopes as a short list in the top left corner, highest y first, on a pale ground
      p.text(`*y* = ${lab(q.y, 2)}: slope ${num(q.slope, 3)}`, xa + 0.03 * half, y[1] - (0.1 + 0.1 * (2 - i)) * (y[1] - y[0]), UNIT.one, 'left', p.font('annotation'), true);
    }
    p.dot(s.x, q.f0, mid ? NOW : C['ink-500'], mid ? 4 : 3);
  });
  // the names sit on the lines, no legend: one variable, the function, its tangent and the parabola of f″; two, the
  // middle slice is named, the tangents already carry their y
  const fx = finite(curves[R.two ? 1 : 0].ys);
  if (!R.two) labelLines(p, [{ xs: fx[0], ys: fx[1], text: '*f*', color: C['ink-900'] }, { xs: [s.x - half, s.x + half], ys: [D.value - D.first[0] * half, D.value + D.first[0] * half], text: 'tangent', color: C['ink-500'] },
    { xs, ys: xs.map(x => D.value + D.first[0] * (x - s.x) + D.hyper / 2 * (x - s.x) ** 2), text: 'parabola of *f*″', color: UNIT.both }], p.font('annotation'), [], [s.x]);
  p.line([s.x, s.x], y, NOW, 1.2, [4, 3]);
  p.axes();
  grip(p, p.X(s.x), NOW);
  P1 = p;
}

/** Panel 2: the four parts one evaluation with a hyper-dual number returns. */
function drawOne(cv, sc) {
  const D = R.D, [f, d1, d2, d12] = D.parts;
  const same = (v, ref) => { const e = Math.abs(v - ref) / Math.abs(ref); return e === 0 ? 'equal to the closed form' : e <= ROUNDING ? 'closed form: equal within rounding' : `off by ${num(e, 2)} of the closed form`; };
  const title = R.two ? 'one evaluation: *f*(*x* + ε_1_, *y* + ε_2_)' : 'one evaluation: *f*(*x* + ε_1_ + ε_2_)';
  drawParts(cv, sc, title, [
    ['real part: *f*', num(f, 10), same(f, D.value), UNIT.real],
    [R.two ? ['part with ε_1_: ', { n: '∂*f*', d: '∂*x*' }] : 'part with ε_1_: *f*′', num(d1, 10), same(d1, D.first[0]), UNIT.one],
    [R.two ? ['part with ε_2_: ', { n: '∂*f*', d: '∂*y*' }] : 'part with ε_2_: *f*′ again', num(d2, 10), same(d2, D.first[1]), UNIT.two],
    [R.two ? ['part with ε_1_ε_2_: ', { n: '∂²*f*', d: '∂*x* ∂*y*' }] : 'part with ε_1_ε_2_: *f*″', num(d12, 10), same(d12, D.exact), UNIT.both],
  ], [3]);
}

/** Panel 3: the relative error of each way over the step size on two log axes; within rounding on the bottom line. */
function drawErrors(cv, sc) {
  const s = state.s, x = LIMITS.lh, y = [FLOOR - 1, TOP], t = v => [v, v === 0 ? '1' : `10${sup(v)}`];
  const p = plot(cv, { x, y, xlabel: 'step size *h* / –', ylabel: 'relative error / –', xticks: [-16, -12, -8, -4, 0].map(t), yticks: [4, 0, -4, -8, -12].map(t), scale: sc });
  p.hline(FLOOR, C['ink-300']);
  const named = [];
  for (const k of ['central', 'complex', 'hyper']) {
    const pts = R.curve.map(q => [q.lh, lg(q[k])]).filter(q => Number.isFinite(q[1])).sort((a, b) => a[0] - b[0]);
    p.line(pts.map(q => q[0]), pts.map(q => q[1]), WAY[k][1], k === 'hyper' ? CHART.lineData * 1.6 : CHART.lineData);
    if (pts.length) named.push({ xs: pts.map(q => q[0]), ys: pts.map(q => q[1]), text: { central: 'central', complex: 'complex step', hyper: 'hyper-dual' }[k], color: WAY[k][1] });
  }
  labelLines(p, named, p.font('annotation'), [{ x: x[0] + 0.03 * (x[1] - x[0]), y: FLOOR + 1.3, text: 'within rounding', align: 'left' }]);
  p.line([s.lh, s.lh], y, NOW, 1.2, [4, 3]);
  for (const k of ['central', 'complex']) if (Number.isFinite(lg(R.E[k]))) p.dot(s.lh, lg(R.E[k]), WAY[k][1], 3.5);
  p.text('within rounding', x[0] + 0.03 * (x[1] - x[0]), FLOOR + 1.3, C['ink-500'], 'left', ...no);
  p.axes();
  regions(p, C['ink-500']);
  grip(p, p.X(s.lh), NOW);
  return p;
}

/** Panel 4: the ways, each with its formula, in the colour of its line in panel 3. */
function drawWays(cv, sc) {
  drawParts(cv, sc, '', R.two ? [
    ['central difference', { n: '*f*_++_ − *f*_+−_ − *f*_−+_ + *f*_−−_', d: '4*h*²' }, 'four values, subtracted', WAY.central[1]],
    ['complex step', 'none', 'one unit i cannot keep *x*, *y* apart', WAY.complex[1]],
    ['hyper-dual number', 'ε_1_ε_2_ part of *f*(*x* + ε_1_, *y* + ε_2_)', 'no step, exact', WAY.hyper[1]],
    ['the units', 'ε_1_² = ε_2_² = 0, ε_1_ε_2_ ≠ 0', 'a unit twice gives zero', UNIT.both],
  ] : [
    ['central difference', { n: '*f*(*x* + *h*) − 2*f*(*x*) + *f*(*x* − *h*)', d: '*h*²' }, 'three values, subtracted', WAY.central[1]],
    ['complex step', { n: '2 [*f*(*x*) − Re *f*(*x* + i*h*)]', d: '*h*²' }, 'a step along i, then subtracted', WAY.complex[1]],
    ['hyper-dual number', 'ε_1_ε_2_ part of *f*(*x* + ε_1_ + ε_2_)', 'no step, exact', WAY.hyper[1]],
    ['the units', 'ε_1_² = ε_2_² = 0, ε_1_ε_2_ ≠ 0', 'a unit twice gives zero', UNIT.both],
  ], [2]);
}


function drawPanels() {
  const s = state.s, sc = SC(), key = k => [WAY[k][0], WAY[k][1], k === 'hyper' ? 'dashed' : ''];
  drawFunction($('cFn'), sc);
  $('subFn').innerHTML = R.two ? `The function along <i>x</i> at three values of <i>y</i>, ${DY} apart, each with its tangent at <i>x</i>. The mixed derivative is how fast that slope changes with <i>y</i>.` : 'The function, its tangent at <i>x</i>, and the parabola with the same value, slope and second derivative; drag the green ruler to move <i>x</i>.';
  drawOne($('cOne'), sc);
  $('subOne').innerHTML = R.two ? 'One unit on each variable: the function, both slopes and the mixed derivative from one evaluation.' : 'Both units on <i>x</i>: the function, the slope twice and the second derivative from one evaluation.';
  P3 = drawErrors($('cErr'), sc);
  $('subErr').innerHTML = `Error of each way against the ${R.two ? 'mixed' : 'second'} derivative in closed form. Drag the green ruler.${R.two ? ' A complex step has no formula for it.' : ''}`;
  drawWays($('cUnits'), sc);
  $('subUnits').innerHTML = 'What each line of panel 3 computes. The two ways with a step size subtract nearly equal values; that is what goes wrong at small step sizes.';
  $('fn').value = s.fn;
}

function drawTable() {
  const s = state.s, D = R.D, eq = t => eqNumber(EQUATIONS, t), WAYS = R.two ? 'Two Variables: The Mixed Derivative' : 'Three Ways to a Second Derivative', what = R.two ? '∂²<i>f</i>/∂<i>x</i>∂<i>y</i>' : '<i>f</i>″';
  const digits = e => (e === 0 ? '16' : Number.isFinite(e) ? String(clamp(Math.floor(-Math.log10(e)), 0, 16)) : '–');
  let r = head(R.two ? `at <i>x</i> = ${num(s.x, 4)}, <i>y</i> = ${num(s.y, 4)}` : `at <i>x</i> = ${num(s.x, 4)}`);
  r += tipRow('<i>f</i>', num(D.value, 10), 'The value of the function.');
  r += tipRow(`${what}, closed form`, num(D.exact, 14), 'The derivative from the formula of the function: the reference for every error on this page.');
  r += tipRow('<i>h</i>', `10${sup(s.lh)}`, 'The step size of the central difference and of the complex step.', WAYS, eq);
  r = tableGroup(r);
  for (const k of R.two ? ['central', 'hyper'] : ['central', 'complex', 'hyper']) {
    let g = head(WAY[k][0], WAY[k][1]);
    g += tipRow(what, num(D[k], 14), k === 'hyper' ? 'The part with ε<sub>1</sub>ε<sub>2</sub> of one evaluation.' : 'The derivative by this way at the step size <i>h</i>.', k === 'hyper' ? 'Two Units That Square to Zero' : WAYS, eq);
    g += tipRow('relative error', R.E[k] === 0 ? '0' : num(R.E[k], 2), 'Distance from the closed form, relative to it. 0: equal in every digit.', WAYS, eq);
    g += tipRow('correct digits', digits(R.E[k]), 'Decimal digits that agree with the closed form, of the 16 a double holds.', WAYS, eq);
    r += tableGroup(g, WAY[k][1]);
  }
  let also = head('the same evaluation also gives');
  also += tipRow(R.two ? '∂<i>f</i>/∂<i>x</i>' : '<i>f</i>′', num(D.parts[1], 14), 'The part with ε<sub>1</sub>.', 'Two Units That Square to Zero', eq);
  if (R.two) also += tipRow('∂<i>f</i>/∂<i>y</i>', num(D.parts[2], 14), 'The part with ε<sub>2</sub>.', 'Two Variables: The Mixed Derivative', eq);
  r += tableGroup(also, WAY.hyper[1]);
  $('readout').innerHTML = r;
  $('sideNote').innerHTML = 'Hover a row for what it is. All numbers are doubles: about 16 decimal digits.';
}

function draw() { drawPanels(); drawTable(); sums(); controls.refresh(); }
function update() { compute(); draw(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s, plain = F => F.html.replace(/<[^>]+>/g, '');
const BIND = {
  x: { label: '<i>x</i>', unit: '', ...lin(...LIMITS.x, 0.01, 2), def: 1.5, info: '<div class="tip-title">The Point</div><p>Where the second derivative is taken. Picking a function sets it to the point of that example.</p>' },
  y: { label: '<i>y</i>', unit: '', ...lin(...LIMITS.y, 0.01, 2), def: 2, off: () => !FNS[state.s.fn].dxy, info: '<div class="tip-title">The Second Variable</div><p>Used by the functions of two variables, the last two of the list. The unit ε<sub>2</sub> then sits on <i>y</i>, and the part with both units is the mixed derivative.</p>' },
  lh: { label: 'log<sub>10</sub> <i>h</i>', unit: '', ...lin(...LIMITS.lh, 1, 0), def: -4, info: '<div class="tip-title">The Step Size, as a Power of Ten</div><p>−4 is a step size of 10⁻⁴. The central difference and the complex step use it; the hyper-dual number has no step. The same value as the green ruler of panel 3.</p>' },
};
const controls = valueControls({
  bindOf: key => ({ ...BIND[key], get: () => state.s[key], set: v => { state.s[key] = clamp(key === 'lh' ? Math.round(v) : v, ...LIMITS[key]); }, caseV: () => caseS()[key], redraw: 'update' }),
  update, draw,
});
const sums = foldingGroups(() => { const s = state.s, F = FNS[s.fn]; return { function: `${F.html} at ${num(s.x, 4)}${F.dxy ? `, ${num(s.y, 4)}` : ''}`, step: `<i>h</i> = 10${sup(s.lh)}` }; });
$('fn').innerHTML = Object.entries(FNS).map(([k, F]) => `<option value="${k}">${plain(F)}</option>`).join('');
$('fn').addEventListener('change', e => { const F = FNS[e.target.value]; if (F) { state.s.fn = e.target.value; state.s.x = F.x0; state.s.y = F.y0 ?? state.s.y; update(); } });
dragRuler($('cFn'), { plotOf: () => P1, rulerXs: () => (P1 ? [P1.X(state.s.x)] : []), onDrag: px => { state.s.x = clamp(+P1.xAt(px).toFixed(2), ...LIMITS.x); update(); } });
dragRuler($('cErr'), { plotOf: () => P3, rulerXs: () => (P3 ? [P3.X(state.s.lh)] : []), onDrag: px => { state.s.lh = clamp(Math.round(P3.xAt(px)), ...LIMITS.lh); update(); } });

function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const changed = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }), `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1}. ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changed ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changed }),
  ].join('');
}
const page = casePage({ state, cases: CASES, displayOnly: [], apply: compute, draw, renderRail, general: GENERAL, equations: EQUATIONS, sources: SOURCES });
controls.fill(document);
rowTips($('readout'));
page.start();
