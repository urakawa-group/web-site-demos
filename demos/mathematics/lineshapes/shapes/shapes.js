/**
 * Lineshapes | The Shapes: the page. State, controls, drawing and play; the numbers come from model.js. See the
 * comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { CHART } from '../../../../assets/tokens.js';
import { eqNumber, onPanel } from '../../../../assets/formulas.js';
import { plot, ticks, legend } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, layout, casePage, segClick, SC, $, lin, clamp, dragRuler, grip, rail, tipRow, tableHead as head, tableGroup } from '../../../../assets/workbench.js';
import { SHAPES, KINDS, paramOf, shortName } from '../lines.js';
import { SOURCES, EQ_OF, num } from '../equations.js';
import { LOOK, REF_NAMES, logTicks, lg, nameLines, sweeper, TEMPO } from '../draw.js';
import { CASES, DISPLAY_ONLY, LIMITS, solve } from './model.js';

initShell({ page: 'demo' });
layout();

const EQUATIONS = KINDS.map(k => onPanel(EQ_OF[k], [1, 2]));
const GENERAL = `<h2>What This Page Shows</h2>
  <p>One lineshape at a time, with its maximum at <i>u</i> = 0 and its full width at half maximum <i>w</i> = 1, so every shape is seen at the same position and width. The grey lines are the Gaussian (dashed) and the Lorentzian (dotted) at the same height or area. Panel 2 is the same on a log axis, where the tails show; panel 3 is the share of the area farther out than a distance <i>d</i>; panel 4 follows two numbers over the whole range of the swept parameter.</p>
  <p>Whether the lines have the same height or the same area matters: at the same height, a shape parameter moves only the tails; at the same area, area in the tails is taken from the top. Which one a page or a program means has to be read in its documentation.</p>
  <h2>Using the Plots</h2>
  <p>Pick the shape and set its parameters on the left; the parameters of other shapes stay where they are, greyed out. Play sweeps the chosen parameter back and forth over its range; the faint lines are the shape at nine values of it. Drag the green ruler in panel 4 to set the swept parameter by hand. A case only sets values; hover it for what it shows.</p>`;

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
let P4 = null;

/** Panel 1: the line, the nine of the sweep faint, the two references, and its width at half maximum. */
function drawLine(cv, sc) {
  const s = state.s, top = s.scale === 'height' ? 1.08 : 1.05;
  const p = plot(cv, { x: [-3, 3], y: [0, top], xlabel: '*u* = (*x* − *x*_0_)/*w* / –', ylabel: s.scale === 'height' ? 'height / –' : 'height at area 1 / –', xticks: ticks(-3, 3, 6, v => lab(v)), yticks: ticks(0, top, 5, v => lab(v, 2)), scale: sc });
  for (const f of R.family) p.line(R.us, f.near, LOOK.family, CHART.lineThin);
  p.line(R.us, R.refs.gaussian.near, LOOK.reference, CHART.lineThin, LOOK.gaussianDash);
  p.line(R.us, R.refs.lorentzian.near, LOOK.reference, CHART.lineThin, LOOK.lorentzianDash);
  p.line(R.us, R.near, LOOK.line, CHART.lineData * 1.4);
  // the width at half maximum, between the two crossings of the curve
  const half = Math.max(...R.near) / 2, cross = side => { let i = 300; while (i > 0 && i < 600 && R.near[i] > half) i += side; return R.us[i]; };
  const a = cross(-1), b = cross(1);
  p.line([a, b], [half, half], LOOK.sum, 1, [3, 3]);
  p.text('*w*', (a + b) / 2, half - 0.06 * top, LOOK.sum, 'center');
  if (R.centres && state.s.kind !== 'gaussian') {
    for (const [k, v] of Object.entries(R.centres)) if (v != null) { p.line([v, v], [0, 0.12 * top], LOOK.sum, 1); p.text(k, v, 0.16 * top, LOOK.sum, 'center'); }
  }
  nameLines(p, [{ xs: R.us, ys: R.refs.lorentzian.near, at: 2.2, text: 'Lorentzian', color: LOOK.reference }, { xs: R.us, ys: R.refs.gaussian.near, at: -1.05, text: 'Gaussian', color: LOOK.reference, align: 'right' }]);
  p.axes();
}

/** Panel 2: the same lines on a log axis over ±8 widths. */
function drawLog(cv, sc) {
  const s = state.s, floor = -6, top = s.scale === 'height' ? 0.15 : 0.1;
  const p = plot(cv, { x: [-8, 8], y: [floor, top], xlabel: '*u* / –', ylabel: s.scale === 'height' ? 'height / –' : 'height at area 1 / –', xticks: ticks(-8, 8, 8, v => lab(v)), yticks: logTicks(floor, 0, 2), scale: sc });
  const L = ys => Array.from(ys, v => lg(v, floor - 1));
  for (const f of R.family) p.line(R.wide, L(f.wide), LOOK.family, CHART.lineThin);
  p.line(R.wide, L(R.refs.gaussian.wide), LOOK.reference, CHART.lineThin, LOOK.gaussianDash);
  p.line(R.wide, L(R.refs.lorentzian.wide), LOOK.reference, CHART.lineThin, LOOK.lorentzianDash);
  p.line(R.wide, L(R.far), LOOK.line, CHART.lineData * 1.4);
  nameLines(p, [{ xs: R.wide, ys: L(R.refs.lorentzian.wide), at: 6, text: 'Lorentzian', color: LOOK.reference }, { xs: R.wide, ys: L(R.refs.gaussian.wide), at: -1.75, text: 'Gaussian', color: LOOK.reference, align: 'right' }]);
  p.axes();
}

