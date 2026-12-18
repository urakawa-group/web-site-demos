/**
 * Generalized Complex Numbers | An Equation of State: the page. State, controls and drawing; the numbers come from model.js.
 * See the comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { eqNumber, onPanel } from '../../../../assets/formulas.js';
import { plot, ticks, richText, rgba } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, layout, casePage, segClick, SC, $, lin, clamp, dragRuler, grip, rail, tipRow, tableHead as head, tableGroup } from '../../../../assets/workbench.js';
import { SOURCES, EQ_PR, EQ_FIRST, EQ_SEEDS, EQ_PROPS, num } from '../equations.js';
import { SEEDS } from '../eos.js';
import { drawParts, KIND, labelLines, fitFont, sizeOf, resized, mathText } from '../parts.js';
import { CASES, DISPLAY_ONLY, LIMITS, PROPS, SUBSTANCE, P, solve } from './model.js';

initShell({ page: 'demo' });
layout();

/** One colour per unit on the whole page, as on the page of second derivatives; green is the state. */
const UNIT = { one: C['data-e'], two: C['data-b'], both: KIND.dual, real: C['ink-700'] };
/** The colour of a derivative under a seed: '' the real part, one variable the unit on it, two variables the product. */
const unitColour = (seed, k) => { const [one] = SEEDS[seed]; return k === '' ? UNIT.real : k.length === 2 ? UNIT.both : k === one ? UNIT.one : UNIT.two; };
const NOW = C['data-highlight'], P_RANGE = [-40, 160];   // bar: the liquid side of a cold isotherm leaves this range
const EQUATIONS = [onPanel(EQ_PR, 1), onPanel(EQ_FIRST, [1, 2]), onPanel(EQ_SEEDS, [2, 4]), onPanel(EQ_PROPS, 3)];
const GENERAL = `<h2>What This Page Shows</h2>
  <p>An equation of state written as one function, the residual Helmholtz energy of ${SUBSTANCE.name} by Peng and Robinson, and nothing else: no formula for the pressure, none for a compressibility. The function is evaluated with hyper-dual numbers, and the parts of the result are the derivatives every property is made of [@rehner, Eqs. 29 and 33 to 35]. This is how FeOs computes properties, for PC-SAFT as for this small equation [@rehner, Sect. 4].</p>
  <p>The switch above panel 2 sets where the two units sit. Panel 4 collects what three evaluations give. The values on the right are checked against the derivatives taken by hand.</p>
  <h2>Using the Plots</h2>
  <p>Drag the green ruler in panel 1 or 3 to change the volume. The dashed part of an isotherm below the critical temperature is not stable; the page computes no phase equilibrium. A case only sets values; hover it for what it shows.</p>`;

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
const no = [undefined, false], SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵' }, sup = v => [...String(v)].map(c => SUP[c]).join('');
const V_TICKS = [2, 3, 4].flatMap(d => [[d, `10${sup(d)}`], [d + Math.log10(3), '']]).filter(t => t[0] <= LIMITS.lv[1]);
let P1 = null, P3 = null;
/** A curve along the isotherm in pieces: the stable points solid, the others dashed. ys: one value per point, NaN to leave out. */
function pieces(p, ys, col) {
  for (const stable of [true, false]) {
    let run = [];
    const flush = () => { if (run.length > 1) p.line(run.map(q => q[0]), run.map(q => q[1]), stable ? col : C['ink-300'], stable ? CHART.lineData : CHART.lineThin, stable ? [] : CHART.dash); run = []; };
    R.iso.forEach((q, i) => {
      // a piece takes one point of the other kind at each end, so the pieces meet
      const mine = q.stable === stable || (R.iso[i - 1]?.stable === stable) || (R.iso[i + 1]?.stable === stable);
      if (mine && Number.isFinite(ys[i])) run.push([q.lv, ys[i]]); else flush();
    });
    flush();
  }
}

