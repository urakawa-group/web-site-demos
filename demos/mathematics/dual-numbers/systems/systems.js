/**
 * Generalized Complex Numbers · Three Number Systems: the page. State, controls and drawing; the numbers come from model.js.
 * See the comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { eqNumber, onPanel } from '../../../../assets/formulas.js';
import { plot, ticks, legend, richText, rgba } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, layout, casePage, segClick, SC, $, lin, clamp, localIn, rail, tipRow, tableHead as head } from '../../../../assets/workbench.js';
import { RELATIONS } from '../numbers.js';
import { SOURCES, EQ_RELATION, EQ_PRODUCT, EQ_NORM, EQ_EXP, num } from '../equations.js';
import { KIND } from '../parts.js';
import { CASES, LIMITS, KIND_NAME, MOVE, solve } from './model.js';

initShell({ page: 'demo', views: true });
layout();

/** One colour per kind of number on the whole page; green is the point of the settings. */
const NOW = C['data-highlight'], TERM = C['data-e'];   // the term with x² is light blue: no number system has that colour
const EQUATIONS = [onPanel(EQ_RELATION, 1), onPanel(EQ_EXP, [2, 3]), onPanel(EQ_NORM, 2), onPanel(EQ_PRODUCT, 4)];
const GENERAL = `<h2>What This Page Shows</h2>
  <p>Complex numbers add one unit to the reals, with the square −1. Other squares are possible, and a relation <i>x</i>² = <i>q x</i> + <i>p</i> covers them all. Panel 1 is the plane of all such relations: below the parabola they give complex numbers, above it split-complex numbers, and on it dual numbers. The three are equals, each what the same construction gives for another relation; none is a special case of another.</p>
  <p>Panels 2 and 3 show what sets them apart: the path of e<sup><i>xθ</i></sup>, and what multiplying by it does to the plane. Panel 4 multiplies two numbers and shows the one term that differs. The dual numbers are the ones that differentiate, because their term in <i>x</i>² vanishes [@rehner, Eq. 2]; the other pages of this topic use that.</p>
  <h2>Using the Plots</h2>
  <p>Drag the green point in panel 1 to change the relation, or use the three buttons on the left. The parameter <i>θ</i> and the two numbers of the product are on the left as well. A case only sets values; hover it for what it shows.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null };
let R = null;
function compute() { R = solve(state.s); }

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
const lab = (v, d = 1) => String(+v.toFixed(d)), no = [undefined, false];
let P1 = null;
/** A plot of a plane with the same scale on both axes: half is half the height of the range, centred at the origin. */
function plane(cv, half, labels, sc) {
  const m = CHART.margin, w = cv.clientWidth - m.l * sc - m.r, h = cv.clientHeight - m.t - m.b * sc, wide = half * Math.max(w, 1) / Math.max(h, 1);
  const p = plot(cv, { x: [-wide, wide], y: [-half, half], xlabel: labels[0], ylabel: labels[1], xticks: ticks(-wide, wide, 6, v => lab(v, 0)), yticks: ticks(-half, half, 6, v => lab(v, 0)), scale: sc });
  p.line([-wide, wide], [0, 0], C['line-zero'] ?? C['ink-300'], 1); p.line([0, 0], [-half, half], C['line-zero'] ?? C['ink-300'], 1);
  p.wide = wide;
  return p;
}

/** Panel 1: the plane of relations; the parabola q² + 4p = 0, the three canonical relations, the relation of the settings. */
function drawRelation(cv, sc) {
  const s = state.s, [lo, hi] = LIMITS.q, qs = Array.from({ length: 101 }, (_, i) => lo + (hi - lo) * i / 100), par = qs.map(q => -q * q / 4);
  const p = plot(cv, { x: LIMITS.q, y: LIMITS.p, xlabel: '*q* / –', ylabel: '*p* / –', xticks: ticks(lo, hi, 5, v => lab(v, 0)), yticks: ticks(...LIMITS.p, 5, v => lab(v, 0)), scale: sc }), { ctx } = p;
  // above the parabola split-complex, below it complex
  const fill = (edge, col) => { ctx.fillStyle = rgba(col, 0.12); ctx.beginPath(); qs.forEach((q, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, p.X(q), p.Y(Math.max(par[i], LIMITS.p[0])))); ctx.lineTo(p.X(hi), p.Y(edge)); ctx.lineTo(p.X(lo), p.Y(edge)); ctx.closePath(); ctx.fill(); };
  fill(LIMITS.p[1], KIND.split); fill(LIMITS.p[0], KIND.complex);
  p.line(qs, par, KIND.dual, CHART.lineData);
  p.text('split-complex, *D* > 0', 0, 1.9, KIND.split, 'center', ...no); p.text('complex, *D* < 0', 0, -2.1, KIND.complex, 'center', ...no); p.text('dual, *D* = 0', 1.45, -0.35, KIND.dual, 'left', ...no);
  for (const [k, rel] of Object.entries(RELATIONS)) { p.dot(rel.q, rel.p, KIND[k], 4); p.text(`${rel.unit}`, rel.q - 0.15, rel.p + 0.08, KIND[k], 'right', ...no); }
  p.dot(s.q, s.p, NOW, 6);
  p.axes();
  return p;
}

/** Panel 2: the path of e^(xθ) over θ, the curve of norm 1, the numbers of norm 0, and the point at θ. */
function drawPath(cv, sc) {
  const p = plane(cv, 3, ['real part *a* / –', 'part with the unit *b* / –'], sc), col = KIND[R.kind];
  for (const slope of R.zero) p.line([-4 * slope, 4 * slope], [-4, 4], C['ink-500'], 1, [2, 3]);
  for (const branch of R.unit) p.line(branch.map(q => q[0]), branch.map(q => q[1]), C['ink-300'], CHART.lineThin, CHART.dash);
  p.line(R.path.map(q => q[0]), R.path.map(q => q[1]), col, CHART.lineData);
  p.dot(1, 0, C['ink-500'], 3);
  p.dot(R.u[0], R.u[1], NOW);
  p.axes();
}

const SQUARE = [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0], [1, 1]];   // a unit square with one diagonal, so its turn can be seen
/** Panel 3: a square and its image when every point of it, as a number a + b x, is multiplied by e^(xθ). */
function drawMultiply(cv, sc) {
  const p = plane(cv, 2.2, ['real part *a* / –', 'part with the unit *b* / –'], sc), img = SQUARE.map(q => R.A.mul(q, R.u));
  p.line(SQUARE.map(q => q[0]), SQUARE.map(q => q[1]), C['ink-300'], CHART.lineThin, CHART.dash);
  p.line(img.map(q => q[0]), img.map(q => q[1]), KIND[R.kind], CHART.lineData);
  p.dot(R.u[0], R.u[1], NOW);
  p.text(MOVE[R.kind], 0, -1.9, C['ink-700'], 'center', ...no);
  p.axes();
}

/**
 * Panel 4: the product z w as a derivation. One line per step, the lines aligned at their equals sign, and right of
 * a line, after a bar, the rule that is applied to it: here the relation, which places the term in x².
 */
function drawProduct(cv, sc) {
  const p = plot(cv, { x: [0, 1], y: [0, 1], margin: { l: 0, r: 0, t: 0, b: 0 }, scale: sc }), { ctx, W, H } = p, small = p.font('annotation'), s = state.s, t = R.terms;
  const n = v => (v < 0 ? `(${num(v, 4)})` : num(v, 4)), sign = v => (v < 0 ? '−' : '+'), abs = v => num(Math.abs(v), 4);
  // q x + p as text, without a term that is zero: "2 x − 1", "−1", "0"
  const rel = s.q !== 0 && s.p !== 0 ? `${num(s.q, 4)} *x* ${sign(s.p)} ${abs(s.p)}` : s.q !== 0 ? `${num(s.q, 4)} *x*` : num(s.p, 4);
  const lhs = `(${num(s.a, 4)} ${sign(s.b)} ${abs(s.b)} *x*) (${num(s.c, 4)} ${sign(s.d)} ${abs(s.d)} *x*)`, head = `= ${n(t.ac)} ${sign(t.cross)} ${abs(t.cross)} *x* `;
  // each line: the runs [text, colour] right of the equals sign, and the rule applied to it, if any
  const lines = t.bd === 0 ? [{ runs: [[head]] }] : [
    { runs: [[head], [`${sign(t.bd)} ${abs(t.bd)} *x*²`, TERM]], rule: `*x*² = ${rel}` },
    { runs: [[head], [`${sign(t.bd)} ${abs(t.bd)} (${rel})`, TERM]] },
  ];
  lines.push({ runs: [[`= ${num(R.zw[0], 4)} ${sign(R.zw[1])} ${abs(R.zw[1])} *x*`, KIND[R.kind]]], bold: true });
  // the largest font in which the widest line, with its left side and its rule, fits the panel
  const width = (txt, f) => richText(ctx, txt, 0, 0, f, 'left', false), gap = 14 * sc;
  const fit = f => { const l = width(lhs, f), r = Math.max(...lines.map(q => q.runs.reduce((a, [txt]) => a + width(txt, f), 0))), k = Math.max(0, ...lines.map(q => (q.rule ? width(`|  ${q.rule}`, small) + gap : 0))); return { f, l, r, k, all: l + 6 + r + k }; };
  const m = [p.font('axis'), small].map(fit).find(q => q.all <= W - 16) ?? fit(small), x0 = Math.max(8, (W - m.all) / 2) + m.l, step = Math.min(0.17 * H, 30 * sc), y0 = 0.42 * H - step * (lines.length - 1) / 2;
  ctx.fillStyle = C['ink-900']; richText(ctx, lhs, x0, y0, m.f, 'right');
  lines.forEach((q, i) => {
    let x = x0 + 6; const y = y0 + i * step, f = q.bold ? p.font(m.f === small ? 'annotation' : 'axis', 600) : m.f;
    for (const [txt, col] of q.runs) { ctx.fillStyle = col ?? C['ink-900']; x += richText(ctx, txt, x, y, f, 'left'); }
    if (q.rule) { ctx.fillStyle = TERM; richText(ctx, `|  ${q.rule}`, x0 + 6 + m.r + gap, y, small, 'left'); }
  });
  ctx.fillStyle = C['ink-500']; richText(ctx, t.bd === 0 ? 'no term in *x*²: the three systems agree' : R.kind === 'dual' && s.q === 0 ? 'the term in *x*² vanishes' : 'the term in *x*² returns to the other two', W / 2, 0.9 * H, small, 'center');
}

function drawPanels() {
  const s = state.s, sc = SC(), col = KIND[R.kind];
  P1 = drawRelation($('cRel'), sc);
  $('subRel').innerHTML = 'Every point is a relation <i>x</i>² = <i>q x</i> + <i>p</i>. The parabola <i>q</i>² + 4<i>p</i> = 0 holds the dual numbers. Drag the green point.';
  legend($('legRel'), [['complex', KIND.complex, 'bar'], ['dual', KIND.dual, ''], ['split-complex', KIND.split, 'bar'], ['this relation', NOW, 'dot']]);
  drawPath($('cPath'), sc);
  $('subPath').innerHTML = 'e<sup><i>xθ</i></sup> for <i>θ</i> from −3 to 3 in the plane of the two parts, with the numbers of norm 1 and of norm 0.';
  legend($('legPath'), [['e<sup><i>xθ</i></sup>', col, ''], ['norm 1', C['ink-300'], 'dashed'], R.zero.length && ['norm 0: no inverse', C['ink-500'], 'dashed'], ['at <i>θ</i>', NOW, 'dot']]);
  drawMultiply($('cMul'), sc);
  $('subMul').innerHTML = 'A unit square, and the same square with every point multiplied by e<sup><i>xθ</i></sup>.';
  legend($('legMul'), [['square', C['ink-300'], 'dashed'], ['multiplied', col, ''], ['e<sup><i>xθ</i></sup>', NOW, 'dot']]);
  drawProduct($('cProd'), sc);
  $('subProd').innerHTML = 'The product of <i>z</i> and <i>w</i>, step by step. After the bar: the relation, applied to the term in <i>x</i>².';
  legend($('legProd'), [['term in <i>x</i>²', TERM, 'bar'], ['result', col, 'bar']]);
  const canon = Object.entries(RELATIONS).find(([, r]) => r.p === s.p && r.q === s.q)?.[0] ?? '';
  setSeg($('canon'), canon);
}

function drawTable() {
  const s = state.s, eq = t => eqNumber(EQUATIONS, t), pair = z => `${num(z[0], 4)} ${z[1] < 0 ? '−' : '+'} ${num(Math.abs(z[1]), 4)} <i>x</i>`;
  const REL = 'One Unit, One Relation', NORM = 'Norm and Inverse', PROD = 'The Product', EXP = 'The Exponential of the Unit';
  let r = head('the relation');
  r += tipRow('<i>x</i>²', `${num(s.q, 3)} <i>x</i> ${s.p < 0 ? '−' : '+'} ${num(Math.abs(s.p), 3)}`, 'What the square of the unit is.', REL, eq);
  r += tipRow('<i>D</i> = <i>q</i>² + 4<i>p</i>', num(R.D, 4), 'Discriminant: its sign decides the kind of number.', REL, eq);
  r += tipRow('kind', KIND_NAME[R.kind], 'Complex for <i>D</i> &lt; 0, dual for <i>D</i> = 0, split-complex for <i>D</i> &gt; 0.', REL, eq);
  r += head(`at <i>θ</i> = ${num(s.theta, 3)}`);
  r += tipRow('e<sup><i>xθ</i></sup>', pair(R.u), 'The exponential of the unit times <i>θ</i>.', EXP, eq);
  r += tipRow('its norm', num(R.normU, 4), 'e<sup><i>qθ</i></sup>: 1 for every relation without a term in <i>x</i>.', NORM, eq);
  r += tipRow('multiplying by it is', MOVE[R.kind], 'What the multiplication does to the plane of the two parts.', EXP, eq);
  r += head('the two numbers');
  r += tipRow('<i>z</i>', pair(R.z), 'The first number.') + tipRow('<i>w</i>', pair(R.w), 'The second number.');
  r += tipRow('<i>z w</i>', pair(R.zw), 'Their product in this number system.', PROD, eq);
  r += tipRow('<i>N</i>(<i>z</i>)', num(R.normZ, 4), 'Norm of <i>z</i>: zero where <i>z</i> has no inverse.', NORM, eq);
  r += tipRow('<i>z</i>⁻¹', R.inverse ? pair(R.inverse) : 'none', 'Inverse of <i>z</i>: its conjugate over its norm.', NORM, eq);
  $('readout').innerHTML = r;
  $('sideNote').innerHTML = 'Hover a row for what it is and the equation behind it.';
}

function draw() { drawPanels(); drawTable(); sums(); controls.refresh(); }
function update() { compute(); draw(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const INFO = {
  q: ['The Linear Part of the Relation', 'In <i>x</i>² = <i>q x</i> + <i>p</i>. It shifts the unit: with <i>q</i> ≠ 0 the unit is a canonical one, moved along the real axis and scaled.'],
  p: ['The Constant Part of the Relation', 'In <i>x</i>² = <i>q x</i> + <i>p</i>. With <i>q</i> = 0: −1 gives the complex numbers, 0 the dual numbers, +1 the split-complex numbers.'],
  theta: ['The Parameter of the Exponential', 'Panels 2 and 3 multiply by e<sup><i>xθ</i></sup>: an angle for complex numbers, a shear for dual numbers, a hyperbolic angle for split-complex numbers.'],
  a: ['First Number, Real Part', '<i>z</i> = <i>a</i> + <i>b x</i>, the first factor of the product in panel 4.'],
  b: ['First Number, Part with the Unit', '<i>z</i> = <i>a</i> + <i>b x</i>. For a dual number this part is a derivative.'],
  c: ['Second Number, Real Part', '<i>w</i> = <i>c</i> + <i>d x</i>, the second factor of the product in panel 4.'],
  d: ['Second Number, Part with the Unit', '<i>w</i> = <i>c</i> + <i>d x</i>. The product <i>b d</i> meets <i>x</i>², the one term in which the number systems differ.'],
};
const info = ([title, text]) => `<div class="tip-title">${title}</div><p>${text}</p>`;
const LABEL = { q: '<i>q</i>', p: '<i>p</i>', theta: '<i>θ</i>', a: '<i>z</i>: real part <i>a</i>', b: '<i>z</i>: part with <i>x</i>, <i>b</i>', c: '<i>w</i>: real part <i>c</i>', d: '<i>w</i>: part with <i>x</i>, <i>d</i>' };
const DEF = { q: 0, p: 0, theta: 0, a: 1, b: 0, c: 1, d: 0 };
const set = (key, v) => { state.s[key] = clamp(+(+v).toFixed(key === 'theta' ? 3 : 2), ...LIMITS[key]); };
const controls = valueControls({
  bindOf: key => ({ label: LABEL[key], info: info(INFO[key]), unit: '', ...lin(...LIMITS[key], key === 'theta' ? 0.005 : 0.05, key === 'theta' ? 3 : 2), def: DEF[key], get: () => state.s[key], set: v => set(key, v), caseV: () => caseS()[key], redraw: 'update' }),
  update, draw,
});
const sums = foldingGroups(() => ({
  relation: `<i>x</i>² = ${num(state.s.q, 3)} <i>x</i> ${state.s.p < 0 ? '−' : '+'} ${num(Math.abs(state.s.p), 3)} · ${KIND_NAME[R.kind]}`, angle: `<i>θ</i> = ${num(state.s.theta, 3)}`,
  numbers: `<i>z</i> = ${num(state.s.a, 3)}, ${num(state.s.b, 3)} · <i>w</i> = ${num(state.s.c, 3)}, ${num(state.s.d, 3)}`,
}));
segClick('canon', v => { const rel = RELATIONS[v]; if (rel) { state.s.p = rel.p; state.s.q = rel.q; update(); } });

// the point of panel 1 is dragged in both directions; within 0.08 of the parabola it snaps onto it, so the dual numbers can be hit
{ const cv = $('cRel'); let held = false;
  const near = e => { if (!P1) return false; const { x, y } = localIn(cv, e); return Math.hypot(x - P1.X(state.s.q), y - P1.Y(state.s.p)) < 14; };
  // a click on i, ε or j (the dot or its letter left of it) sends the point there
  const canon = e => { if (!P1) return null; const { x, y } = localIn(cv, e); return Object.values(RELATIONS).find(rel => Math.abs(y - P1.Y(rel.p)) < 12 && x - P1.X(rel.q) < 10 && P1.X(rel.q) - x < 30) ?? null; };
  const move = e => { const { x, y } = localIn(cv, e); set('q', P1.xAt(x)); let p = P1.yAt(y); const on = -state.s.q * state.s.q / 4; if (Math.abs(p - on) < 0.08) p = on; state.s.p = clamp(+p.toFixed(4), ...LIMITS.p); update(); };
  cv.addEventListener('pointerdown', e => { const rel = canon(e); if (near(e)) { held = true; cv.setPointerCapture(e.pointerId); } else if (rel) { state.s.p = rel.p; state.s.q = rel.q; update(); } });
  cv.addEventListener('pointermove', e => { if (held) move(e); else cv.style.cursor = near(e) ? 'move' : canon(e) ? 'pointer' : 'default'; });
  cv.addEventListener('pointerup', e => { held = false; try { cv.releasePointerCapture(e.pointerId); } catch { /* released */ } });
  cv.addEventListener('dblclick', e => { if (P1) move(e); }); }

function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const changed = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }), `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1} · ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changed ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changed }), rail.rule,
    ...Object.entries(RELATIONS).map(([k, rel]) => rail.btn('canon', rel.unit, `${KIND_NAME[k]} numbers`, { text: true, v: k, on: rel.p === state.s.p && rel.q === state.s.q })),
  ].join('');
}
const page = casePage({
  state, cases: CASES, apply: compute, draw, renderRail,
  onRail: (r, b) => { const rel = RELATIONS[b.dataset.v]; if (r === 'canon' && rel) { state.s.p = rel.p; state.s.q = rel.q; update(); } },
  general: GENERAL, equations: EQUATIONS, sources: SOURCES,
});
controls.fill(document);
rowTips($('readout'));
page.start();
