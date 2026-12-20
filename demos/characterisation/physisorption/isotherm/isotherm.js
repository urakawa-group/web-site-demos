/**
 * N₂ Physisorption | From Pores to Isotherm: the page. State, controls and drawing; the solid and its isotherm
 * come from model.js. See the comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { eqNumber } from '../../../../assets/formulas.js';
import { legend } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, layout, casePage, segClick, SC, $, lin, clamp, dragRuler, tipRow as row, tableHead as head } from '../../../../assets/workbench.js';
import { STP_TO_LIQ, transition, fillPressure } from '../sorption.js';
import { modeName, carriedMaterial, carryLink } from '../material.js';
import { drawPsd, drawPores, drawIsotherm, COLOR, LIQUID, TOTAL, NOW } from '../draw.js';
import { materialControls } from '../controls.js';
import { SOURCES, EQ_CLASSES, EQ_FILM, EQ_SURFACE, EQ_KELVIN, EQ_SUM, EQ_LOOP, f } from '../equations.js';
import { onPanel } from '../../../../assets/formulas.js';
import { CASES, DISPLAY_ONLY, solve } from './model.js';

initShell({ page: 'demo' });
layout();

const EQUATIONS = [onPanel(EQ_CLASSES, 1), onPanel(EQ_FILM, 2), onPanel(EQ_SURFACE, 2), onPanel(EQ_KELVIN, [1, 2]), onPanel(EQ_LOOP, 3), onPanel(EQ_SUM, [3, 4])];
const GENERAL = `<h2>What This Page Shows</h2>
  <p>A solid whose pores are known, and the nitrogen isotherm it gives at 77 K. Panel 1 is the solid: its pore volume over the pore width, with the classes of the IUPAC [@iupac, Sect. 2, p. 1054]. Panel 2 shows the open surface and one pore of each population at the relative pressure of the green ruler. Panel 3 is the isotherm, panel 4 the parts it is the sum of.</p>
  <p>The model is the classical one: a film on every wall, and condensation in a cylinder where the Kelvin equation allows it. It is the picture the BJH analysis assumes, so the other page of this topic can be checked against the pores set here. It leaves out what goes beyond that picture: below about 10 nm real pores are 20 to 30 % wider than the Kelvin equation reads them [@iupac, p. 1067].</p>
  <p>The cases go through the eight isotherm types of the IUPAC, I(a), I(b), II, III, IV(a), IV(b), V and VI [@iupac, Sect. 4.2, pp. 1058–1059], and the hysteresis loops H1 to H5 [@iupac, Sect. 4.3, pp. 1060–1061], each built from a solid that gives it; then distributions with two and three kinds of pores.</p>
  <h2>Using the Plots</h2>
  <p>Drag the green ruler in panel 1, 3 or 4 to change the relative pressure, and switch the branch on the left. In panel 1 the ruler is the width of the open cylinder that fills (adsorption) or empties (desorption) at that pressure, and the pores that are full are painted blue. For open cylinders the blue ends at the ruler. Cylinders of 4 nm and narrower fill at the pressure at which they also empty, wider ones only behind a cylindrical meniscus, at a higher pressure: between the two the ruler waits at 4 nm. Pores closed at one end fill earlier than the ruler says, and pores behind a neck stay full after it has passed them. The pores of the solid are the cards on the left. A case only sets values; hover it for what it shows.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null, seed: 1 };
let D = null;
function compute() { D = solve(state.s, state.seed); }

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
let P1 = null, P3 = null, P4 = null;
const BRANCH = { ads: 'adsorption', des: 'desorption' };
function drawPanels() {
  const s = state.s, sc = SC(), S = D.S, br = s.branch, popItems = S.pops.map(q => [q.key, COLOR[q.key], '', modeName(q.mode)]);
  P1 = drawPsd($('cPsd'), { s, ruler: { x: s.x, n: br === 'ads' ? 1 : 2, film: S.film }, filled: { pops: S.pops, x: s.x, branch: br } }, sc);
  $('subPsd').innerHTML = `Pore volume per decade of width. Blue: the pores that are full at <i>x</i>. Green: the width of the open cylinder that fills or empties there.${P1.waitsUntil ? ` It waits at 4 nm until <i>x</i> = ${P1.waitsUntil.toFixed(2)}: no pore fills in between.` : ''}`;
  legend($('legPsd'), [...popItems, S.pops.length > 1 && ['sum', TOTAL, 'dashed'], s.vmic + s.vmic2 > 0 && ['micropores', COLOR.micro, 'bar'], S.pops.length > 0 && ['full at <i>x</i>', LIQUID, 'bar'], [br === 'ads' ? 'fills at <i>x</i>' : 'empties at <i>x</i>', NOW, 'dashed']]);

  drawPores($('cPores'), { s, S, x: s.x, branch: br }, sc);
  $('subPores').innerHTML = 'The open surface and the median pore of each population, cut across, to one scale. Blue: adsorbed nitrogen, as film or filling the pore; dashed where it meets the gas.';
  legend($('legPores'), [['adsorbed N₂', LIQUID, 'bar'], ['liquid meets gas', LIQUID, 'dashed'], ['open surface', C['ink-500'], 'bar'], ...popItems.map(([k, col, , tip]) => [`wall of ${k}`, col, 'bar', tip])]);

  P3 = drawIsotherm($('cIso'), { S, lines: [{ ys: S.des, color: C['ink-500'], w: CHART.lineThin, dash: CHART.dash }, { ys: S.ads, color: TOTAL }], rulers: [s.x], dot: [s.x, D.now[br]], logx: s.logx }, sc);
  $('subIso').innerHTML = 'Amount adsorbed, as gas at STP, over the relative pressure. Drag the green ruler.';
  legend($('legIso'), [['adsorption', TOTAL, ''], ['desorption', C['ink-500'], 'dashed'], [`<i>x</i>, ${BRANCH[br]}`, NOW, 'dashed']]);

  // the parts of the solid: each as its own line with the sum dashed, or stacked as filled areas whose top is the sum
  const own = [{ ys: S.parts.ext, color: COLOR.ext }, s.vmic + s.vmic2 > 0 && { ys: S.parts.micro, color: COLOR.micro }, ...S.pops.map(q => ({ ys: S.parts[q.key][br], color: COLOR[q.key] }))].filter(Boolean);
  const summed = s.view4 === 'summed', sum = { ys: S[br], color: TOTAL, w: CHART.lineThin, dash: summed ? [] : CHART.dash };
  P4 = drawIsotherm($('cParts'), { S, lines: summed ? [sum] : [sum, ...own], stack: summed ? own : null, rulers: [s.x], logx: s.logx }, sc);
  $('subParts').innerHTML = summed ? `The ${BRANCH[br]} branch as the sum of its parts, stacked: each band is what one part of the solid holds.` : `The ${BRANCH[br]} branch taken apart: what each part of the solid holds.`;
  const kind = summed ? 'bar' : '';
  legend($('legParts'), [['open surface', COLOR.ext, kind], s.vmic + s.vmic2 > 0 && ['micropores', COLOR.micro, kind], ...popItems.map(it => (it ? [it[0], it[1], kind, ...it.slice(3)] : it)), ['sum', TOTAL, summed ? '' : 'dashed']]);
  setSeg($('branch'), br); setSeg($('xview'), s.logx ? 'log' : 'lin'); setSeg($('view4'), s.view4);
}

const gas = v => v / STP_TO_LIQ;
function drawTable() {
  const s = state.s, T = D.S.truth, eq = t => eqNumber(EQUATIONS, t), n = D.now, held = n[s.branch] - n.ext;
  const E = { cls: 'Pore Classes by Width', film: 'Film on a Wall', kel: 'Kelvin Radius', sum: 'The Isotherm as a Sum', loop: 'Why the Branches Differ' };
  const tipRow = (label, value, what, title) => row(label, value, what, title, eq);
  let r = head('the solid');
  r += tipRow('<i>V</i><sub>p</sub> / cm³ g⁻¹', f(T.vPore, 3), 'Pore volume: micropores and all cylinders.', E.cls);
  r += tipRow('<i>V</i><sub>micro</sub> / cm³ g⁻¹', f(T.vMicro, 3), 'Volume of pores narrower than 2 nm: the micropores, and what the cylinders hold below 2 nm.', E.cls);
  r += tipRow('<i>V</i><sub>meso</sub> / cm³ g⁻¹', f(T.vMeso, 3), 'Volume of cylinders 2 to 50 nm wide.', E.cls);
  r += tipRow('<i>V</i><sub>macro</sub> / cm³ g⁻¹', f(T.vMacro, 3), 'Volume of cylinders wider than 50 nm.', E.cls);
  r += tipRow('<i>a</i><sub>walls</sub> / m² g⁻¹', f(T.aPore, 1), 'Wall area of the cylinders, 4<i>V</i>/<i>w</i> summed over every class.', E.sum);
  r += tipRow('<i>a</i><sub>ext</sub> / m² g⁻¹', f(T.aExt, 1), 'Open surface outside every pore.', E.sum);
  r += tipRow('<i>a</i>, outside micropores / m² g⁻¹', f(T.aOut, 1), 'Walls of the cylinders plus the open surface: the area a film can form on, and what a t-plot aims at. Micropores have a volume in this model and no area.', E.sum);
  r += head(`at <i>x</i> = ${f(s.x, 3)}`);
  r += tipRow('<i>t</i> / nm', f(D.t, 3), 'Thickness of the film on a flat surface of this solid.', E.film);
  r += tipRow('<i>r</i><sub>K</sub> / nm', f(D.rK, 3), 'Kelvin radius for a hemispherical meniscus, <i>n</i> = 2.', E.kel);
  r += tipRow('empties: <i>w</i> / nm', f(D.wEmpty, 2), 'Width of the cylinder that empties at <i>x</i>: 2(<i>r</i><sub>K</sub> + <i>t</i>) with <i>n</i> = 2.', E.kel);
  r += tipRow('fills: <i>w</i> / nm', f(D.wFill, 2), 'Width of the open cylinder that fills at <i>x</i>: 2(<i>r</i><sub>K</sub> + <i>t</i>) with <i>n</i> = 1 above 4 nm, with <i>n</i> = 2 below; 4 nm while the ruler waits between the two.', E.kel);
  r += tipRow('<i>n</i>, adsorption / cm³ g⁻¹', f(gas(n.ads), 1), 'Amount adsorbed on the adsorption branch, as gas at STP.', E.sum);
  r += tipRow('<i>n</i>, desorption / cm³ g⁻¹', f(gas(n.des), 1), 'Amount adsorbed on the desorption branch, as gas at STP.', E.sum);
  r += tipRow('in the pores / –', T.vPore > 0 ? f(held / T.vPore, 2) : '–', `Liquid in micropores and cylinders on the ${BRANCH[s.branch]} branch, as a fraction of the pore volume. The film on the open surface is left out.`, E.sum);
  for (const q of D.S.pops) {
    r += head(`${q.key}: the ${f(q.mode.w, 1)} nm pore`);
    r += tipRow('fills at <i>x</i>', f(q.fillsAt, 3), 'Relative pressure at which the median pore of this population fills.', E.loop);
    r += tipRow('empties at <i>x</i>', f(q.emptiesAt, 3), 'Relative pressure at which the median pore of this population empties; behind necks, the median pore behind the median neck.', E.loop);
  }
  $('readout').innerHTML = r;
  $('sideNote').innerHTML = 'Hover a row for what it is and the equation behind it. Volumes of gas are at STP.';
}

function draw() { drawPanels(); drawTable(); sums(); controls.refresh(); }
function update() { compute(); draw(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const solid = materialControls(state, caseS, update);
const X = { label: '<i>x</i> = <i>p</i>/<i>p</i>°', unit: '', ...lin(0.001, 0.995, 0.001, 3), def: 0.5 };
const controls = valueControls({
  bindOf: key => (key === 'x' ? { ...X, get: () => state.s.x, set: v => { state.s.x = clamp(v, X.min, X.max); }, caseV: () => caseS().x, redraw: 'update' } : solid.bind(key)),
  update, draw, after: () => solid.refresh(),
});
solid.attach(controls);
const sums = foldingGroups(() => ({ page: 'pores to isotherm', state: `<i>x</i> ${state.s.x.toFixed(3)}, ${BRANCH[state.s.branch]}`, ...solid.summaries() }));
segClick('branch', v => { state.s.branch = v; update(); });
segClick('xview', v => { state.s.logx = v === 'log'; draw(); });
segClick('view4', v => { if (v === 'each' || v === 'summed') { state.s.view4 = v; draw(); } });
setSeg($('techSeg'), 'isotherm');
segClick('techSeg', v => { if (v === 'analysis') location.href = carryLink('../analysis/index.html', state.s); });

// the ruler: in panel 1 it is a width, in panels 3 and 4 the relative pressure itself
const setX = x => { state.s.x = clamp(+x.toFixed(3), X.min, X.max); update(); };
dragRuler($('cPsd'), { plotOf: () => P1, rulerXs: () => (P1?.rulerAt != null ? [P1.rulerAt] : []), onDrag: px => { const w = P1.widthAt(px); setX(state.s.branch === 'ads' ? fillPressure(w, D.S.film) : transition(w / 2, 2, D.S.film)); } });
for (const [id, plotOf] of [['cIso', () => P3], ['cParts', () => P4]]) dragRuler($(id), { plotOf, rulerXs: () => (plotOf() ? [plotOf().X(plotOf().logx ? Math.log10(state.s.x) : state.s.x)] : []), onDrag: px => setX(plotOf().valueAt(px)) });

const page = casePage({
  state, cases: CASES, displayOnly: DISPLAY_ONLY, dropParams: ['data'],
  apply: () => { solid.render(); compute(); }, draw,
  renderRail: () => { $('rail').innerHTML = page?.panels.left || !state.s ? '' : solid.railHtml(page, CASES); }, onRail: solid.onRail,
  general: GENERAL, equations: EQUATIONS, sources: SOURCES,
});
controls.fill(document);
rowTips($('readout'));
page.start(carriedMaterial(location.search));