/** Panel 1: the isotherm over the molar volume, the state, and the tangent with the slope the hyper-dual number returns. */
function drawIsotherm(cv, sc) {
  const s = state.s, a = R.at, bar = v => v / 1e5;
  const p = plot(cv, { x: LIMITS.lv, y: P_RANGE, xlabel: 'molar volume *v* / cm³ mol⁻¹', ylabel: 'pressure *p* / bar', xticks: V_TICKS, yticks: ticks(...P_RANGE, 5, v => String(v)), scale: sc });
  p.hline(0, C['ink-300']);
  pieces(p, R.iso.map(q => (bar(q.p) > P_RANGE[1] * 1.5 || bar(q.p) < P_RANGE[0] * 1.5 ? NaN : bar(q.p))), C['ink-900']);
  const lvs = Array.from({ length: 21 }, (_, i) => s.lv - 0.12 + 0.24 * i / 20);
  p.line(lvs, lvs.map(l => bar(a.p + a.pv * (10 ** l * 1e-6 - R.v))), UNIT.both, CHART.lineThin);
  p.line([s.lv, s.lv], P_RANGE, NOW, 1.2, [4, 3]);
  p.dot(s.lv, clamp(bar(a.p), ...P_RANGE), NOW);
  // the names sit on the lines, no legend: the stable isotherm, its unstable piece, the tangent
  const iso = stable => ({ xs: R.iso.map(q => q.lv), ys: R.iso.map(q => (q.stable === stable && bar(q.p) <= P_RANGE[1] && bar(q.p) >= P_RANGE[0] ? bar(q.p) : NaN)) });
  labelLines(p, [{ ...iso(true), text: 'isotherm', color: C['ink-900'] }, { ...iso(false), text: 'not stable', color: C['ink-500'] },
    { xs: lvs, ys: lvs.map(l => bar(a.p + a.pv * (10 ** l * 1e-6 - R.v))), text: 'tangent', color: UNIT.both }], p.font('annotation'));
  p.axes();
  grip(p, p.X(s.lv), NOW);
  return p;
}

/** Panel 2: the four parts of one evaluation of the residual Helmholtz energy, for the seed of the settings. */
function drawOne(cv, sc) {
  const s = state.s, a = R.at, z = a.parts[s.seed], [one, two] = SEEDS[s.seed], input = k => `*${k}*${one === k ? ' + ε_1_' : ''}${two === k ? ' + ε_2_' : ''}`;
  const first = k => (k === 'T' ? ['−*S*^res^', 'J mol⁻¹ K⁻¹', `*S*^res^ = ${num(a.sRes, 4)} J mol⁻¹ K⁻¹`] : ['−*p*^res^', 'Pa', ['with ', { n: '*RT*', d: '*v*' }, `: *p* = ${num(a.p / 1e5, 5)} bar`]]);
  const second = { TV: [['−(', { n: '∂*p*^res^', d: '∂*T*' }, ')_*v*_'], 'Pa K⁻¹', ['(', { n: '∂*p*', d: '∂*T*' }, `)_*v*_ = ${num(a.pT / 100, 4)} mbar K⁻¹`]], vv: [['−(', { n: '∂*p*^res^', d: '∂*v*' }, ')_*T*_'], 'Pa mol m⁻³', ['(', { n: '∂*p*', d: '∂*v*' }, `)_*T*_ = ${num(a.pv * 1e-11, 4)} bar mol cm⁻³`]], TT: [['−', { n: '*c*_*v*_^res^', d: '*T*' }], 'J mol⁻¹ K⁻²', `*c*_*v*_^res^ = ${num(a.cvRes, 4)} J mol⁻¹ K⁻¹`] }[s.seed];
  const cell = (unit, [what, u, note], v, col) => [[`part with ${unit}: `, ...(Array.isArray(what) ? what : [what])], `${num(v, 8)} ${u}`, note, col];
  drawParts(cv, sc, `one evaluation: *A*^res^(${input('T')}, ${input('v')})`, [
    ['real part: *A*^res^', `${num(z[0], 8)} J mol⁻¹`, 'the residual Helmholtz energy', UNIT.real],
    cell('ε_1_', first(one), z[1], UNIT.one), cell('ε_2_', first(two), z[2], UNIT.two), cell('ε_1_ε_2_', second, z[3], UNIT.both),
  ], [3]);
}

