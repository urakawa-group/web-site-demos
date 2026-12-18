/**
 * Generalized Complex Numbers | Arithmetic, Step by Step: the page. State, controls and drawing; the steps and their numbers
 * come from model.js. See the comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { eqNumber, onPanel } from '../../../../assets/formulas.js';
import { plot, ticks, richText, rgba } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, layout, casePage, segClick, SC, $, lin, clamp, dragRuler, grip, rail, tipRow, tableHead as head } from '../../../../assets/workbench.js';
import { FUNCTIONS } from '../functions.js';
import { SOURCES, EQ_RULES, EQ_MATRIX, EQ_TAYLOR, num } from '../equations.js';
import { KIND, labelLines, yRangeOf } from '../parts.js';
import { CASES, DISPLAY_ONLY, LIMITS, TEMPO, solve, labelOf, ruleOf } from './model.js';

initShell({ page: 'demo' });
layout();

const VALUE = C['ink-900'], NOW = C['data-highlight'];   // the first part; the step in turn
let PART = KIND.dual;   // the part with the unit, in the colour of the number sent through (set in draw)
const EQUATIONS = [onPanel(EQ_RULES, [1, 4]), onPanel(EQ_MATRIX, 3), onPanel(EQ_TAYLOR, 2)];
const GENERAL = `<h2>What This Page Shows</h2>
  <p>A program computes a function as a sequence of elementary operations. Each of them has a simple rule for what it does to a number of two parts, and these rules are the sum, product, quotient and chain rule of the derivative [@rehner, Eqs. 2, 3 and 5]. So a dual number sent through the program arrives with the derivative of the whole in its second part. This is forward-mode automatic differentiation: no formula of the derivative is written, and nothing is approximated [@griewank].</p>
  <p>Panel 1 is the function as its operations, panel 4 the second part after each. Panel 2 takes the result of the current step as a function of <i>x</i>: its second part is the slope of that curve. Panel 3 writes the same step with matrices.</p>
  <h2>Using the Plots</h2>
  <p>Step through with the buttons on the left, the arrow keys or the blocks on the right; play runs it. Pick the function and the point, and switch from the dual number to the complex step to see the same program run on a complex number. A case only sets values; hover it for what it shows.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null };
let R = null;
function compute() { R = solve(state.s); state.s.step = R.at; }

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
const lab = (v, d = 2) => String(+v.toFixed(d)), rich = html => html.replace(/<\/?i>/g, '*').replace(/<sup>(.*?)<\/sup>/g, '^$1^');
const unit = () => (state.s.kind === 'dual' ? 'ε' : '*h* i'), second = st => st.out[1] / R.scale;
/** A number of two parts as text: 0.932 + 0.3624 ε, or with h i for the complex step. */
const pair = st => `${num(st.out[0], 5)} ${second(st) < 0 ? '−' : '+'} ${num(Math.abs(second(st)), 5)} ${unit()}`;

/** Panel 1: one block per operation; done ones with their two parts, the one in turn framed, later ones grey. */
function drawOps(cv, sc) {
  const p = plot(cv, { x: [0, 1], y: [0, 1], margin: { l: 0, r: 0, t: 0, b: 0 }, scale: sc }), { ctx, W, H } = p, n = R.steps.length, cols = n > 5 ? 2 : 1, rows = Math.ceil(n / cols);
  const m = 0.03 * W, bw = (W - (cols + 1) * m) / cols, gap = 0.02 * H, bh = Math.min(0.22 * H, (H - 2 * m - (rows - 1) * gap) / rows), font = p.font('annotation'), bold = p.font('axis', 600);
  R.steps.forEach((st, i) => {
    const x0 = m + Math.floor(i / rows) * (bw + m), y0 = m + (i % rows) * (bh + gap), done = i <= R.at, cur = i === R.at;
    ctx.fillStyle = cur ? rgba(NOW, 0.12) : done ? C.surface : rgba(C['ink-300'], 0.08); ctx.fillRect(x0, y0, bw, bh);
    ctx.strokeStyle = cur ? NOW : rgba(C['ink-500'], done ? 0.6 : 0.25); ctx.lineWidth = cur ? 2.5 : 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, bw - 1, bh - 1);
    ctx.fillStyle = done ? VALUE : C['ink-300']; richText(ctx, rich(labelOf(st, i)), x0 + 10, y0 + 0.42 * bh, bold, 'left');
    if (!done) return;
    const a = `${num(st.out[0], 5)} `, w = richText(ctx, a, 0, 0, font, 'left', false);
    ctx.fillStyle = VALUE; richText(ctx, a, x0 + 10, y0 + 0.8 * bh, font, 'left');
    ctx.fillStyle = PART; richText(ctx, `${second(st) < 0 ? '−' : '+'} ${num(Math.abs(second(st)), 5)} ${unit()}`, x0 + 10 + w, y0 + 0.8 * bh, font, 'left');
  });
}

