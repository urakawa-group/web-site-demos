/**
 * Generalized Complex Numbers | 1st Derivative from One Evaluation: the page. State, controls and drawing; the numbers come from
 * model.js. See the comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { eqNumber, onPanel } from '../../../../assets/formulas.js';
import { plot, ticks, richText, rgba } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, layout, casePage, segClick, SC, $, lin, clamp, dragRuler, grip, rail, tipRow, tableHead as head, tableGroup } from '../../../../assets/workbench.js';
import { FUNCTIONS } from '../functions.js';
import { SOURCES, EQ_TAYLOR, EQ_FOUR, EQ_ABS, num } from '../equations.js';
import { KIND, labelLines, fitFont, sizeOf, resized, yRangeOf, regions, drawParts } from '../parts.js';
import { CASES, DISPLAY_ONLY, LIMITS, solve } from './model.js';

initShell({ page: 'demo' });
layout();

/** One colour per way on the whole page; green is the ruler of the step size. */
const WAY = { forward: ['forward difference', C['data-e']], central: ['central difference', C['ink-700']], complex: ['complex step', KIND.complex], dual: ['dual number', KIND.dual] };
const NOW = C['data-highlight'], FLOOR = -17, ROUNDING = 5e-16;   // an error within rounding, about two units in the last digit of a double, is drawn on the bottom line
const EQUATIONS = [onPanel(EQ_FOUR, [1, 3, 4]), onPanel(EQ_TAYLOR, 2), EQ_ABS];
const GENERAL = `<h2>What This Page Shows</h2>
  <p>The derivative of a function at one point, computed four ways. Two of them are differences of function values, with a step size <i>h</i> along the real axis. The complex step takes its step along the imaginary unit and reads the derivative off the imaginary part [@martins, Eq. 6]. The dual number takes the step size along a unit whose square is zero [@rehner, Eq. 4]. Panel 3 is the error of each against the derivative in closed form, over the step size.</p>
  <p>The two differences have a best step size: larger, the Taylor series is cut off too early; smaller, the subtraction loses the digits. The complex step has only the first of the two problems and none in practice, because its step size can be made 10⁻²⁰ or smaller. Rehner and Bauer see no advantage of the complex step over dual numbers: it is the same idea with a unit that still needs a small step size [@rehner].</p>
  <h2>Using the Plots</h2>
  <p>Drag the green ruler in panel 1 to move <i>x</i> and the one in panel 3 to set the step size. A step size too large cuts the Taylor series off (truncation), one too small loses digits when two nearly equal values are subtracted (rounding); an error within rounding, below 5 · 10⁻¹⁶, is drawn on the bottom line. Pick the function on the left. A case only sets values; hover it for what it shows.</p>`;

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
const lab = (v, d = 2) => String(+v.toFixed(d)), no = [undefined, false], hText = lh => `10^${String(lh).replace('-', '−')}^`;
const lg = v => (!Number.isFinite(v) ? NaN : v <= ROUNDING ? FLOOR : Math.log10(v));
let P3 = null;