/** Panel 3: one property along the isotherm, from the same derivatives; not drawn where the state is not stable. */
function drawProperty(cv, sc) {
  const s = state.s, def = PROPS[s.prop], vals = R.iso.map(q => (q.stable ? def.of(q) : NaN)), now = R.at.stable ? def.of(R.at) : NaN;
  const f = v => (def.log ? (v > 0 ? Math.log10(v) : NaN) : v), ys = vals.map(f), ok = ys.filter(Number.isFinite);
  const y = def.log ? [Math.floor(Math.min(...ok)), Math.ceil(Math.max(...ok))] : [-1, Math.min(8, Math.max(1, Math.ceil(Math.max(...ok))))];
  if (y[1] <= y[0]) y[1] = y[0] + 1;
  const yt = def.log ? Array.from({ length: y[1] - y[0] + 1 }, (_, i) => [y[0] + i, y[0] + i === 0 ? '1' : `10${sup(y[0] + i)}`]) : ticks(y[0], y[1], 5, v => String(v));
  const p = plot(cv, { x: LIMITS.lv, y, xlabel: 'molar volume *v* / cm³ mol⁻¹', ylabel: `${def.label} / ${def.unit}`, xticks: V_TICKS, yticks: yt, scale: sc });
  if (!def.log) { p.hline(0, C['ink-500']); p.text('cools on expansion', LIMITS.lv[1] - 0.05, 0.45, C['ink-500'], 'right', ...no); p.text('warms', LIMITS.lv[1] - 0.05, -0.55, C['ink-500'], 'right', ...no); }
  let run = [];
  const flush = () => { if (run.length > 1) p.line(run.map(q => q[0]), run.map(q => q[1]), UNIT.both, CHART.lineData); run = []; };
  R.iso.forEach((q, i) => { if (Number.isFinite(ys[i])) run.push([q.lv, clamp(ys[i], y[0], y[1])]); else flush(); });
  flush();
  labelLines(p, [{ xs: R.iso.map(q => q.lv), ys: ys.map(v => (Number.isFinite(v) && v >= y[0] && v <= y[1] ? v : NaN)), text: def.name, color: UNIT.both }], p.font('annotation'));
  p.line([s.lv, s.lv], y, NOW, 1.2, [4, 3]);
  if (Number.isFinite(f(now))) p.dot(s.lv, clamp(f(now), y[0], y[1]), NOW);
  else p.text('not stable here', s.lv + 0.05, y[0] + 0.85 * (y[1] - y[0]), C['ink-500'], 'left', ...no);
  p.axes();
  grip(p, p.X(s.lv), NOW);
  return p;
}

/** Panel 4: the derivatives of the residual energy as a table, and which the evaluation of panel 2 fills. */
function drawTable4(cv, sc) {
  const s = state.s, a = R.at, p = plot(cv, { x: [0, 1], y: [0, 1], margin: { l: 0, r: 0, t: 0, b: 0 }, scale: sc }), { ctx, W, H } = p, font = p.font('annotation'), bold = p.font('annotation', 600);
  const [one, two] = SEEDS[s.seed], t = a.parts;
  // each cell: its derivative, the value, what it gives, the variables it is taken with respect to
  const rows = [
    [['*A*^res^', t.TV[0], 'J mol⁻¹', '']],
    [[[{ n: '∂*A*^res^', d: '∂*T*' }, ' = −*S*^res^'], t.TV[1], 'J mol⁻¹ K⁻¹', 'T'], [[{ n: '∂*A*^res^', d: '∂*v*' }, ' = −*p*^res^'], t.TV[2], 'Pa', 'v']],
    [[[{ n: '∂²*A*^res^', d: '∂*T*²' }, ' → *c*_*v*_^res^'], t.TT[3], 'J mol⁻¹ K⁻²', 'TT'], [[{ n: '∂²*A*^res^', d: '∂*T* ∂*v*' }, ' → (', { n: '∂*p*', d: '∂*T*' }, ')_*v*_'], t.TV[3], 'Pa K⁻¹', 'TV'], [[{ n: '∂²*A*^res^', d: '∂*v*²' }, ' → (', { n: '∂*p*', d: '∂*v*' }, ')_*T*_'], t.vv[3], 'Pa mol m⁻³', 'vv']],
  ];
  const filled = k => k === '' || k === one || k === two || k === s.seed, colour = k => unitColour(s.seed, k);
  const m = 8, rh = (H - 26 * sc - 4 * m) / 3, bw = (W - 4 * m) / 3;
  // the texts shrink until the longest fits its box, and the line under the boxes the width of the panel
  const cells = rows.flat(), f = fitFont(ctx, resized(font), sizeOf(font), cells.map(c => c[0]), bw - 12), fb = fitFont(ctx, resized(bold), sizeOf(bold), cells.map(([, v, u]) => `${num(v, 5)} ${u}`), bw - 12);
  // and smaller still where the rows are too low for a fraction above a value
  const shrink = Math.min(1, (rh - 6) / (1.85 * sizeOf(f) + 1.2 * sizeOf(fb))), fH = resized(f)(shrink * sizeOf(f)), fbH = resized(fb)(shrink * sizeOf(fb));
  const foot = `framed: what the evaluation of panel 2 returns, with ε_1_ on *${one}* and ε_2_ on *${two}*`, ff = fitFont(ctx, resized(font), sizeOf(font), [foot], W - 2 * m);
  rows.forEach((row, r) => {
    const x0 = (W - row.length * bw - (row.length - 1) * m) / 2, top = m + r * (rh + m);
    row.forEach(([what, v, u, k], i) => {
      const x = x0 + i * (bw + m), on = filled(k), col = on ? colour(k) : C['ink-300'];
      ctx.fillStyle = rgba(col, on ? 0.12 : 0.04); ctx.fillRect(x, top, bw, rh);
      ctx.strokeStyle = rgba(col, on ? 1 : 0.6); ctx.lineWidth = on ? 2 : 1; ctx.strokeRect(x + 0.5, top + 0.5, bw - 1, rh - 1);
      // the name (a fraction) and the value, with the room left over shared out above, between and below them
      const sf = sizeOf(fH), sb = sizeOf(fbH), gap = (rh - 1.85 * sf - 1.2 * sb) / 3, yName = top + gap + 1.1 * sf, yVal = yName + 0.75 * sf + gap + 0.95 * sb;
      ctx.fillStyle = on ? col : C['ink-500']; mathText(ctx, what, x + bw / 2, yName, fH, 'center');
      ctx.fillStyle = on ? C['ink-900'] : C['ink-500']; richText(ctx, `${num(v, 5)} ${u}`, x + bw / 2, yVal, fbH, 'center');
    });
  });
  ctx.fillStyle = C['ink-700']; richText(ctx, foot, W / 2, H - 9 * sc, ff, 'center');
}

