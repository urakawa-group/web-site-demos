/**
 * Lineshapes | The Shapes: the page. State, controls, drawing and play; the numbers come from model.js. See the
 * comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { CHART } from '../../../../assets/tokens.js';
import { eqNumber, onPanel } from '../../../../assets/formulas.js';
import { plot, ticks } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, layout, casePage, segClick, SC, $, lin, clamp, dragRuler, grip, rail, tipRow, tableHead as head, tableGroup } from '../../../../assets/workbench.js';
import { SHAPES, KINDS, paramOf, shortName } from '../lines.js';
import { SOURCES, EQ_OF, num } from '../equations.js';
import { LOOK, logTicks, lg, nameLines, cornerNames, sweeper, playSwitch, TEMPO } from '../draw.js';
import { CASES, DISPLAY_ONLY, LIMITS, PLACE, sweepable, solve } from './model.js';

initShell({ page: 'demo' });
layout();

const EQUATIONS = KINDS.map(k => onPanel(EQ_OF[k], [1, 2]));
const GENERAL = `<h2>What This Page Shows</h2>
  <p>One lineshape at a time, against a Gaussian and a Lorentzian of the same position, width and height or area (grey). On the normalised axis every line has its maximum at <i>u</i> = 0 and its full width at half maximum <i>w</i> = 1, so only the shape is compared; on the absolute axis it sits at <i>x</i>₀ with width <i>w</i> and amount <i>a</i>, which every shape has, the Gaussian too. The switch on panel 1 puts its y axis on a log scale over a wider stretch, where the tails show; panel 2 is the first or second derivative of the line; panel 3 is the share of the area farther out than a distance <i>d</i>; panel 4 follows two numbers of the shape over the whole range of the swept parameter.</p>
  <p>Whether the lines have the same height or the same area matters: at the same height, a shape parameter moves only the tails; at the same area, area in the tails is taken from the top. Which one a program means has to be read in its documentation.</p>
  <h2>Using the Plots</h2>
  <p>Pick the shape and set its parameters on the left. Play sweeps the chosen parameter back and forth over its range, slowly or fast; drag the green ruler in panel 4 to set it by hand. A case only sets values; hover it for what it shows.</p>`;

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
const name = () => shortName(state.s.kind), lab = (v, d = 1) => String(+v.toFixed(d));
const abs = () => state.s.axis === 'absolute';
/** The shape and its parameters, as the name in the corner of every panel. */
const title = () => [name(), ...SHAPES[state.s.kind].params.map(q => `${q.sym} = ${state.s[q.key].toFixed(q.d)}`)].join(', ');
const ylabel = () => (!abs() && state.s.scale === 'area' ? 'height at area 1 / –' : 'height / –');
let P4 = null;
/** The reference shapes other than the one shown: a Gaussian is not drawn twice. */
const refKinds = () => ['gaussian', 'lorentzian'].filter(k => k !== state.s.kind);
const DASH = { gaussian: LOOK.gaussianDash, lorentzian: LOOK.lorentzianDash };
const refLines = (p, xs, ysOf) => { for (const k of refKinds()) p.line(xs, ysOf(k), LOOK.reference, CHART.lineThin, DASH[k]); };
const refNames = items => items.filter(it => refKinds().includes(it.text.toLowerCase()));

/** Panel 1: the line on a linear y axis, or on a log one over a wider stretch. */
const drawPanel1 = (cv, sc) => (state.s.yscale === 'log' ? drawLog(cv, sc) : drawLine(cv, sc));

