/**
 * Generalized Complex Numbers · Three Number Systems: the page. State, controls and drawing; the numbers come from model.js.
 * See the comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { eqNumber, onPanel } from '../../../../assets/formulas.js';
import { plot, ticks, richText, rgba } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, layout, casePage, segClick, SC, $, lin, clamp, localIn, rail, tipRow, tableHead as head } from '../../../../assets/workbench.js';
import { RELATIONS } from '../numbers.js';
import { SOURCES, EQ_RELATION, EQ_PRODUCT, EQ_NORM, EQ_EXP, num } from '../equations.js';
import { KIND } from '../parts.js';
import { CASES, LIMITS, KIND_NAME, MOVE, GRID_EDGE, unitOf, solve } from './model.js';

initShell({ page: 'demo' });
layout();

/*
 * One colour per kind of number on the whole page (parts.js); green is e^(xθ), the point θ moves; z₁ is orange and
 * z₂ dark, in the plots as in the settings that belong to them. The term with x² is light blue: no number has that colour.
 */
const NOW = C['data-highlight'], TERM = C['data-e'], Z1 = C['data-d'], Z2 = C['ink-700'];
const EQUATIONS = [onPanel(EQ_RELATION, 1), onPanel(EQ_EXP, [2, 3]), onPanel(EQ_NORM, 2), onPanel(EQ_PRODUCT, 4)];
const DISPLAY_ONLY = ['map', 'op'];
const GENERAL = `<h2>What This Page Shows</h2>
  <p>Complex numbers add one unit to the reals, with the square −1. Other squares are possible, and a relation <i>x</i>² = <i>q x</i> + <i>p</i> covers them all. Panel 1 is the plane of all such relations: below the parabola they give complex numbers, above it split-complex numbers, and on it dual numbers. The three are equals, each what the same construction gives for another relation; none is a special case of another. For the three canonical relations the unit takes its usual letter, i, ε or j; for every other relation it is <i>x</i>.</p>
  <p>Panels 2 and 3 show what sets them apart: the path of e<sup><i>xθ</i></sup>, and what a map does to the plane, multiplying by e<sup><i>xθ</i></sup> first. Panel 4 adds, multiplies or divides the two numbers <i>z</i><sub>1</sub> and <i>z</i><sub>2</sub>: the sum is the same in every system, the product differs in one term. The dual numbers are the ones that differentiate, because their term in <i>x</i>² vanishes [@rehner, Eq. 2]; the other pages of this topic use that.</p>
  <h2>Using the Plots</h2>
  <p>Drag the green point in panel 1 to change the relation; it snaps to the parabola and to i, ε and j. Drag the green point of e<sup><i>xθ</i></sup> in panel 2 or 3 along its path to set <i>θ</i>; it holds at every 45°. The orange point <i>z</i><sub>1</sub> can be dragged anywhere. Choose the map of panel 3 and the operation of panel 4 beside their titles. On the left, the settings of <i>z</i><sub>1</sub>, <i>z</i><sub>2</sub> and <i>θ</i> carry the colour of their point. Click the unit of <i>θ</i> for degrees or plain radians. A case only sets values; hover it for what it shows.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null };
let R = null;
function compute() { R = solve(state.s); }

/* ---------------------------------------------------------------------------
   The letter of the unit and the names that go with it
   --------------------------------------------------------------------------- */
const U = () => unitOf(state.s);
const uH = () => (U() === 'x' ? '<i>x</i>' : U());   // in HTML
const uC = () => (U() === 'x' ? '*x*' : U());        // on a canvas (plot.js marks)
/** What b is called: the dual part for dual numbers, the imaginary part for the other two. */
const partName = () => (R?.kind === 'dual' ? 'dual part' : 'imaginary part');
/** e^(xθ) written the way each system is usually written. */
function expForm() {
  const u = uH(), e = `e<sup>${u}<i>θ</i></sup>`;
  if (U() === 'i') return `${e} = cos <i>θ</i> + i sin <i>θ</i>`;
  if (U() === 'ε') return `${e} = 1 + ε<i>θ</i>`;
  if (U() === 'j') return `${e} = cosh <i>θ</i> + j sinh <i>θ</i>`;
  return `${e} = <i>a</i> + <i>b x</i>`;
}
/** Panel 3's map as a title and as the label of an image on the canvas. */
const MAP_TITLE = { mul: () => `<i>z</i> ↦ <i>z</i> e<sup>${uH()}<i>θ</i></sup>`, square: () => '<i>z</i> ↦ <i>z</i>²', exp: () => '<i>z</i> ↦ e<sup><i>z</i></sup>', inv: () => '<i>z</i> ↦ 1/<i>z</i>' };
// a subscript cannot sit inside a superscript, so e to the z₁ is written exp(z₁)
const MAP_OF = { mul: z => `${z} e^${uC()}*θ*^`, square: z => `${z}^2^`, exp: z => (z === '*z*' ? 'e^*z*^' : `exp(${z})`), inv: z => `1/${z}` };
const OP_TITLE = { add: '<i>z</i><sub>1</sub> + <i>z</i><sub>2</sub>', mul: '<i>z</i><sub>1</sub> <i>z</i><sub>2</sub>', div: '<i>z</i><sub>1</sub> / <i>z</i><sub>2</sub>' };

/** q x + p on a canvas, without a term that is zero: "2 x − 1", "−1", "0". */
const relOf = u => {
  const { p, q } = state.s, sign = v => (v < 0 ? '−' : '+');
  const qx = q === 1 ? u : q === -1 ? `−${u}` : `${num(q, 4)} ${u}`;   // no coefficient 1 before the unit
  return q !== 0 && p !== 0 ? `${qx} ${sign(p)} ${num(Math.abs(p), 4)}` : q !== 0 ? qx : p > 0 ? `+${num(p, 4)}` : num(p, 4);
};
const relC = () => relOf(uC()), relH = () => relOf(uH());   // on a canvas, in HTML
/** θ is caught at every multiple of π/4 (45°) it comes within 0.06 rad of while dragged. */
const STEP = Math.PI / 4, snapTheta = th => (Math.abs(th - STEP * Math.round(th / STEP)) < 0.06 ? STEP * Math.round(th / STEP) : th);
/** θ in the unit chosen on the left: a multiple of π, degrees or plain radians. */
const thetaStr = v => { const u = controls.unit('theta'), t = +u.to(v).toFixed(3); return u.u === '°' ? `${t}°` : u.u === 'π' ? `${t} π` : `${t}`; };

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
const lab = (v, d = 1) => String(+v.toFixed(d)), no = [undefined, false];
let P1 = null, P2 = null, P3 = null;
/** A plot of a plane with the same scale on both axes: half is half the height of the range, centred at the origin. */
function plane(cv, half, sc) {
  const m = CHART.margin, w = cv.clientWidth - m.l * sc - m.r, h = cv.clientHeight - m.t - m.b * sc, wide = half * Math.max(w, 1) / Math.max(h, 1);
  const p = plot(cv, { x: [-wide, wide], y: [-half, half], xlabel: 'real part *a* / –', ylabel: `${partName()} *b* / –`, xticks: ticks(-wide, wide, 6, v => lab(v, 0)), yticks: ticks(-half, half, 6, v => lab(v, 0)), scale: sc });
  p.line([-wide, wide], [0, 0], C['line-zero'], 1); p.line([0, 0], [-half, half], C['line-zero'], 1);
  return p;
}
/** A line through points, broken where a point is missing or runs far off the plot (1/z near a number without an inverse). */
function brokenLine(p, pts, col, w, dash) {
  let run = [];
  const flush = () => { if (run.length > 1) p.line(run.map(q => q[0]), run.map(q => q[1]), col, w, dash); run = []; };
  for (const q of pts) { if (q && Math.hypot(q[0], q[1]) < 60) run.push(q); else flush(); }
  flush();
}

/** Panel 1: the plane of relations; the parabola q² + 4p = 0, the three canonical relations, the relation of the settings. */
function drawRelation(cv, sc) {
  const s = state.s, [lo, hi] = LIMITS.q, qs = Array.from({ length: 101 }, (_, i) => lo + (hi - lo) * i / 100), par = qs.map(q => -q * q / 4);
  const p = plot(cv, { x: LIMITS.q, y: LIMITS.p, xlabel: '*q* / –', ylabel: '*p* / –', xticks: ticks(lo, hi, 5, v => lab(v, 0)), yticks: ticks(...LIMITS.p, 5, v => lab(v, 0)), scale: sc }), { ctx } = p;
  // above the parabola split-complex, below it complex
  const fill = (edge, col) => { ctx.fillStyle = rgba(col, 0.12); ctx.beginPath(); qs.forEach((q, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, p.X(q), p.Y(Math.max(par[i], LIMITS.p[0])))); ctx.lineTo(p.X(hi), p.Y(edge)); ctx.lineTo(p.X(lo), p.Y(edge)); ctx.closePath(); ctx.fill(); };
  fill(LIMITS.p[1], KIND.split); fill(LIMITS.p[0], KIND.complex);
  // the axes q = 0 and p = 0, faint: where the three canonical relations sit
  p.line(LIMITS.q, [0, 0], C['line-zero'], 1); p.line([0, 0], LIMITS.p, C['line-zero'], 1);
  p.line(qs, par, KIND.dual, CHART.lineData);
  p.text('split-complex, *D* > 0', 0, 1.9, KIND.split, 'center', ...no); p.text('complex, *D* < 0', 0, -2.1, KIND.complex, 'center', ...no); p.text('dual, *D* = 0', 1.45, -0.35, KIND.dual, 'left', ...no);
  for (const [k, rel] of Object.entries(RELATIONS)) { p.dot(rel.q, rel.p, KIND[k], 4); p.text(`${rel.unit}`, rel.q - 0.15, rel.p + 0.08, KIND[k], 'right', ...no); }
  p.dot(s.q, s.p, NOW, 6);
  // the relation of the green point, written beside it, on the side with room
  const right = s.q < 1.2;
  p.text(`${uC()}² = ${relC()}`, s.q + (right ? 0.14 : -0.14), s.p + (s.p < 1.8 ? 0.2 : -0.32), NOW, right ? 'left' : 'right', ...no);
  p.axes();
  return p;
}

/** Panel 2: the path of e^(xθ) over θ, the curve of norm 1, the numbers of norm 0, z₁ and the point at θ. */
function drawPath(cv, sc) {
  const p = plane(cv, 3, sc), col = KIND[R.kind];
  for (const slope of R.zero) p.line([-4 * slope, 4 * slope], [-4, 4], C['ink-500'], 1, [2, 3]);
  for (const branch of R.unit) p.line(branch.map(q => q[0]), branch.map(q => q[1]), C['ink-300'], CHART.lineThin, CHART.dash);
  p.line(R.path.map(q => q[0]), R.path.map(q => q[1]), col, CHART.lineData);
  // the places θ snaps to, every π/4, as small marks on the path
  R.thetas.forEach((th, i) => { if (Math.abs(th / STEP - Math.round(th / STEP)) < 1e-9) p.dot(R.path[i][0], R.path[i][1], C['ink-300'], 2.5); });
  p.dot(1, 0, C['ink-500'], 3);
  // the labels sit in the plot: the path at θ = −π/4; the curve of norm 1 where it leaves the path; the lines of norm 0 at their top
  const at = R.path[R.thetas.findIndex(th => Math.abs(th + STEP) < 1e-9)];
  p.text(`e^${uC()}*θ*^`, at[0] + 0.18, at[1] - 0.3, col, 'left', ...no);
  // where the curve of norm 1 is the path (q = 0) its label goes under the path's; else on its other branch, low on the left
  const other = (R.unit[1] ?? []).filter(q => Math.abs(q[1]) < 2.7 && Math.abs(q[0]) < 4).sort((m, n) => Math.abs(m[1] + 2) - Math.abs(n[1] + 2))[0];
  if (state.s.q !== 0 && other) p.text('norm 1', other[0] - 0.15, other[1], C['ink-500'], 'right', ...no);
  else if (R.unit.length) p.text('norm 1', at[0] + 0.18, at[1] - 0.75, C['ink-500'], 'left', ...no);
  for (const slope of R.zero) p.text('norm 0', 2.6 * slope + 0.12, 2.6, C['ink-500'], 'left', ...no);
  p.dot(R.z[0], R.z[1], Z1); p.text('*z*_1_', R.z[0] + 0.15, R.z[1] + 0.2, Z1, 'left', ...no);
  p.dot(R.u[0], R.u[1], NOW); p.text(`*θ* = ${thetaStr(state.s.theta)}`, R.u[0] + 0.18, R.u[1] + 0.22, NOW, 'left', ...no);
  p.axes();
  return p;
}

/** Panel 3: the unit square and z₁, and what the chosen map makes of them; for the product, the way z₁ goes there. */
function drawMap(cv, sc) {
  const s = state.s, p = plane(cv, 3, sc), col = KIND[R.kind], mul = s.map === 'mul';
  // the grid and its image: the edge of the square drawn heavier than the lines inside it
  const w = i => (GRID_EDGE.includes(i) ? CHART.lineData : CHART.lineThin);
  R.base.forEach((e, i) => { if (GRID_EDGE.includes(i)) p.line(e.map(q => q[0]), e.map(q => q[1]), C['ink-300'], CHART.lineThin, CHART.dash); });
  R.square.forEach((e, i) => brokenLine(p, e, col, w(i)));
  // z₁ to its image, along the map; where the steps have no value (no logarithm), a dotted straight line instead
  const whole = R.way.every(Boolean);
  if (whole) p.line(R.way.map(q => q[0]), R.way.map(q => q[1]), Z1, CHART.lineThin, CHART.dash);
  else if (R.image) p.line([R.z[0], R.image[0]], [R.z[1], R.image[1]], Z1, 1, [2, 3]);
  // the labels sit in the plot, each on the side away from the square: the grid right of it, its image beside the
  // image of the corner (1.5, 0), z₁'s image beside its point
  p.text('grid', 1.62, 0.78, C['ink-500'], 'left', ...no);
  const away = q => { const right = q[0] >= 1; return [q[0] + (right ? 0.15 : -0.15), q[1] + (q[1] >= 0.5 ? 0.22 : -0.38), right ? 'left' : 'right']; };
  const corner = R.square[0][40];
  if (corner && Math.abs(corner[0]) < 2.6 && Math.abs(corner[1]) < 2.6) { const [x, y, al] = away(corner); p.text(MAP_OF[s.map]('*z*'), x, y, col, al, ...no); }
  p.dot(R.z[0], R.z[1], Z1); p.text('*z*_1_', R.z[0] + 0.15, R.z[1] + 0.2, Z1, 'left', ...no);
  if (R.image) { const [x, y, al] = away(R.image); p.dot(R.image[0], R.image[1], Z1, 4); p.text(MAP_OF[s.map]('*z*_1_'), x, y, Z1, al, ...no); }
  if (mul) { p.dot(R.u[0], R.u[1], NOW); p.text(MOVE[R.kind], 0, -2.6, C['ink-700'], 'center', ...no); }
  p.axes();
  return p;
}

/**
 * Panel 4: z₁ + z₂, z₁ z₂ or z₁ / z₂ as a derivation. One line per step, the lines aligned at their equals sign, and
 * right of a line, after a bar, the rule that is applied to it. z₁ is written in its orange, z₂ in its dark ink.
 */
function drawOperation(cv, sc) {
  const p = plot(cv, { x: [0, 1], y: [0, 1], margin: { l: 0, r: 0, t: 0, b: 0 }, scale: sc }), { ctx, W, H } = p, small = p.font('annotation'), s = state.s, u = uC();
  const n = v => (v < 0 ? `(${num(v, 4)})` : num(v, 4)), sign = v => (v < 0 ? '−' : '+'), abs = v => num(Math.abs(v), 4);
  const pair = (a, b) => `${num(a, 4)} ${sign(b)} ${abs(b)} ${u}`;
  const rel = relC();
  const z1 = [`(${pair(s.a, s.b)})`, Z1], z2 = [`(${pair(s.c, s.d)})`, Z2];
  // the product of two numbers whose terms are t, as the two lines before and after the relation is applied
  const expand = (t, tail = '') => {
    const head = `= ${n(t.ac)} ${sign(t.cross)} ${abs(t.cross)} ${u} `;
    return t.bd === 0 ? [{ runs: [[head + tail]] }] : [
      { runs: [[head], [`${sign(t.bd)} ${abs(t.bd)} ${u}²`, TERM], [tail]], rule: `${u}² = ${rel}` },
      { runs: [[head], [`${sign(t.bd)} ${abs(t.bd)} (${rel})`, TERM], [tail]] },
    ];
  };
  let lhs, lines, note;
  if (s.op === 'add') {
    lhs = [z1, [' + '], z2];
    lines = [{ runs: [[`= (${num(s.a, 4)} + ${n(s.c)}) + (${num(s.b, 4)} + ${n(s.d)}) ${u}`]] }, { runs: [[`= ${pair(...R.sum)}`, KIND[R.kind]]], bold: true }];
    note = 'the sum is the same in every number system';
  } else if (s.op === 'mul') {
    lhs = [z1, [' '], z2];
    lines = [...expand(R.terms), { runs: [[`= ${pair(...R.zw)}`, KIND[R.kind]]], bold: true }];
    note = R.terms.bd === 0 ? `no term in ${u}²: the same in every number system`
      : U() === 'i' ? 'i² = −1: the term moves to the real part, with its sign turned'
        : U() === 'ε' ? 'ε² = 0: the term drops out'
          : U() === 'j' ? 'j² = +1: the term moves to the real part'
            : `${u}² = ${rel}: the term goes to both parts`;
  } else {
    const Q = R.quot, N = num(R.normW, 4);
    lhs = [z1, [' / '], z2];
    if (!Q.value) {
      lines = [{ runs: [['= no number']], bold: true }];
      note = `*N*(*z*_2_) = 0: *z*_2_ has no inverse`;
    } else {
      lines = [
        { runs: [[`= `], z1, [` (${pair(...Q.conj)}) / ${N}`]], rule: `*z̄*_2_ = ${pair(...Q.conj)}` },
        // the product above the line, in brackets over the real denominator
        ...expand(Q.terms, `) / ${N}`).map(q => ({ ...q, runs: [['= ('], ...q.runs.map(([t, c], k) => [k === 0 ? t.slice(2) : t, c])] })),
        { runs: [[`= ${pair(...Q.value)}`, KIND[R.kind]]], bold: true },
      ];
      note = `times *z̄*_2_ above and below: the denominator *N*(*z*_2_) = ${N} is real`;
    }
  }
  // the largest font in which the widest line, with its left side and its rule, fits the panel
  const width = (txt, f) => richText(ctx, txt, 0, 0, f, 'left', false), gap = 14 * sc, runsW = (runs, f) => runs.reduce((a, [txt]) => a + width(txt, f), 0);
  const fit = f => { const l = runsW(lhs, f), r = Math.max(...lines.map(q => runsW(q.runs, f))), k = Math.max(0, ...lines.map(q => (q.rule ? width(`|  ${q.rule}`, small) + gap : 0))); return { f, l, r, k, all: l + 6 + r + k }; };
  const m = [p.font('axis'), small].map(fit).find(q => q.all <= W - 16) ?? fit(small), x0 = Math.max(8, (W - m.all) / 2) + m.l, step = Math.min(0.17 * H, 30 * sc), y0 = 0.42 * H - step * (lines.length - 1) / 2;
  let xl = x0 - m.l;
  for (const [txt, col] of lhs) { ctx.fillStyle = col ?? C['ink-900']; xl += richText(ctx, txt, xl, y0, m.f, 'left'); }
  lines.forEach((q, i) => {
    let x = x0 + 6; const y = y0 + i * step, f = q.bold ? p.font(m.f === small ? 'annotation' : 'axis', 600) : m.f;
    for (const [txt, col] of q.runs) { ctx.fillStyle = col ?? C['ink-900']; x += richText(ctx, txt, x, y, f, 'left'); }
    if (q.rule) { ctx.fillStyle = TERM; richText(ctx, `|  ${q.rule}`, x0 + 6 + m.r + gap, y, small, 'left'); }
  });
  ctx.fillStyle = C['ink-500']; richText(ctx, note, W / 2, 0.9 * H, small, 'center');
}

function drawPanels() {
  const s = state.s, sc = SC(), col = KIND[R.kind], u = uH();
  P1 = drawRelation($('cRel'), sc);
  $('subRel').innerHTML = 'Every point is a relation <i>x</i>² = <i>q x</i> + <i>p</i>: complex numbers below the parabola <i>q</i>² + 4<i>p</i> = 0, split-complex above it, dual on it. Drag the green point.';
  $('tPath').innerHTML = expForm();
  P2 = drawPath($('cPath'), sc);
  $('subPath').innerHTML = `e<sup>${u}<i>θ</i></sup> for <i>θ</i> from −π to π in the plane of the two parts, with the numbers of norm 1 (dashed) and of norm 0, which have no inverse (dotted). Drag the green point along its path: it holds at every 45°, the small marks. <i>z</i><sub>1</sub> can be dragged too.`;
  $('tMap').innerHTML = MAP_TITLE[s.map]();
  P3 = drawMap($('cMul'), sc);
  $('subMul').innerHTML = `A unit square as a grid, and <i>z</i><sub>1</sub>, with every point ${s.map === 'mul' ? `multiplied by e<sup>${u}<i>θ</i></sup>` : 'mapped'}; dashed, the way <i>z</i><sub>1</sub> goes to its image along the map${R.way.every(Boolean) ? '' : ' (here dotted and straight: on the way <i>z</i><sub>1</sub> would need a logarithm, which a split-complex number beyond its norm-0 lines does not have)'}. Where grid lines cross at right angles before, complex maps keep the right angle; the other two systems do not.`;
  $('tOp').innerHTML = OP_TITLE[s.op];
  drawOperation($('cProd'), sc);
  $('subProd').innerHTML = { add: 'The sum of <i>z</i><sub>1</sub> and <i>z</i><sub>2</sub>, part by part.', mul: `The product of <i>z</i><sub>1</sub> and <i>z</i><sub>2</sub>, step by step. After the bar: the relation, applied to the term in ${u}².`, div: `The quotient of <i>z</i><sub>1</sub> and <i>z</i><sub>2</sub>: above and below times the conjugate of <i>z</i><sub>2</sub>, then the product as for <i>z</i><sub>1</sub> <i>z</i><sub>2</sub>.` }[s.op];
  const canon = Object.entries(RELATIONS).find(([, r]) => r.p === s.p && r.q === s.q)?.[0] ?? '';
  setSeg($('canon'), canon); setSeg($('mapSeg'), s.map); setSeg($('opSeg'), s.op);
  $('mapSeg').querySelector('[data-v="mul"]').innerHTML = `<i>z</i> e<sup>${u}<i>θ</i></sup>`;
  // the settings carry the colour of what they belong to; the relation that of its kind of number
  document.querySelectorAll('[data-mark="rel"]').forEach(el => el.style.setProperty('--c', col));
}

function drawTable() {
  const s = state.s, eq = t => eqNumber(EQUATIONS, t), u = uH(), pair = z => (z ? `${num(z[0], 4)} ${z[1] < 0 ? '−' : '+'} ${num(Math.abs(z[1]), 4)} ${u}` : 'none');
  const z1 = '<i>z</i><sub>1</sub>', z2 = '<i>z</i><sub>2</sub>';
  const REL = 'One Unit, One Relation', NORM = 'Norm and Inverse', PROD = 'The Product', EXP = 'The Exponential of the Unit';
  let r = head('the relation');
  r += tipRow(`${u}²`, relH(), 'What the square of the unit is.', REL, eq);
  r += tipRow('<i>D</i> = <i>q</i>² + 4<i>p</i>', num(R.D, 4), 'Discriminant: its sign decides the kind of number.', REL, eq);
  r += tipRow('kind', KIND_NAME[R.kind], 'Complex for <i>D</i> &lt; 0, dual for <i>D</i> = 0, split-complex for <i>D</i> &gt; 0.', REL, eq);
  r += head(`at <i>θ</i> = ${thetaStr(s.theta)}`);
  r += tipRow(`e<sup>${u}<i>θ</i></sup>`, pair(R.u), 'The exponential of the unit times <i>θ</i>.', EXP, eq);
  r += tipRow('its norm', num(R.normU, 4), 'e<sup><i>qθ</i></sup>: 1 for every relation without a term in the unit.', NORM, eq);
  r += tipRow('multiplying by it is', MOVE[R.kind], 'What the multiplication does to the plane of the two parts.', EXP, eq);
  r += head('the two numbers');
  r += tipRow(z1, pair(R.z), 'The first number.') + tipRow(z2, pair(R.w), 'The second number.');
  r += tipRow(`${z1} + ${z2}`, pair(R.sum), 'Their sum: part by part, the same in every number system.');
  r += tipRow(`${z1} ${z2}`, pair(R.zw), 'Their product in this number system.', PROD, eq);
  r += tipRow(`${z1} / ${z2}`, pair(R.quot.value), `Their quotient: ${z1} times the inverse of ${z2}; none where ${z2} has the norm 0.`, NORM, eq);
  r += tipRow(`<i>N</i>(${z1}) · <i>N</i>(${z2})`, `${num(R.normZ, 4)} · ${num(R.normW, 4)}`, 'The norms: zero where a number has no inverse.', NORM, eq);
  r += tipRow(`${z1}⁻¹`, pair(R.inverse), `Inverse of ${z1}: its conjugate over its norm.`, NORM, eq);
  $('readout').innerHTML = r;
  $('sideNote').innerHTML = 'Hover a row for what it is and the equation behind it.';
}

function draw() { drawPanels(); drawTable(); relabel(); sums(); controls.refresh(); }
function update() { compute(); draw(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const INFO = {
  q: () => ['The Linear Part of the Relation', 'In <i>x</i>² = <i>q x</i> + <i>p</i>. It shifts the unit: with <i>q</i> ≠ 0 the unit is a canonical one, moved along the real axis and scaled.'],
  p: () => ['The Constant Part of the Relation', 'In <i>x</i>² = <i>q x</i> + <i>p</i>. With <i>q</i> = 0: −1 gives the complex numbers, 0 the dual numbers, +1 the split-complex numbers.'],
  theta: () => ['The Parameter of the Exponential', `Panels 2 and 3 multiply by e<sup>${uH()}<i>θ</i></sup>: an angle for complex numbers, a shear for dual numbers, a hyperbolic angle for split-complex numbers. Click the unit for degrees or plain radians.`],
  a: () => ['First Number, Real Part', `<i>z</i><sub>1</sub> = <i>a</i> + <i>b</i> ${uH()}, the orange point in panels 2 and 3 and the first number in panel 4.`],
  b: () => [`First Number, ${partName()[0].toUpperCase()}${partName().slice(1)}`, `<i>z</i><sub>1</sub> = <i>a</i> + <i>b</i> ${uH()}. For a dual number this part is a derivative.`],
  c: () => ['Second Number, Real Part', `<i>z</i><sub>2</sub> = <i>c</i> + <i>d</i> ${uH()}, the second number in panel 4.`],
  d: () => [`Second Number, ${partName()[0].toUpperCase()}${partName().slice(1)}`, `<i>z</i><sub>2</sub> = <i>c</i> + <i>d</i> ${uH()}. The product <i>b d</i> meets ${uH()}², the one term in which the number systems differ.`],
};
const info = ([title, text]) => `<div class="tip-title">${title}</div><p>${text}</p>`;
const LABEL = {
  q: () => '<i>q</i>', p: () => '<i>p</i>', theta: () => '<i>θ</i>',
  a: () => '<i>z</i><sub>1</sub>: real part <i>a</i>', b: () => `<i>z</i><sub>1</sub>: ${partName()} <i>b</i>`,
  c: () => '<i>z</i><sub>2</sub>: real part <i>c</i>', d: () => `<i>z</i><sub>2</sub>: ${partName()} <i>d</i>`,
};
const DEF = { q: 0, p: 0, theta: 0, a: 1, b: 0, c: 1, d: 0 };
const set = (key, v) => { state.s[key] = clamp(+(+v).toFixed(key === 'theta' ? 6 : 2), ...LIMITS[key]); };
// θ is held in rad and shown as a multiple of π until the reader picks degrees or plain radians
const THETA_UNITS = [{ u: 'π', to: v => v / Math.PI, from: v => v * Math.PI }, { u: '°', to: v => v * 180 / Math.PI, from: v => v * Math.PI / 180 }, { u: 'rad', to: v => v, from: v => v }];
const controls = valueControls({
  bindOf: key => ({
    label: LABEL[key](), info: info(INFO[key]()), def: DEF[key], get: () => state.s[key], set: v => set(key, v), caseV: () => caseS()[key], redraw: 'update',
    ...(key === 'theta' ? { units: THETA_UNITS, ...lin(...LIMITS.theta, 0.005, 3), fmt: v => String(+(+v).toFixed(3)) } : { unit: '', ...lin(...LIMITS[key], 0.05, 2) }),
  }),
  update, draw, onUnit: () => draw(),
});
/** The labels name the part b after the kind of number: refilled only when that name changes. */
let shownPart = '';
function relabel() {
  if (partName() === shownPart) return;
  shownPart = partName();
  controls.fill(document.querySelector('.sgroup[data-g="numbers"]'));
}
const sums = foldingGroups(() => ({
  relation: `${uH()}² = ${relH()} · ${KIND_NAME[R.kind]}`, angle: `<i>θ</i> = ${thetaStr(state.s.theta)}`,
  numbers: `<i>z</i><sub>1</sub> = ${num(state.s.a, 3)}, ${num(state.s.b, 3)} · <i>z</i><sub>2</sub> = ${num(state.s.c, 3)}, ${num(state.s.d, 3)}`,
}));
segClick('canon', v => { const rel = RELATIONS[v]; if (rel) { state.s.p = rel.p; state.s.q = rel.q; update(); } });
segClick('mapSeg', v => { state.s.map = v; compute(); draw(); });
segClick('opSeg', v => { state.s.op = v; draw(); });

/*
 * Points that can be dragged: each canvas lists its points, every one with where it is and what a drag to a
 * place in the plot sets. A press within 14 px of a point holds it; the pointer then moves it.
 */
function draggable(cv, plotOf, pointsOf, onPress = () => false) {
  let held = null;
  const at = e => { const P = plotOf(); if (!P) return null; const { x, y } = localIn(cv, e); return { P, x, y }; };
  const nearest = e => { const a = at(e); if (!a) return null; let best = null, dist = 14; for (const pt of pointsOf()) { const d = Math.hypot(a.x - a.P.X(pt.x), a.y - a.P.Y(pt.y)); if (d < dist) { dist = d; best = pt; } } return best; };
  cv.addEventListener('pointerdown', e => { held = nearest(e); if (held) cv.setPointerCapture(e.pointerId); else onPress(e); });
  cv.addEventListener('pointermove', e => { if (held) { const a = at(e); held.drag(a.P.xAt(a.x), a.P.yAt(a.y), a); update(); } else cv.style.cursor = nearest(e) ? 'move' : 'default'; });
  cv.addEventListener('pointerup', e => { held = null; try { cv.releasePointerCapture(e.pointerId); } catch { /* released */ } });
}
/** θ of the point of the path nearest to a place on the plot, measured on screen. */
const thetaNear = a => { let best = 0, dist = Infinity; R.path.forEach((q, i) => { const d = Math.hypot(a.x - a.P.X(q[0]), a.y - a.P.Y(q[1])); if (d < dist) { dist = d; best = R.thetas[i]; } }); return best; };
const pointZ1 = () => ({ x: state.s.a, y: state.s.b, drag: (x, y) => { set('a', x); set('b', y); } });
const pointU = () => ({ x: R.u[0], y: R.u[1], drag: (x, y, a) => set('theta', snapTheta(thetaNear(a))) });
draggable($('cPath'), () => P2, () => [pointU(), pointZ1()]);
draggable($('cMul'), () => P3, () => (state.s.map === 'mul' ? [pointU(), pointZ1()] : [pointZ1()]));

// panel 1: the point is dragged in both directions; near the parabola it snaps onto it, near i, ε or j onto them
{ const cv = $('cRel');
  const canonAt = e => { if (!P1) return null; const { x, y } = localIn(cv, e); return Object.values(RELATIONS).find(rel => Math.abs(y - P1.Y(rel.p)) < 12 && x - P1.X(rel.q) < 10 && P1.X(rel.q) - x < 30) ?? null; };
  const toRelation = (q, p) => {
    const snap = Object.values(RELATIONS).find(rel => Math.hypot(q - rel.q, p - rel.p) < 0.15);
    if (snap) { state.s.q = snap.q; state.s.p = snap.p; return; }
    set('q', q); const on = -state.s.q * state.s.q / 4; state.s.p = clamp(+(Math.abs(p - on) < 0.08 ? on : p).toFixed(4), ...LIMITS.p);
  };
  // a click on i, ε or j (the dot or its letter left of it) sends the point there
  draggable(cv, () => P1, () => [{ x: state.s.q, y: state.s.p, drag: toRelation }], e => { const rel = canonAt(e); if (rel) { state.s.p = rel.p; state.s.q = rel.q; update(); } });
  cv.addEventListener('dblclick', e => { if (!P1) return; const { x, y } = localIn(cv, e); toRelation(P1.xAt(x), P1.yAt(y)); update(); }); }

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
  state, cases: CASES, displayOnly: DISPLAY_ONLY, apply: compute, draw, renderRail,
  onRail: (r, b) => { const rel = RELATIONS[b.dataset.v]; if (r === 'canon' && rel) { state.s.p = rel.p; state.s.q = rel.q; update(); } },
  general: GENERAL, equations: EQUATIONS, sources: SOURCES,
});
// the settings of z₁, z₂ and θ carry the colour of their point
for (const [keys, col] of [[['theta'], NOW], [['a', 'b'], Z1], [['c', 'd'], Z2]]) for (const k of keys) $$(`.vctl[data-k="${k}"]`).forEach(el => { el.dataset.mark = ''; el.style.setProperty('--c', col); });
for (const el of $$('.sgroup[data-g="relation"] .ctl')) el.dataset.mark = 'rel';
controls.fill(document);
rowTips($('readout'));
page.start();
function $$(sel) { return document.querySelectorAll(sel); }