function drawPanels() {
  const s = state.s, sc = SC(), def = PROPS[s.prop];
  P1 = drawIsotherm($('cIso'), sc);
  $('subIso').innerHTML = `The isotherm of ${SUBSTANCE.name} at ${num(s.T, 4)} K: every point one evaluation of the energy. The tangent has the slope from the part with ε<sub>1</sub>ε<sub>2</sub>. Drag the green ruler.`;
  drawOne($('cOne'), sc);
  $('subOne').innerHTML = 'The residual Helmholtz energy with a hyper-dual temperature and volume: its four parts, and the property each one is.';
  P3 = drawProperty($('cProp'), sc);
  $('subProp').innerHTML = `The ${def.name} along the isotherm, from the second derivatives of the energy. Left out where the state is not stable.`;
  drawTable4($('cAll'), sc);
  $('subAll').innerHTML = 'The residual energy, its two first and its three second derivatives: three evaluations fill the table.';
  setSeg($('seed'), s.seed); setSeg($('prop'), s.prop);
}

function drawTable() {
  const s = state.s, a = R.at, eq = t => eqNumber(EQUATIONS, t), FIRST = 'First Derivatives: Entropy and Pressure', SEED = 'Second Derivatives: Where the Units Sit', PROP = 'Properties from the Derivatives';
  const un = v => (a.stable ? v : `${v} <span class="unit">(not stable)</span>`);
  let r = head('state');
  r += tipRow('<i>T</i>', `${num(s.T, 4)} <span class="unit">K</span>`, 'Temperature.');
  r += tipRow('<i>v</i>', `${num(R.v * 1e6, 5)} <span class="unit">cm³ mol⁻¹</span>`, `Molar volume. The co-volume <i>b</i> of the equation is ${num(P.b * 1e6, 3)} cm³ mol⁻¹.`, 'The Residual Helmholtz Energy', eq);
  r = tableGroup(r);
  const vcol = unitColour(s.seed, 'v'), both = unitColour(s.seed, 'TV');
  let g = head('first derivative in <i>v</i>', vcol);
  g += tipRow('<i>p</i>', `${num(a.p / 1e5, 5)} <span class="unit">bar</span>`, 'Pressure: the ideal gas plus the part with one unit on the volume.', FIRST, eq);
  g += tipRow('<i>Z</i>', num(a.p * R.v / (8.314462618 * s.T), 4), 'Compressibility factor <i>p v</i>/(<i>R T</i>); 1 for an ideal gas.', FIRST, eq);
  r += tableGroup(g, vcol);
  g = head('second derivatives', both);
  g += tipRow('(∂<i>p</i>/∂<i>T</i>)<sub><i>v</i></sub>', `${num(a.pT / 100, 4)} <span class="unit">mbar K⁻¹</span>`, 'From the evaluation with one unit on <i>T</i> and one on <i>v</i>.', SEED, eq);
  g += tipRow('(∂<i>p</i>/∂<i>v</i>)<sub><i>T</i></sub>', `${num(a.pv * 1e-11, 4)} <span class="unit">bar mol cm⁻³</span>`, 'From the evaluation with both units on <i>v</i>. Positive: the state is not stable.', SEED, eq);
  g += tipRow('<i>c</i><sub><i>v</i></sub><sup>res</sup>', `${num(a.cvRes, 4)} <span class="unit">J mol⁻¹ K⁻¹</span>`, 'Residual heat capacity at constant volume, from the evaluation with both units on <i>T</i>.', SEED, eq);
  r += tableGroup(g, both);
  let q = head('properties');
  q += tipRow('<i>κ</i><sub><i>T</i></sub>', un(`${num(a.kappaT * 1e5, 3)} <span class="unit">bar⁻¹</span>`), `Isothermal compressibility. An ideal gas at this pressure: ${num(R.ideal.kappaT * 1e5, 3)} bar⁻¹.`, PROP, eq);
  q += tipRow('<i>α</i>', un(`${num(a.alpha, 3)} <span class="unit">K⁻¹</span>`), `Thermal expansion coefficient. An ideal gas: 1/<i>T</i> = ${num(1 / s.T, 3)} K⁻¹.`, PROP, eq);
  q += tipRow('<i>T α</i> − 1', un(num(a.jt, 3)), 'The sign of the Joule-Thomson coefficient: positive, the fluid cools when it expands through a valve.', PROP, eq);
  q += tipRow('(∂<i>H</i>/∂<i>p</i>)<sub><i>T</i></sub>', un(`${num(a.dHdp * 1e6, 4)} <span class="unit">cm³ mol⁻¹</span>`), 'How the enthalpy changes with pressure at constant temperature: <i>v</i> (1 − <i>T α</i>), the Joule-Thomson coefficient times −<i>c</i><sub><i>p</i></sub>.', PROP, eq);
  r += tableGroup(q);
  let c = head('check');
  c += tipRow('against closed forms', R.off === 0 ? '0' : num(R.off, 2), 'Largest relative distance between the derivatives from hyper-dual numbers and the same derivatives taken by hand: pressure, both its derivatives, residual entropy and heat capacity.');
  r += tableGroup(c);
  $('readout').innerHTML = r;
  $('sideNote').innerHTML = `Hover a row for what it is. ${SUBSTANCE.name}: <i>T</i><sub>c</sub> = ${SUBSTANCE.Tc} K, <i>p</i><sub>c</sub> = ${SUBSTANCE.pc / 1e5} bar, <i>ω</i> = ${SUBSTANCE.omega}.`;
}