/** Panel 1, linear: the line, the two references, and its width at half maximum. */
function drawLine(cv, sc) {
  const top = 1.25 * R.top, x0 = R.us[0], x1 = R.us.at(-1);   // room above the line for the name in the corner
  const p = plot(cv, { x: [x0, x1], y: [0, top], xlabel: abs() ? '*x* / –' : '*u* = (*x* − *x*_0_)/*w* / –', ylabel: ylabel(), xticks: ticks(x0, x1, 6, v => lab(v)), yticks: ticks(0, R.top, 4, v => lab(v, 2)), scale: sc });
  refLines(p, R.us, k => R.refs[k].near);
  p.line(R.us, R.near, LOOK.line, CHART.lineData * 1.4);
  // the width at half maximum, between the two crossings of the curve
  const peak = R.near.indexOf(Math.max(...R.near)), half = R.near[peak] / 2;
  const cross = side => { let i = peak; while (i > 0 && i < R.near.length - 1 && R.near[i] > half) i += side; return R.us[i]; };
  const a = cross(-1), b = cross(1);
  p.line([a, b], [half, half], LOOK.sum, 1, [3, 3]);
  p.text('*w*', (a + b) / 2, half - 0.06 * top, LOOK.sum, 'center', undefined, false);
  const mid = abs() ? state.s.position : 0, w = abs() ? state.s.width : 1, span = x1 - x0;
  if (R.centres && state.s.kind !== 'gaussian') {
    for (const [k, v] of Object.entries(R.centres)) if (v != null) { const at = mid + v * w; p.line([at, at], [0, 0.12 * top], LOOK.sum, 1); p.text(k, at, 0.16 * top, LOOK.sum, 'center', undefined, false); }
  }
  nameLines(p, refNames([{ xs: R.us, ys: R.refs.lorentzian.near, at: clamp(mid + 2 * w, x0 + 0.1 * span, x1 - 0.2 * span), text: 'Lorentzian', color: LOOK.reference, align: 'left' }, { xs: R.us, ys: R.refs.gaussian.near, at: clamp(mid - 0.55 * w, x0 + 0.2 * span, x1), text: 'Gaussian', color: LOOK.reference, align: 'right' }]));
  cornerNames(p, [[title(), LOOK.line]]);
  p.axes();
}

/** Panel 1, log: the same lines on a log axis, over a wider stretch, where the tails show. */
function drawLog(cv, sc) {
  const top = Math.log10(8 * R.top), floor = Math.ceil(top) - 7, x0 = R.wide[0], x1 = R.wide.at(-1), span = x1 - x0;
  const p = plot(cv, { x: [x0, x1], y: [floor, top], xlabel: abs() ? '*x* / –' : '*u* / –', ylabel: ylabel(), xticks: ticks(x0, x1, 8, v => lab(v)), yticks: logTicks(floor, Math.log10(R.top), 2), scale: sc });
  const L = ys => Array.from(ys, v => lg(v, floor - 1));
  refLines(p, R.wide, k => L(R.refs[k].wide));
  p.line(R.wide, L(R.far), LOOK.line, CHART.lineData * 1.4);
  const mid = abs() ? state.s.position : 0, w = abs() ? state.s.width : 1;
  nameLines(p, refNames([{ xs: R.wide, ys: L(R.refs.lorentzian.wide), at: clamp(mid + 5 * w, x0, x1 - 0.2 * span), text: 'Lorentzian', color: LOOK.reference, align: 'left' }, { xs: R.wide, ys: L(R.refs.gaussian.wide), at: clamp(mid - 1.6 * w, x0 + 0.15 * span, x1), text: 'Gaussian', color: LOOK.reference, align: 'right' }]));
  cornerNames(p, [[title(), LOOK.line]]);
  p.axes();
}

/** Panel 2: the first or second derivative of the line and of the two references. */
function drawSlope(cv, sc) {
  const k = state.s.order === 1 ? 1 : 2, lim = 1.1 * R.steepest[k], x0 = R.us[0], x1 = R.us.at(-1), span = x1 - x0, key = `d${k}`;
  const p = plot(cv, { x: [x0, x1], y: [-lim, lim], xlabel: abs() ? '*x* / –' : '*u* / –', ylabel: k === 1 ? 'd*y*/d*x* / –' : 'd^2^*y*/d*x*^2^ / –', xticks: ticks(x0, x1, 6, v => lab(v)), yticks: ticks(-lim, lim, 4, v => String(+v.toPrecision(2))), scale: sc });
  p.hline(0, LOOK.reference, 1);
  refLines(p, R.us, kind => R.refs[kind][key]);
  p.line(R.us, R[key], LOOK.line, CHART.lineData * 1.4);
  const mid = abs() ? state.s.position : 0, w = abs() ? state.s.width : 1;
  nameLines(p, refNames([{ xs: R.us, ys: R.refs.lorentzian[key], at: clamp(mid + 1.4 * w, x0, x1 - 0.2 * span), text: 'Lorentzian', color: LOOK.reference, align: 'left' }, { xs: R.us, ys: R.refs.gaussian[key], at: clamp(mid - 1.2 * w, x0 + 0.15 * span, x1), text: 'Gaussian', color: LOOK.reference, align: 'right', below: k === 2 }]));
  cornerNames(p, [[title(), LOOK.line]]);
  p.axes();
}