/** Panel 2: the result of the step in turn as a function of x, with the tangent its second part gives. */
let P2 = null;
function drawMid(cv, sc) {
  // the x axis is the whole range of x and the y range is fixed per function and step, so dragging x moves only the point
  const s = state.s, k = R.at, [lo, hi] = LIMITS.x, xs = Array.from({ length: 141 }, (_, i) => lo + (hi - lo) * i / 140);
  const ys = R.intermediate(k, xs), y = yRangeOf([ys]), st = R.steps[k];
  const p = plot(cv, { x: [lo, hi], y, xlabel: '*x* / –', ylabel: `${rich(labelOf(st, k)).split(' = ')[0]}(*x*) / –`, xticks: ticks(lo, hi, 4, v => lab(v, 1)), yticks: ticks(y[0], y[1], 5, v => lab(v, 2)), scale: sc });
  p.line([lo, hi], [st.out[0] + second(st) * (lo - s.x), st.out[0] + second(st) * (hi - s.x)], PART, CHART.lineThin);
  const pts = xs.map((x, i) => [x, ys[i]]).filter(q => Number.isFinite(q[1]));
  p.line(pts.map(q => q[0]), pts.map(q => q[1]), VALUE);
  p.line([s.x, s.x], y, NOW, 1.2, [4, 3]);
  p.dot(s.x, st.out[0], NOW);
  // the names sit on the lines, no legend
  labelLines(p, [{ xs: pts.map(q => q[0]), ys: pts.map(q => q[1]), text: rich(labelOf(st, k)).split(' = ')[0], color: VALUE },
    { xs: [lo, hi], ys: [st.out[0] + second(st) * (lo - s.x), st.out[0] + second(st) * (hi - s.x)], text: 'tangent', color: PART }], p.font('annotation'), [], [s.x]);
  p.axes();
  grip(p, p.X(s.x), NOW);
  P2 = p;
}

// panel 2: the ruler at x is dragged to move x
dragRuler($('cMid'), { plotOf: () => P2, rulerXs: () => (P2 ? [P2.X(state.s.x)] : []), onDrag: px => { state.s.x = clamp(+P2.xAt(px).toFixed(2), ...LIMITS.x); update(); } });