/** Panel 1: the function around x, its tangent, and the secant of the forward difference where the step size can be seen. */
let P1 = null;
function drawFunction(cv, sc) {
  // the x axis is the whole range of x and the y range is fixed per function, so dragging x moves only the point
  const s = state.s, [x0, x1] = LIMITS.x, half = x1 - x0, xs = Array.from({ length: 301 }, (_, i) => x0 + half * i / 300), ys = xs.map(R.real);
  const y = yRangeOf([ys]), f0 = R.D.value;
  const p = plot(cv, { x: [x0, x1], y, xlabel: '*x* / –', ylabel: '*f*(*x*) / –', xticks: ticks(x0, x1, 6, v => lab(v, 1)), yticks: ticks(y[0], y[1], 5, v => lab(v, 2)), scale: sc });
  const line = (slope, col, w, dash) => p.line([s.x - half, s.x + half], [f0 - slope * half, f0 + slope * half], col, w, dash);
  line(R.D.exact, C['ink-300'], CHART.lineThin, CHART.dash);
  if (Number.isFinite(R.D.forward) && R.h >= 1e-3) { line(R.D.forward, WAY.forward[1], CHART.lineThin); p.dot(s.x + R.h, R.real(s.x + R.h), WAY.forward[1], 3.5); }
  const seg = xs.map((x, i) => [x, ys[i]]).filter(q => Number.isFinite(q[1]));
  p.line(seg.map(q => q[0]), seg.map(q => q[1]), C['ink-900']);
  p.line([s.x, s.x], y, NOW, 1.2, [4, 3]);
  p.dot(s.x, f0, NOW);
  // the names sit on the lines, no legend
  const along = slope => ({ xs: [s.x - half, s.x + half], ys: [f0 - slope * half, f0 + slope * half] });
  labelLines(p, [{ xs: seg.map(q => q[0]), ys: seg.map(q => q[1]), text: '*f*', color: C['ink-900'] }, { ...along(R.D.exact), text: 'tangent', color: C['ink-500'] },
    ...(Number.isFinite(R.D.forward) && R.h >= 1e-3 ? [{ ...along(R.D.forward), text: 'secant', color: WAY.forward[1] }] : [])], p.font('annotation'), [], [s.x]);
  p.axes();
  grip(p, p.X(s.x), NOW);
  P1 = p;
}

/** Panel 2: the two parts a complex and a dual evaluation return, each with how far it is from f and from f′. */
function drawOne(cv, sc) {
  const p = plot(cv, { x: [0, 1], y: [0, 1], margin: { l: 0, r: 0, t: 0, b: 0 }, scale: sc }), { ctx, W, H } = p, font = p.font('annotation'), bold = p.font('annotation', 600);
  const D = R.D, h = R.h, off = (v, ref) => { const e = Math.abs(v - ref) / Math.abs(ref); return e === 0 ? 'equal to it' : e <= ROUNDING ? 'equal within rounding' : `off by ${num(e, 2)} of it`; };
  const rows = [
    ['complex step, *f*(*x* + i*h*)', WAY.complex[1], [['real part', num(R.complex[0], 10), `*f*: ${off(R.complex[0], D.value)}`], ['imaginary part, divided by *h*', num(R.complex[1] / h, 10), `*f*′: ${off(R.complex[1] / h, D.exact)}`]]],
    ['dual number, *f*(*x* + ε)', WAY.dual[1], [['real part', num(R.dual[0], 10), `*f*: ${off(R.dual[0], D.value)}`], ['part with ε', num(R.dual[1], 10), `*f*′: ${off(R.dual[1], D.exact)}`]]],
  ];
  const m = 0.04 * W, bw = (W - 3 * m) / 2, bh = 0.3 * H, all = rows.flatMap(r => r[2]);
  // the texts shrink until the longest fits its box
  const small = fitFont(ctx, resized(font), sizeOf(font), all.flatMap(c => [c[0], c[2]]), bw - 20), big = p.font('axis', 600), vfont = fitFont(ctx, resized(big), sizeOf(big), all.map(c => c[1]), bw - 20);
  rows.forEach(([title, col, cells], r) => {
    const y0 = (0.06 + r * 0.48) * H;
    ctx.fillStyle = col; richText(ctx, title, m, y0 + 14 * sc, bold, 'left');
    cells.forEach(([what, value, note], k) => {
      const x0 = m + k * (bw + m), top = y0 + 24 * sc;
      ctx.fillStyle = rgba(col, 0.08); ctx.fillRect(x0, top, bw, bh);
      ctx.strokeStyle = rgba(col, 0.5); ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, top + 0.5, bw - 1, bh - 1);
      ctx.fillStyle = C['ink-500']; richText(ctx, what, x0 + 10, top + 0.26 * bh, small, 'left');
      ctx.fillStyle = C['ink-900']; richText(ctx, value, x0 + 10, top + 0.56 * bh, vfont, 'left');
      ctx.fillStyle = C['ink-500']; richText(ctx, note, x0 + 10, top + 0.86 * bh, small, 'left');
    });
  });
}