/** Panel 3: share of the area beyond ±d, for the line and the two references. */
function drawTails(cv, sc) {
  const floor = -6, p = plot(cv, { x: [0, 6], y: [floor, 0.2], xlabel: 'distance from the maximum *d* / *w*', ylabel: 'area beyond ±*d* / –', xticks: ticks(0, 6, 6, v => lab(v)), yticks: logTicks(floor, 0, 2), scale: sc });
  const L = ys => ys.map(v => lg(v, floor - 1));
  refLines(p, R.ds, k => L(R.refs[k].tails));
  p.line(R.ds, L(R.tails), LOOK.line, CHART.lineData * 1.4);
  for (const d of [1, 2, 3]) if (R.table[`tail${d}`] >= 10 ** floor) p.dot(d, lg(R.table[`tail${d}`], floor - 1), LOOK.line, 3.5);
  nameLines(p, refNames([{ xs: R.ds, ys: L(R.refs.lorentzian.tails), at: 4.5, text: 'Lorentzian', color: LOOK.reference, below: true }, { xs: R.ds, ys: L(R.refs.gaussian.tails), at: 1.25, text: 'Gaussian', color: LOOK.reference, align: 'left' }]));
  cornerNames(p, [[title(), LOOK.line]], 'right');
  p.axes();
}

/** Panel 4: over the swept parameter, the height at area 1 and the share of the area beyond ±2w; the ruler sets the value. */
function drawAcross(cv, sc) {
  const q = R.sweep;
  if (!q) {
    const p = plot(cv, { x: [0, 1], y: [0, 1], xlabel: 'no parameter to sweep', ylabel: 'value / –', xticks: [], yticks: ticks(0, 1, 5, v => lab(v)), scale: sc });
    p.text(`the ${name()} has no parameter of its own: switch to the absolute axis`, 0.5, 0.5, LOOK.data, 'center', undefined, false); p.axes(); P4 = null; return;
  }
  const xs = R.across.map(a => a.v), p = plot(cv, { x: [q.min, q.max], y: [0, 1.2], xlabel: `${q.sym} / –`, ylabel: 'value / –', xticks: ticks(q.min, q.max, 5, v => lab(v, q.max > 10 ? 0 : 2)), yticks: ticks(0, 1, 5, v => lab(v)), scale: sc });
  const H = R.across.map(a => a.height), T = R.across.map(a => a.tail), v = state.s[q.key];
  if (state.s.kind !== 'gaussian') p.hline(0.9394, LOOK.reference, 1);
  p.line(xs, H, LOOK.sum, CHART.lineData);
  p.line(xs, T, LOOK.line, CHART.lineData, CHART.dash);
  p.line([v, v], [0, 1.2], LOOK.now, 1.2, [4, 3]);
  p.dot(v, R.line.height, LOOK.sum); p.dot(v, R.table.tail2, LOOK.line);
  nameLines(p, [{ xs, ys: H, at: q.min + 0.55 * (q.max - q.min), text: 'height at area 1, width 1', color: LOOK.sum, below: true }, { xs, ys: T, at: q.min + 0.75 * (q.max - q.min), text: 'area beyond ±2*w*', color: LOOK.line }]);
  if (state.s.kind !== 'gaussian') p.text('Gaussian', q.max - 0.02 * (q.max - q.min), 0.9394 + 0.03, LOOK.reference, 'right', undefined, false);
  cornerNames(p, [[title(), LOOK.line]]);
  p.axes();
  grip(p, p.X(v), LOOK.now);
  P4 = p;
}