/** Panel 3: share of the area beyond ±d, for the line and the two references. */
function drawTails(cv, sc) {
  const floor = -6, p = plot(cv, { x: [0, 6], y: [floor, 0.2], xlabel: 'distance from the maximum *d* / *w*', ylabel: 'area beyond ±*d* / –', xticks: ticks(0, 6, 6, v => lab(v)), yticks: logTicks(floor, 0, 2), scale: sc });
  const L = ys => ys.map(v => lg(v, floor - 1));
  p.line(R.ds, L(R.refs.gaussian.tails), LOOK.reference, CHART.lineThin, LOOK.gaussianDash);
  p.line(R.ds, L(R.refs.lorentzian.tails), LOOK.reference, CHART.lineThin, LOOK.lorentzianDash);
  p.line(R.ds, L(R.tails), LOOK.line, CHART.lineData * 1.4);
  for (const d of [1, 2, 3]) p.dot(d, lg(R.table[`tail${d}`], floor - 1), LOOK.line, 3.5);
  nameLines(p, [{ xs: R.ds, ys: L(R.refs.lorentzian.tails), at: 4.5, text: 'Lorentzian', color: LOOK.reference }, { xs: R.ds, ys: L(R.refs.gaussian.tails), at: 1.25, text: 'Gaussian', color: LOOK.reference, align: 'left' }]);
  p.axes();
}

/** Panel 4: over the swept parameter, the height at area 1 and the share of the area beyond ±2w; the ruler sets the value. */
function drawAcross(cv, sc) {
  const q = R.sweep;
  if (!q) {
    const p = plot(cv, { x: [0, 1], y: [0, 1], xlabel: 'no parameter to sweep', ylabel: 'value / –', xticks: [], yticks: ticks(0, 1, 5, v => lab(v)), scale: sc });
    p.text(`the ${name()} has no shape parameter`, 0.5, 0.5, LOOK.data, 'center'); p.axes(); P4 = null; return;
  }
  const xs = R.across.map(a => a.v), p = plot(cv, { x: [q.min, q.max], y: [0, 1], xlabel: `${q.sym} / –`, ylabel: 'value / –', xticks: ticks(q.min, q.max, 5, v => lab(v, q.max > 10 ? 0 : 2)), yticks: ticks(0, 1, 5, v => lab(v)), scale: sc });
  const H = R.across.map(a => a.height), T = R.across.map(a => a.tail), v = state.s[q.key];
  p.hline(0.9394, LOOK.reference, 1);
  p.line(xs, H, LOOK.sum, CHART.lineData);
  p.line(xs, T, LOOK.line, CHART.lineData, CHART.dash);
  p.line([v, v], [0, 1], LOOK.now, 1.2, [4, 3]);
  p.dot(v, R.line.height, LOOK.sum); p.dot(v, R.table.tail2, LOOK.line);
  nameLines(p, [{ xs, ys: H, at: q.min + 0.55 * (q.max - q.min), text: 'height at area 1', color: LOOK.sum, below: true }, { xs, ys: T, at: q.min + 0.75 * (q.max - q.min), text: 'area beyond ±2*w*', color: LOOK.line }]);
  p.text('Gaussian', q.min + 0.02 * (q.max - q.min), 0.9394 + 0.03, LOOK.reference, 'left');
  p.axes();
  grip(p, p.X(v), LOOK.now);
  P4 = p;
}

function drawPanels() {
  const sc = SC();
  drawLine($('cLine'), sc); drawLog($('cLog'), sc); drawTails($('cTails'), sc); drawAcross($('cAcross'), sc);
  $('subLine').innerHTML = `The ${name()} at maximum 0 and width 1, ${state.s.scale === 'height' ? 'height 1' : 'area 1'}; faint: the nine lines of the sweep.`;
  $('subLog').innerHTML = 'The same lines on a log axis, out to eight widths: where the shapes differ most.';
  $('subTails').innerHTML = 'Share of the area farther than <i>d</i> from the maximum, on both sides together. Dots at 1, 2 and 3 widths.';
  $('subAcross').innerHTML = R.sweep ? `Over the whole range of ${R.sweep.html}: the height a line of area 1 has, and its area beyond ±2<i>w</i>. Drag the green ruler.` : 'The Gaussian and the Lorentzian have no shape parameter: they are the two ends the others run between.';
  const L = [[name(), LOOK.line, ''], ['Gaussian', LOOK.reference, 'dashed'], ['Lorentzian', LOOK.reference, 'dotted'], R.family.length && ['sweep', LOOK.family, '']];
  legend($('legLine'), L); legend($('legLog'), L); legend($('legTails'), L.slice(0, 3));
  setSeg($('scale'), state.s.scale); setSeg($('tempoSeg'), state.s.tempo); $('kind').value = state.s.kind;
  $('sweep').innerHTML = SHAPES[state.s.kind].params.map(q => `<option value="${q.key}">${q.html.replace(/<[^>]+>/g, '')}</option>`).join('') || '<option value="">none</option>';
  $('sweep').value = state.s.sweep; $('sweep').disabled = !R.sweep;
  $('play').textContent = play.running() ? 'pause' : 'play'; $('play').disabled = !R.sweep;
}