/** A 2 × 2 matrix of texts with its brackets, centred at (cx, cy); returns its width. */
function matrix(ctx, cells, cx, cy, font, sc, colour) {
  const cw = Math.max(...cells.flat().map(t => richText(ctx, t, 0, 0, font, 'left', false))) + 14 * sc, rh = 24 * sc, w = 2 * cw, h = 2 * rh, x0 = cx - w / 2, y0 = cy - h / 2;
  ctx.strokeStyle = C['ink-700']; ctx.lineWidth = 1.4;
  for (const [x, dir] of [[x0 - 4, 1], [x0 + w + 4, -1]]) { ctx.beginPath(); ctx.moveTo(x + 6 * dir, y0); ctx.lineTo(x, y0); ctx.lineTo(x, y0 + h); ctx.lineTo(x + 6 * dir, y0 + h); ctx.stroke(); }
  cells.forEach((row, r) => row.forEach((t, c) => { ctx.fillStyle = colour(r, c); richText(ctx, t, x0 + (c + 0.5) * cw, y0 + (r + 0.68) * rh, font, 'center'); }));
  return w + 16;
}
/** Panel 3: the step in turn as matrices: a + bε is [[a, b], [0, a]], a + bi is [[a, −b], [b, a]]. */
function drawMat(cv, sc) {
  const p = plot(cv, { x: [0, 1], y: [0, 1], margin: { l: 0, r: 0, t: 0, b: 0 }, scale: sc }), { ctx, W, H } = p, font = p.font('annotation'), big = p.font('axis', 600), st = R.steps[R.at], dual = state.s.kind === 'dual';
  const cells = q => { const [a, b] = q.out.map(v => num(v, 4)), nb = num(-q.out[1], 4); return dual ? [[a, b], ['0', a]] : [[a, nb], [b, a]]; };
  const colour = (r, c) => (r === c ? VALUE : (dual && r === 1) ? C['ink-300'] : PART);
  // the parts of the line: matrices and the signs between them
  const parts = st.op === 'input' ? [st] : st.op === 'fn' ? [st.name === 'pow' ? 'power of' : st.name === 'log' ? 'ln' : st.name.startsWith('abs') ? 'abs' : st.name, R.steps[st.args[0]], '=', st] : st.op === 'scale' ? [`${st.par} ·`, R.steps[st.args[0]], '=', st] : [R.steps[st.args[0]], st.name, R.steps[st.args[1]], '=', st];
  const width = q => (typeof q === 'string' ? richText(ctx, q, 0, 0, big, 'left', false) + 16 : matrix(ctx, cells(q), -9999, -9999, font, sc, colour));
  const total = parts.reduce((a, q) => a + width(q), 0), fit = Math.min(1, 0.94 * W / total);
  let x = (W - total * fit) / 2;
  const f = fit < 1 ? font.replace(/(\d+(?:\.\d+)?)px/, (_, v) => `${v * fit}px`) : font;
  for (const q of parts) {
    const w = width(q) * fit;
    if (typeof q === 'string') { ctx.fillStyle = C['ink-700']; richText(ctx, q, x + w / 2, 0.5 * H + 6 * sc, big, 'center'); } else matrix(ctx, cells(q), x + w / 2, 0.5 * H, f, sc * fit, colour);
    x += w;
  }
  ctx.fillStyle = C['ink-500']; richText(ctx, rich(labelOf(st, R.at)), W / 2, 0.14 * H, big, 'center');
  richText(ctx, dual ? '*a* + *b*ε as a matrix: *a* on the diagonal, *b* above it' : '*a* + *b*i as a matrix: *a* on the diagonal, −*b* above and *b* below it', W / 2, 0.9 * H, font, 'center');
}

/** Panel 4: the second part after every step as bars; the step in turn green, later ones as outlines. */
function drawBars(cv, sc) {
  const n = R.steps.length, vals = R.steps.map(second), lo = Math.min(0, ...vals), hi = Math.max(0, ...vals), pad = 0.12 * (hi - lo || 1), y = [lo - (lo < 0 ? pad : 0), hi + pad];
  const SUB = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
  const p = plot(cv, { x: [-0.6, n - 0.4], y, xlabel: 'step', ylabel: state.s.kind === 'dual' ? 'part with ε / –' : 'imaginary part / *h* / –', xticks: R.steps.map((_, i) => [i, `v${SUB[i]}`]), yticks: ticks(y[0], y[1], 5, v => lab(v, 2)), scale: sc }), { ctx } = p;
  p.hline(0);
  vals.forEach((v, i) => {
    const x0 = p.X(i - 0.32), w = p.X(i + 0.32) - x0, y0 = p.Y(Math.max(v, 0)), h = Math.abs(p.Y(v) - p.Y(0));
    if (i <= R.at) { ctx.fillStyle = i === R.at ? NOW : PART; ctx.fillRect(x0, y0, w, h); } else { ctx.strokeStyle = C['ink-300']; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, Math.max(h - 1, 0)); }
    // the bar of the step in turn says so, above it (or below it, for a negative part)
    if (i === R.at) p.text('in turn', i, p.yAt(v >= 0 ? p.Y(v) - 10 : p.Y(v) + 18), NOW, 'center', p.font('annotation'), false);
  });
  p.axes();
}