/** Panel 3: the relative error of each way over the step size on two log axes; within rounding on the bottom line. */
function drawErrors(cv, sc) {
  const s = state.s, x = s.far ? [-300, 0] : [-20, 0], y = [FLOOR - 1, 1];
  const xt = (s.far ? [-300, -200, -100, 0] : [-20, -15, -10, -5, 0]).map(v => [v, v === 0 ? '1' : `10${sup(v)}`]), yt = [0, -4, -8, -12].map(v => [v, v === 0 ? '1' : `10${sup(v)}`]);
  const p = plot(cv, { x, y, xlabel: 'step size *h* / –', ylabel: 'relative error / –', xticks: xt, yticks: yt, scale: sc });
  p.hline(FLOOR, C['ink-300']);
  const named = [];
  for (const k of ['forward', 'central', 'complex', 'dual']) {
    const pts = R.curve.map(q => [q.lh, lg(q[k])]).filter(q => q[0] >= x[0] && Number.isFinite(q[1])).sort((a, b) => a[0] - b[0]);
    p.line(pts.map(q => q[0]), pts.map(q => q[1]), WAY[k][1], k === 'dual' ? CHART.lineData * 1.6 : CHART.lineData);
    named.push({ xs: pts.map(q => q[0]), ys: pts.map(q => q[1]), text: SHORT[k], color: WAY[k][1] });
  }
  labelLines(p, named, p.font('annotation'), [{ x: x[0] + 0.03 * (x[1] - x[0]), y: FLOOR + 1.1, text: 'within rounding', align: 'left' }]);
  const at = clamp(s.lh, x[0], x[1]);
  p.line([at, at], y, NOW, 1.2, [4, 3]);
  for (const k of ['forward', 'central', 'complex']) if (Number.isFinite(lg(R.E[k]))) p.dot(at, lg(R.E[k]), WAY[k][1], 3.5);
  p.text('within rounding', x[0] + 0.03 * (x[1] - x[0]), FLOOR + 1.1, C['ink-500'], 'left', ...no);
  p.axes();
  regions(p, C['ink-500']);
  grip(p, p.X(at), NOW);
  return p;
}
const SHORT = { forward: 'forward', central: 'central', complex: 'complex step', dual: 'dual number' };
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }, sup = v => [...String(v)].map(c => SUP[c]).join('');

/** Panel 4: the four ways, each with its formula, in the colour of its line in panel 3. */
function drawWays(cv, sc) {
  drawParts(cv, sc, '', [
    ['forward difference', { n: '*f*(*x* + *h*) − *f*(*x*)', d: '*h*' }, 'the secant: two values, subtracted', WAY.forward[1]],
    ['central difference', { n: '*f*(*x* + *h*) − *f*(*x* − *h*)', d: '2*h*' }, 'a value on each side: more accurate', WAY.central[1]],
    ['complex step', { n: 'Im *f*(*x* + i*h*)', d: '*h*' }, 'a step along i, nothing subtracted', WAY.complex[1]],
    ['dual number', 'ε part of *f*(*x* + ε), ε² = 0', 'no step, exact', WAY.dual[1]],
  ], [3]);
}


function drawPanels() {
  const s = state.s, sc = SC(), key = k => [WAY[k][0], WAY[k][1], k === 'dual' ? 'dashed' : ''];
  drawFunction($('cFn'), sc);
  $('subFn').innerHTML = 'The function with its tangent at <i>x</i>; drag the green ruler to move <i>x</i>. The secant of the forward difference is drawn for step sizes of 10⁻³ and larger.';
  drawOne($('cOne'), sc);
  $('subOne').innerHTML = 'One evaluation with a complex number and one with a dual number: the two parts each returns.';
  P3 = drawErrors($('cErr'), sc);
  $('subErr').innerHTML = 'Error of each way against the derivative in closed form. Drag the green ruler to set the step size.';
  drawWays($('cWhere'), sc);
  $('subWhere').innerHTML = 'What each line of panel 3 computes. The differences subtract two nearly equal values; that is what goes wrong at small step sizes.';
  setSeg($('far'), s.far ? 'far' : 'near'); $('fn').value = s.fn;
}