function drawPanels() {
  const sc = SC(), s = state.s;
  drawPanel1($('cLine'), sc); drawSlope($('cSlope'), sc); drawTails($('cTails'), sc); drawAcross($('cAcross'), sc);
  $('subLine').innerHTML = abs() ? `The ${name()} at <i>x</i>₀ = ${s.position.toFixed(2)}, <i>w</i> = ${s.width.toFixed(2)}, ${s.scale} ${s.amount.toFixed(2)}; grey: the Gaussian (dashed) and the Lorentzian (dotted) alike.` : `The ${name()} at maximum 0 and width 1, ${s.scale} 1; grey: the Gaussian (dashed) and the Lorentzian (dotted) alike.`;
  $('subSlope').innerHTML = `The ${state.s.order === 1 ? 'first' : 'second'} derivative of the lines over <i>x</i>. The second sharpens a line and is the usual way to find lines hidden under others; its central dip is deepest for the narrowest top.`;
  setSeg($('yscale'), state.s.yscale); setSeg($('order'), String(state.s.order));
  $('subTails').innerHTML = 'Share of the area farther than <i>d</i> from the maximum, both sides together. Dots at 1, 2 and 3 widths.';
  $('subAcross').innerHTML = R.sweep ? `Over the whole range of ${R.sweep.html}: the height of the shape at area 1 and width 1, and its area beyond ±2<i>w</i>. Drag the green ruler.` : 'The Gaussian and the Lorentzian have no parameter of their own; on the absolute axis their position, width and amount can be swept.';
  setSeg($('scale'), s.scale); setSeg($('axis'), s.axis); $('kind').value = s.kind;
  const options = sweepable(s);
  $('sweep').innerHTML = options.map(q => `<option value="${q.key}">${q.html.replace(/<[^>]+>/g, '')}</option>`).join('') || '<option value="">none</option>';
  $('sweep').value = s.sweep; $('sweep').disabled = !options.length;
  playState();
}

function drawTable() {
  const T = R.table, eq = t => eqNumber(EQUATIONS, t), box = EQ_OF[state.s.kind].match(/<div class="eq-head">(.*?)<\/div>/)[1];
  let r = head(name(), LOOK.line);
  for (const q of SHAPES[state.s.kind].params) r += tipRow(q.html, state.s[q.key].toFixed(q.d), q.what, box, eq);
  r += tipRow('height at area 1', num(R.line.height, 4), 'The maximum of the line when its area is 1 and its width 1. The Gaussian has the highest, 0.9394; the Lorentzian 0.6366.', box, eq);
  r += tipRow('area at height 1', num(T.areaAtHeight, 4), 'The area of the line when its height is 1 and its width 1: 1.0645 for the Gaussian, 1.5708 for the Lorentzian.', box, eq);
  r = tableGroup(r, LOOK.line);
  let g = head('tails');
  g += tipRow('at −2<i>w</i>', T.below < 1e-4 ? T.below.toExponential(1) : num(T.below, 4), 'Height two widths below the maximum, relative to the maximum.');
  g += tipRow('at +2<i>w</i>', T.above < 1e-4 ? T.above.toExponential(1) : num(T.above, 4), 'Height two widths above the maximum, relative to the maximum.');
  for (const d of [1, 2, 3]) g += tipRow(`area beyond ±${d}<i>w</i>`, `${num(100 * T[`tail${d}`], 3)} %`, `Share of the area farther than ${d} widths from the maximum, on both sides.`);
  r += tableGroup(g);
  if (R.centres && state.s.kind !== 'gaussian') {
    let c = head('centres, from the maximum');
    if (R.centres.median != null) c += tipRow('median', `${num(R.centres.median, 3)} <i>w</i>`, 'Half of the area lies on each side of it.');
    c += tipRow('mean', `${num(R.centres.mean, 3)} <i>w</i>`, 'The centre of mass of the line: on the side of the tail.');
    r += tableGroup(c);
  }
  $('readout').innerHTML = r;
  $('sideNote').innerHTML = 'Hover a row for what it is. Lengths in widths <i>w</i>.';
}