function drawStepper() {
  $('stepper').innerHTML = R.steps.map((st, i) => `<button type="button" class="st slim${i === R.at ? ' on' : ''}" data-s="${i}" title="Go to this step"><span class="st-n">${i}</span><span class="st-t">${labelOf(st, i)}</span></button>`).join('');
  $('stepText').innerHTML = ruleOf(R.steps, R.at, R.scale, state.s.kind);
  $('vStep').textContent = `${R.at} of ${R.steps.length - 1}`;
  document.querySelectorAll('.wb-center > .panel').forEach((el, k) => el.classList.toggle('acting', k === 0 && timer != null));
}

function drawPanels() {
  PART = KIND[state.s.kind];
  const s = state.s, sc = SC(), st = R.steps[R.at], name = s.kind === 'dual' ? 'part with ε' : 'imaginary part / <i>h</i>';
  drawOps($('cOps'), sc);
  $('subOps').innerHTML = 'The function as its elementary operations, each with the two parts of its result.';
  drawMid($('cMid'), sc);
  $('subMid').innerHTML = `The result of the step in turn as a function of <i>x</i>; drag the green ruler to move <i>x</i>. The tangent has the slope its second part gives.`;
  drawMat($('cMat'), sc);
  $('subMat').innerHTML = 'The same step with each number written as a 2 × 2 matrix.';
  drawBars($('cBars'), sc);
  $('subBars').innerHTML = 'The second part after every step. At the last step it is the derivative of the function.';
  setSeg($('kind'), s.kind); setSeg($('tempoSeg'), s.tempo); $('fn').value = s.fn;
  $('stPlay').textContent = timer ? 'pause' : 'play';
}

function drawTable() {
  const s = state.s, eq = t => eqNumber(EQUATIONS, t), last = R.steps.at(-1), err = Math.abs(R.carried - R.exact) / Math.abs(R.exact), RULES = 'The Rules a Dual Number Carries';
  let r = head(`the result, at <i>x</i> = ${num(s.x, 4)}`);
  r += tipRow('<i>f</i>', num(last.out[0], 10), 'The first part of the last step: the value of the function.', RULES, eq);
  r += tipRow(s.kind === 'dual' ? 'part with ε' : 'imaginary part / <i>h</i>', num(R.carried, 14), 'The second part of the last step: the derivative the number carried through the function.', RULES, eq);
  r += tipRow('<i>f</i>′, closed form', num(R.exact, 14), 'The derivative from the formula of the function, for comparison.');
  r += tipRow('relative error', err === 0 ? '0' : num(err, 2), 'Distance of the carried derivative from the closed form. 0: equal in every digit.');
  r += tipRow('operations', R.steps.length - 1, 'Elementary operations of the function; the input is step 0.');
  $('readout').innerHTML = r;
  $('sideNote').innerHTML = s.kind === 'dual' ? 'The number sent in is <i>x</i> + ε.' : `The number sent in is <i>x</i> + i<i>h</i> with <i>h</i> = 10<sup>${s.lh}</sup>; its imaginary part is shown divided by <i>h</i>.`;
}