function drawTable() {
  const s = state.s, D = R.D, eq = t => eqNumber(EQUATIONS, t), FOUR = 'Four Ways to a Derivative';
  const digits = e => (e === 0 ? '16' : Number.isFinite(e) ? String(clamp(Math.floor(-Math.log10(e)), 0, 16)) : '–');
  let r = head(`at <i>x</i> = ${num(s.x, 4)}`);
  r += tipRow('<i>f</i>', num(D.value, 10), 'The value of the function.');
  r += tipRow('<i>f</i>′, closed form', num(D.exact, 14), 'The derivative from the formula of the function: the reference for every error on this page.');
  r += tipRow('<i>h</i>', `10${sup(s.lh)}`, 'The step size of the two differences and of the complex step.', FOUR, eq);
  r = tableGroup(r);
  for (const k of ['forward', 'central', 'complex', 'dual']) {
    let g = head(WAY[k][0], WAY[k][1]);
    g += tipRow('<i>f</i>′', num(D[k], 14), k === 'dual' ? 'The part with ε of one evaluation at <i>x</i> + ε.' : 'The derivative by this way at the step size <i>h</i>.', FOUR, eq);
    g += tipRow('relative error', R.E[k] === 0 ? '0' : num(R.E[k], 2), 'Distance from the closed form, relative to it. 0: equal in every digit.', FOUR, eq);
    g += tipRow('correct digits', digits(R.E[k]), 'Decimal digits that agree with the closed form, of the 16 a double holds.', FOUR, eq);
    r += tableGroup(g, WAY[k][1]);
  }
  $('readout').innerHTML = r;
  $('sideNote').innerHTML = 'Hover a row for what it is. All numbers are doubles: about 16 decimal digits.';
}

function draw() { drawPanels(); drawTable(); sums(); controls.refresh(); }
function update() { compute(); draw(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const BIND = {
  x: { label: '<i>x</i>', unit: '', ...lin(...LIMITS.x, 0.01, 2), def: 1.5, info: '<div class="tip-title">The Point</div><p>Where the derivative of the function is taken. Picking a function sets it to the point of that example.</p>' },
  lh: { label: 'log<sub>10</sub> <i>h</i>', unit: '', ...lin(...LIMITS.lh, 1, 0), def: -4, info: '<div class="tip-title">The Step Size, as a Power of Ten</div><p>−4 is a step size of 10⁻⁴. The two differences and the complex step use it; the dual number has no step. The same value as the green ruler of panel 3.</p>' },
};
const controls = valueControls({
  bindOf: key => ({ ...BIND[key], get: () => state.s[key], set: v => { state.s[key] = clamp(key === 'lh' ? Math.round(v) : v, ...LIMITS[key]); }, caseV: () => caseS()[key], redraw: 'update' }),
  update, draw,
});
const sums = foldingGroups(() => ({ function: `${FUNCTIONS[state.s.fn].html} at ${num(state.s.x, 4)}`, step: `<i>h</i> = 10${sup(state.s.lh)}` }));
$('fn').innerHTML = Object.entries(FUNCTIONS).map(([k, F]) => `<option value="${k}">${F.html.replace(/<[^>]+>/g, '')}</option>`).join('');
$('fn').addEventListener('change', e => { if (e.target.value in FUNCTIONS) { state.s.fn = e.target.value; state.s.x = FUNCTIONS[state.s.fn].x0; update(); } });
segClick('far', v => { state.s.far = v === 'far'; draw(); });
dragRuler($('cFn'), { plotOf: () => P1, rulerXs: () => (P1 ? [P1.X(state.s.x)] : []), onDrag: px => { state.s.x = clamp(+P1.xAt(px).toFixed(2), ...LIMITS.x); update(); } });
dragRuler($('cErr'), { plotOf: () => P3, rulerXs: () => (P3 ? [P3.X(clamp(state.s.lh, state.s.far ? -300 : -20, 0))] : []), onDrag: px => { state.s.lh = clamp(Math.round(P3.xAt(px)), ...LIMITS.lh); update(); } });

function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const changed = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }), `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1}. ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changed ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changed }),
  ].join('');
}
const page = casePage({ state, cases: CASES, displayOnly: DISPLAY_ONLY, apply: compute, draw, renderRail, general: GENERAL, equations: EQUATIONS, sources: SOURCES });
controls.fill(document);
rowTips($('readout'));
page.start();