function drawTable() {
  const T = R.table, eq = t => eqNumber(EQUATIONS, t), title = EQ_OF[state.s.kind].match(/<div class="eq-head">(.*?)<\/div>/)[1];
  let r = head(name(), LOOK.line);
  for (const q of SHAPES[state.s.kind].params) r += tipRow(q.html, state.s[q.key].toFixed(q.d), q.what, title, eq);
  r += tipRow('height at area 1', num(R.line.height, 4), 'The maximum of the line when its area is 1 and its width 1. The Gaussian has the highest, 0.9394; the Lorentzian 0.6366.', title, eq);
  r += tipRow('area at height 1', num(T.areaAtHeight, 4), 'The area of the line when its height is 1 and its width 1: 1.0645 for the Gaussian, 1.5708 for the Lorentzian.', title, eq);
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
const ownKeys = () => SHAPES[state.s.kind].params.map(q => q.key);
const controls = valueControls({
  bindOf: key => {
    const q = paramOf(key);
    return {
      label: q.html, unit: '', ...lin(...LIMITS[key], key === 'n' ? 1 : 0.01, q.d), def: q.def,
      info: `<div class="tip-title">${q.html}, ${SHAPES[KINDS.find(k => SHAPES[k].params.includes(q))].name}</div><p>${q.what}.</p>`,
      off: () => !ownKeys().includes(key),
      get: () => state.s[key], set: v => { state.s[key] = clamp(key === 'n' ? Math.round(v) : v, ...LIMITS[key]); }, caseV: () => caseS()[key], redraw: 'update',
    };
  },
  update, draw,
});
const sums = foldingGroups(() => ({
  shape: `${name()}${ownKeys().map(k => `, ${paramOf(k).html} ${state.s[k].toFixed(paramOf(k).d)}`).join('')}`,
  scale: state.s.scale === 'height' ? 'same height' : 'same area',
  sweep: R.sweep ? `${R.sweep.html}${play.running() ? ', playing' : ''}` : 'none',
}));
$('kind').innerHTML = KINDS.map(k => `<option value="${k}">${SHAPES[k].name}</option>`).join('');
$('kind').addEventListener('change', e => {
  if (!(e.target.value in SHAPES)) return;
  play.stop(); state.s.kind = e.target.value; state.s.sweep = SHAPES[state.s.kind].params[0]?.key ?? ''; update();
});
$('sweep').addEventListener('change', e => { if (ownKeys().includes(e.target.value)) { play.stop(); state.s.sweep = e.target.value; update(); } });
segClick('scale', v => { state.s.scale = v === 'area' ? 'area' : 'height'; update(); });
segClick('tempoSeg', v => { state.s.tempo = v in TEMPO ? v : 'slow'; draw(); });
const play = sweeper({
  range: () => (R.sweep ? [R.sweep.min, R.sweep.max] : [0, 1]), value: () => state.s[state.s.sweep] ?? 0, seconds: () => TEMPO[state.s.tempo],
  step: v => { state.s[state.s.sweep] = state.s.sweep === 'n' ? Math.round(v) : v; update(); }, onStop: () => draw(),
});
$('play').addEventListener('click', () => { play.toggle(); draw(); });
dragRuler($('cAcross'), { plotOf: () => P4, rulerXs: () => (P4 && R.sweep ? [P4.X(state.s[R.sweep.key])] : []), onDrag: px => { play.stop(); const q = R.sweep; state.s[q.key] = clamp(q.key === 'n' ? Math.round(P4.xAt(px)) : +P4.xAt(px).toFixed(3), q.min, q.max); update(); } });

function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const changed = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }), `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1}. ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changed ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changed }), rail.rule,
    rail.btn('play', play.running() ? '❚❚' : '►', play.running() ? 'Pause the sweep' : 'Play the sweep', { disabled: !R?.sweep }),
    rail.btn('scale', state.s.scale === 'height' ? 'h' : 'A', state.s.scale === 'height' ? 'Same height; click for same area' : 'Same area; click for same height', { text: true }),
  ].join('');
}
const page = casePage({
  state, cases: CASES, displayOnly: DISPLAY_ONLY, apply: () => { play.stop(); compute(); }, draw, renderRail, general: GENERAL, equations: EQUATIONS, sources: SOURCES,
  onRail: r => { if (r === 'play') { play.toggle(); draw(); } else if (r === 'scale') { state.s.scale = state.s.scale === 'height' ? 'area' : 'height'; update(); } },
});
controls.fill(document);
rowTips($('readout'));
page.start();