function draw() { drawPanels(); drawTable(); sums(); controls.refresh(); }
function update() { compute(); draw(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const BIND = {
  T: { label: '<i>T</i>', unit: 'K', ...lin(...LIMITS.T, 1, 0), def: 300, info: `<div class="tip-title">Temperature</div><p>The first variable of the Helmholtz energy. The critical temperature of ${SUBSTANCE.name} is ${SUBSTANCE.Tc} K: below it the isotherm has a part that is not stable.</p>` },
  lv: { label: 'log<sub>10</sub> <i>v</i>', unit: '', ...lin(...LIMITS.lv, 0.01, 2), def: 3, info: '<div class="tip-title">Molar Volume, as a Power of Ten</div><p>The second variable of the Helmholtz energy, in cm³ mol⁻¹: 2 is 100, a liquid; 4.4 is about 25 000, a gas at 1 bar. The same value as the green ruler of panels 1 and 3.</p>' },
};
const controls = valueControls({
  bindOf: key => ({ ...BIND[key], get: () => state.s[key], set: v => { state.s[key] = clamp(v, ...LIMITS[key]); }, caseV: () => caseS()[key], redraw: 'update' }),
  update, draw,
});
const sums = foldingGroups(() => ({ state: `${num(state.s.T, 4)} K | ${num(R.v * 1e6, 3)} cm³ mol⁻¹ | ${num(R.at.p / 1e5, 3)} bar` }));
segClick('seed', v => { if (v in SEEDS) { state.s.seed = v; update(); } });
segClick('prop', v => { if (v in PROPS) { state.s.prop = v; draw(); } });
const ruler = (id, plotOf) => dragRuler($(id), { plotOf, rulerXs: () => (plotOf() ? [plotOf().X(state.s.lv)] : []), onDrag: px => { state.s.lv = clamp(+plotOf().xAt(px).toFixed(2), ...LIMITS.lv); update(); } });
ruler('cIso', () => P1); ruler('cProp', () => P3);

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