function draw() { if (!R) return; drawPanels(); drawTable(); sums(); controls.refresh(); }
function update() { compute(); draw(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const placeOf = key => PLACE.find(q => q.key === key);
const controls = valueControls({
  bindOf: key => {
    const q = placeOf(key) ?? paramOf(key);
    return {
      label: q.html, unit: '', ...lin(...LIMITS[key], key === 'n' ? 1 : 0.01, q.d), def: q.def,
      info: `<div class="tip-title">${q.html}</div><p>${q.what[0].toUpperCase()}${q.what.slice(1)}.</p>`,
      get: () => state.s[key], set: v => { state.s[key] = clamp(key === 'n' ? Math.round(v) : v, ...LIMITS[key]); }, caseV: () => caseS()[key], redraw: 'update',
    };
  },
  update, draw,
});
/** Only the controls the settings use: the parameters of the shape, and position, width and amount on the absolute axis. */
let shown = '';
function placeControls() {
  const keys = [state.s.kind, state.s.axis].join(',');
  if (keys === shown) return;
  shown = keys;
  $('params').innerHTML = SHAPES[state.s.kind].params.map(q => `<div class="ctl vctl" data-k="${q.key}"></div>`).join('') || '<p class="side-note">No parameter of its own: its shape is fixed. Switch to the absolute axis to move and widen it.</p>';
  $('place').innerHTML = abs() ? PLACE.map(q => `<div class="ctl vctl" data-k="${q.key}"></div>`).join('') : '';
  controls.fill(document);
}
const sums = foldingGroups(() => ({
  shape: title().replace(/[*_]/g, ''),
  axis: `${abs() ? 'absolute' : 'normalised'}, same ${state.s.scale}`,
  play: R.sweep ? `${R.sweep.html}, ${play.running() ? state.s.tempo : 'off'}` : 'nothing to sweep',
}));
/** The swept parameter: kept if the settings still have it, else the first they have. */
const keepSweep = () => { const options = sweepable(state.s); if (!options.some(q => q.key === state.s.sweep)) state.s.sweep = options[0]?.key ?? ''; };
$('kind').innerHTML = KINDS.map(k => `<option value="${k}">${SHAPES[k].name}</option>`).join('');
$('kind').addEventListener('change', e => {
  const kind = e.target.value;   // read first: stopping play redraws and would set the selector back
  if (!(kind in SHAPES)) return;
  play.stop(); state.s.kind = kind; keepSweep(); placeControls(); update();
});
$('sweep').addEventListener('change', e => {
  const key = e.target.value;
  if (!sweepable(state.s).some(q => q.key === key)) return;
  play.stop(); state.s.sweep = key; update();
});
segClick('yscale', v => { state.s.yscale = v === 'log' ? 'log' : 'linear'; draw(); });
segClick('order', v => { state.s.order = v === '1' ? 1 : 2; draw(); });
segClick('scale', v => { state.s.scale = v === 'area' ? 'area' : 'height'; update(); });
segClick('axis', v => { play.stop(); state.s.axis = v === 'absolute' ? 'absolute' : 'normalised'; keepSweep(); placeControls(); update(); });
const play = sweeper({
  range: () => (R.sweep ? [R.sweep.min, R.sweep.max] : [0, 1]), value: () => state.s[state.s.sweep] ?? 0, seconds: () => TEMPO[state.s.tempo] ?? TEMPO.slow,
  step: v => { state.s[state.s.sweep] = state.s.sweep === 'n' ? Math.round(v) : v; update(); }, onStop: () => draw(),
});
const playState = playSwitch($('playSeg'), { sweep: play, tempo: () => state.s.tempo, setTempo: v => { state.s.tempo = v; }, enabled: () => !!R?.sweep, after: draw });
dragRuler($('cAcross'), { plotOf: () => P4, rulerXs: () => (P4 && R.sweep ? [P4.X(state.s[R.sweep.key])] : []), onDrag: px => { play.stop(); const q = R.sweep; state.s[q.key] = clamp(q.key === 'n' ? Math.round(P4.xAt(px)) : +P4.xAt(px).toFixed(3), q.min, q.max); update(); } });

function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const changed = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }), `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1}. ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changed ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changed }), rail.rule,
    rail.btn('play', play.running() ? '❚❚' : '►', play.running() ? 'Stop the sweep' : 'Play the sweep', { disabled: !R?.sweep }),
    rail.btn('axis', abs() ? 'x' : 'u', abs() ? 'Absolute axis; click for the normalised one' : 'Normalised axis; click for the absolute one', { text: true }),
    rail.btn('scale', state.s.scale === 'height' ? 'h' : 'A', state.s.scale === 'height' ? 'Same height; click for same area' : 'Same area; click for same height', { text: true }),
  ].join('');
}
const page = casePage({
  state, cases: CASES, displayOnly: DISPLAY_ONLY,
  apply: () => { play.stop(); compute(); placeControls(); }, draw, renderRail, general: GENERAL, equations: EQUATIONS, sources: SOURCES,
  onRail: r => {
    if (r === 'play') { play.toggle(); draw(); }
    else if (r === 'scale') { state.s.scale = state.s.scale === 'height' ? 'area' : 'height'; update(); }
    else if (r === 'axis') { play.stop(); state.s.axis = abs() ? 'normalised' : 'absolute'; keepSweep(); placeControls(); update(); }
  },
});
rowTips($('readout'));
page.start();