function draw() { drawStepper(); drawPanels(); drawTable(); sums(); controls.refresh(); }
function update() { compute(); draw(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const BIND = {
  x: { label: '<i>x</i>', unit: '', ...lin(...LIMITS.x, 0.01, 2), def: 1.5, redraw: 'update', info: '<div class="tip-title">The Point</div><p>Where the function is evaluated. The number enters as <i>x</i> + ε, or as <i>x</i> + i<i>h</i>.</p>' },
  lh: { label: 'log<sub>10</sub> <i>h</i>', unit: '', ...lin(...LIMITS.lh, 1, 0), def: -20, off: () => state.s.kind === 'dual', redraw: 'update', info: '<div class="tip-title">The Step of the Complex Number</div><p>As a power of ten: −20 is <i>h</i> = 10⁻²⁰. Only the complex number has a step; a dual number enters with 1 in its second part.</p>' },
  step: { label: 'step', unit: '', min: 0, max: 12, step: 1, toR: v => v, fromR: r => r, fmt: v => String(Math.round(v)), def: 0, redraw: 'draw', info: '<div class="tip-title">The Step of the Run</div><p>0 is the input. Every further step is one operation of the function: a sum, a product, a quotient or an elementary function. The arrow keys move it too.</p>' },
};
const put = { x: v => clamp(v, ...LIMITS.x), lh: v => clamp(Math.round(v), ...LIMITS.lh), step: v => clamp(Math.round(v), 0, R.steps.length - 1) };
const controls = valueControls({
  bindOf: key => ({ ...BIND[key], get: () => state.s[key], set: v => { state.s[key] = put[key](v); if (key === 'step') R.at = state.s.step; }, caseV: () => caseS()[key] }),
  update, draw,
});
const sums = foldingGroups(() => ({ run: `step ${R.at} of ${R.steps.length - 1} | ${state.s.tempo}`, function: `${FUNCTIONS[state.s.fn].html} at ${num(state.s.x, 4)}`, number: state.s.kind === 'dual' ? 'dual, <i>x</i> + ε' : `complex, <i>h</i> = 10<sup>${state.s.lh}</sup>` }));
$('fn').innerHTML = Object.entries(FUNCTIONS).map(([k, F]) => `<option value="${k}">${F.html.replace(/<[^>]+>/g, '')}</option>`).join('');
$('fn').addEventListener('change', e => { if (e.target.value in FUNCTIONS) { stop(); state.s.fn = e.target.value; state.s.x = clamp(Math.abs(FUNCTIONS[state.s.fn].x0), ...LIMITS.x); state.s.step = 0; update(); } });
segClick('kind', v => { state.s.kind = v === 'complex' ? 'complex' : 'dual'; update(); });
segClick('tempoSeg', v => { state.s.tempo = v in TEMPO ? v : 'slow'; if (timer) { stop(); play(); } else draw(); });

/* stepping: one operation back or on, to the input, to the result, or playing */
let timer = null;
function stop() { if (timer) { clearInterval(timer); timer = null; } }
function goto(step) { state.s.step = R.at = clamp(step, 0, R.steps.length - 1); draw(); }
function play() {
  if (timer) { stop(); draw(); return; }
  if (R.at >= R.steps.length - 1) goto(0);
  timer = setInterval(() => { if (R.at >= R.steps.length - 1) { stop(); draw(); return; } goto(R.at + 1); }, TEMPO[state.s.tempo]);
  draw();
}
$('stFirst').addEventListener('click', () => { stop(); goto(0); });
$('stPrev').addEventListener('click', () => { stop(); goto(R.at - 1); });
$('stNext').addEventListener('click', () => { stop(); goto(R.at + 1); });
$('stLast').addEventListener('click', () => { stop(); goto(R.steps.length - 1); });
$('stPlay').addEventListener('click', play);
$('stepper').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { stop(); goto(+b.dataset.s); } });
document.addEventListener('keydown', e => {
  if (e.target.closest?.('input, select, textarea')) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); stop(); goto(R.at + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); goto(R.at - 1); }
});

function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const changed = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }), `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1}. ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changed ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changed }), rail.rule,
    rail.btn('prev', '◀', 'One step back'), rail.btn('next', '▶', 'One step on'),
  ].join('');
}
const page = casePage({
  state, cases: CASES, displayOnly: DISPLAY_ONLY, apply: () => { stop(); compute(); }, draw, renderRail,
  onRail: r => { stop(); goto(R.at + (r === 'next' ? 1 : -1)); }, general: GENERAL, equations: EQUATIONS, sources: SOURCES,
});
controls.fill(document);
rowTips($('readout'));
page.start();
