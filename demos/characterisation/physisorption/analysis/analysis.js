/**
 * N₂ Physisorption · From Isotherm to Pores: the page. State, controls and drawing; the measurement and what a
 * report computes from it come from model.js. See the comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { eqNumber, onPanel } from '../../../../assets/formulas.js';
import { legend } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, layout, casePage, segClick, SC, $, lin, log, clamp, dragRuler } from '../../../../assets/workbench.js';
import { FILM_NAME } from '../sorption.js';
import { modeName, carriedMaterial, carryLink } from '../material.js';
import { drawPsd, drawIsotherm, drawBet, drawTPlot, COLOR, TOTAL, NOW } from '../draw.js';
import { materialControls } from '../controls.js';
import { SOURCES, EQ_BET, EQ_ROUQUEROL, EQ_TPLOT, EQ_TOTAL, EQ_BJH, EQ_FILM, EQ_KELVIN, tipRow, head, f } from '../equations.js';
import { CASES, DISPLAY_ONLY, solve } from './model.js';

initShell({ page: 'demo', views: true });
layout();

const EQUATIONS = [onPanel(EQ_BET, 2), onPanel(EQ_ROUQUEROL, 2), onPanel(EQ_TPLOT, 3), EQ_TOTAL, onPanel(EQ_BJH, 4), onPanel(EQ_FILM, 3), onPanel(EQ_KELVIN, 4)];
const GENERAL = `<h2>What This Page Shows</h2>
  <p>The points of a measured isotherm and the numbers an instrument report prints from them. Panel 2 is the BET fit for the surface area, panel 3 the t-plot for the micropore volume and the area outside the micropores, panel 4 the pore size distribution by BJH. The solid is the one of the other page of this topic, so each result stands beside what the solid really holds: its pores are the coloured lines of panel 4 and the last rows of the table.</p>
  <p>The methods use the constants of a Micromeritics TriStar report, and the table names the field of <code>lab-data-parser</code> that holds each number of such a report.</p>
  <h2>Using the Plots</h2>
  <p>Drag the green rulers in panel 2 to set the range of the BET fit and in panel 3 that of the t-plot; the filled points are the fitted ones. The thickness curve and the branch and meniscus of BJH are on the left, the solid below them. A case only sets values; hover it for what it shows.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null, seed: 1 };
let D = null;
function compute() { D = solve(state.s, state.seed); }

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
let P2 = null, P3 = null;
const BRANCH = { ads: 'adsorption', des: 'desorption' };
function drawPanels() {
  const s = state.s, sc = SC(), { S, P, B, T, J } = D;
  drawIsotherm($('cIso'), { S, lines: [{ ys: S.des, color: C['ink-300'], w: 1 }, { ys: S.ads, color: C['ink-300'], w: 1 }], points: [{ ...P.des, color: C['ink-500'] }, { ...P.ads, color: TOTAL }], bands: [[s.lo, s.hi]], logx: s.logx }, sc);
  $('subIso').innerHTML = 'The measured points of both branches, as gas at STP. Shaded: the range of the BET fit.';
  legend($('legIso'), [['adsorption', TOTAL, 'dot'], ['desorption', C['ink-500'], 'dot'], ['BET range', NOW, 'bar']]);

  P2 = drawBet($('cBet'), { B, x: P.ads.x, lo: s.lo, hi: s.hi, view: s.view2, logx: s.logx }, sc);
  $('subBet').innerHTML = s.view2 === 'bet' ? 'The adsorption points in the BET form: a line where the BET equation holds. Drag the rulers to set the range.' : 'Criterion 2: the range of the fit must end before the maximum of <i>n</i>(1 − <i>x</i>).';
  legend($('legBet'), [['fitted', COLOR.A, 'dot'], ['not fitted', C['ink-300'], 'dot'], s.view2 === 'bet' && ['BET line', TOTAL, ''], ['range', NOW, 'dashed']]);

  P3 = drawTPlot($('cT'), { T, n: P.ads.n, tLo: s.tLo, tHi: s.tHi }, sc);
  $('subT').innerHTML = `The adsorption points over the film thickness of a flat surface (${FILM_NAME[s.film]}). The intercept of the line is the micropore volume, its slope the area outside the micropores.`;
  legend($('legT'), [['fitted', COLOR.A, 'dot'], ['not fitted', C['ink-300'], 'dot'], ['line, with its intercept', TOTAL, ''], ['range', NOW, 'dashed']]);

  drawPsd($('cPsd'), { s, found: J.classes }, sc);
  $('subPsd').innerHTML = `BJH on the ${BRANCH[s.bjhBranch]} branch over the pores the solid has.`;
  legend($('legPsd'), [['BJH', TOTAL, ''], ...S.pops.map(q => [`${q.key}, as built`, COLOR[q.key], '', modeName(q.mode)]), s.vmic > 0 && ['micropores, as built', COLOR.micro, 'bar']]);
  setSeg($('xview'), s.logx ? 'log' : 'lin'); setSeg($('view2'), s.view2); setSeg($('film'), s.film); setSeg($('bjhBranch'), s.bjhBranch); setSeg($('meniscus'), s.meniscus);
  $('meniscus').querySelectorAll('button').forEach(b => { b.disabled = s.bjhBranch !== 'ads'; });
}

const yes = on => (on ? 'yes' : '<b>no</b>');
function drawTable() {
  const s = state.s, { B, T, J, truth: t } = D, eq = title => eqNumber(EQUATIONS, title);
  const bet = (parser = null) => ({ title: 'BET Equation', eq, parser }), rq = { title: 'Rouquerol Criteria', eq }, tp = { title: 't-Plot', eq, parser: 'report["analyses"]["t_plot"]' };
  const tot = { title: 'Total Pore Volume and Mean Width', eq }, bj = { title: 'BJH, Step by Step', eq, parser: `report["analyses"]["bjh_${s.bjhBranch === 'ads' ? 'adsorption' : 'desorption'}"]` };
  const k = B.criteria ?? {};
  let r = head(`BET, <i>x</i> = ${f(s.lo, 3)} to ${f(s.hi, 3)}`);
  r += tipRow('<i>a</i><sub>BET</sub> / m² g⁻¹', f(B.area, 1), 'BET surface area: the monolayer capacity times the area of one N₂, 0.162 nm².', bet('bet["surface_area"]'));
  r += tipRow('<i>C</i> / –', f(B.C, 1), 'BET constant. Negative: the range lies beyond where the BET equation holds.', bet('bet["c_constant"]'));
  r += tipRow('<i>n</i><sub>m</sub> / cm³ g⁻¹', f(B.nm, 2), 'Monolayer capacity, as gas at STP.', bet('bet["monolayer_capacity"]'));
  r += tipRow('slope / g cm⁻³', f(B.s, 5), 'Slope of the BET line.', bet('bet["slope"]'));
  r += tipRow('intercept / g cm⁻³', f(B.i, 6), 'Intercept of the BET line.', bet('bet["y_intercept"]'));
  r += tipRow('correlation / –', f(B.r, 5), 'Correlation coefficient of the BET line. Close to 1 in every range that looks linear: it does not pick the range.', bet('bet["correlation_coefficient"]'));
  r += tipRow('points', B.idx.length, 'Points of the adsorption branch inside the range.', bet());
  r += tipRow('1 · <i>C</i> &gt; 0', yes(k.positive), 'First criterion: a positive intercept.', rq);
  r += tipRow('2 · <i>n</i>(1 − <i>x</i>) rises', yes(k.rising), `Second criterion: <i>n</i>(1 − <i>x</i>) rises from point to point over the whole range. Its maximum is at <i>x</i> = ${f(B.xPeak, 3)}.`, rq);
  r += tipRow('a · <i>n</i><sub>m</sub> in the range', yes(k.inside), `First check: the isotherm reaches <i>n</i><sub>m</sub> at <i>x</i> = ${f(B.xnm, 3)}, which has to lie inside the range.`, rq);
  r += tipRow('b · <i>x</i><sub>m</sub> agrees', yes(k.agrees), `Second check: <i>x</i><sub>m</sub> from <i>C</i> is ${f(B.xm, 3)}, to be within 10 % of ${f(B.xnm, 3)}.`, rq);
  r += head(`t-plot, ${FILM_NAME[s.film]}, <i>t</i> = ${f(s.tLo, 2)} to ${f(s.tHi, 2)} nm`);
  r += tipRow('<i>a</i><sub>ext</sub> / m² g⁻¹', f(T.aExt, 1), 'Area outside the micropores, from the slope of the line.', tp);
  r += tipRow('<i>V</i><sub>micro</sub> / cm³ g⁻¹', f(T.vMicro, 4), 'Micropore volume, from the intercept of the line.', tp);
  r += tipRow('correlation / –', f(T.r, 5), 'Correlation coefficient of the t-plot line.', tp);
  r += tipRow('points', T.idx.length, 'Points of the adsorption branch inside the range of thickness.', tp);
  r += head('from the highest point');
  r += tipRow('<i>V</i><sub>p</sub> / cm³ g⁻¹', f(D.vTotal, 3), 'Total pore volume: the amount adsorbed at <i>x</i> = 0.995, as liquid.', tot);
  r += tipRow('4<i>V</i><sub>p</sub>/<i>a</i><sub>BET</sub> / nm', f(D.wMean, 2), 'Mean pore width of cylinders with the total pore volume and the BET area.', tot);
  r += head(`BJH, ${BRANCH[s.bjhBranch]}, 1.7 to 300 nm`);
  r += tipRow('<i>V</i> / cm³ g⁻¹', f(J.volume, 3), 'Cumulative pore volume of the BJH classes between 1.7 and 300 nm.', bj);
  r += tipRow('<i>a</i> / m² g⁻¹', f(J.area, 1), 'Cumulative wall area of the BJH classes, 2<i>V</i>/<i>r</i> per class. Barrett, Joyner and Halenda compare it with the BET area as a check.', bj);
  r += tipRow('mode / nm', f(J.mode, 2), 'Width of the class with the highest d<i>V</i>/dlog <i>w</i>.', bj);
  r += tipRow('4<i>V</i>/<i>a</i> / nm', f(J.mean, 2), 'Mean width from the cumulative volume and area of BJH.', bj);
  r += head('the solid, as built');
  r += tipRow('<i>a</i> outside micropores / m² g⁻¹', f(t.aOut, 1), 'Open surface plus the walls of all cylinders: what BET without micropores and the t-plot should return.');
  r += tipRow('<i>V</i><sub>micro</sub> / cm³ g⁻¹', f(t.vMicro, 3), 'Volume of pores narrower than 2 nm.');
  r += tipRow('<i>V</i><sub>p</sub> / cm³ g⁻¹', f(t.vPore, 3), 'Pore volume: micropores and all cylinders.');
  for (const q of D.S.pops) r += tipRow(`${q.key}: median <i>w</i> / nm`, f(q.mode.w, 1), `${modeName(q.mode)}: ${f(q.mode.V, 2)} cm³ g⁻¹.`);
  $('readout').innerHTML = r;
  $('sideNote').innerHTML = 'Hover a row for what it is, the equation behind it and where <code>lab-data-parser</code> holds it. Volumes of gas are at STP.';
}

function draw() { drawPanels(); drawTable(); sums(); controls.refresh(); }
function update() { compute(); draw(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const solid = materialControls(state, caseS, update);
const GAP = { x: 1.2, t: 0.03 };   // the two ends of a range keep apart: a factor in x, a distance in t
const OWN = {
  lo: { label: 'from <i>x</i>', unit: '', ...log(0.001, 0.4, 3), lo: 0.001, hi: 0.4, def: 0.05, fix: v => Math.min(v, state.s.hi / GAP.x) },
  hi: { label: 'to <i>x</i>', unit: '', ...log(0.002, 0.5, 3), lo: 0.002, hi: 0.5, def: 0.2, fix: v => Math.max(v, state.s.lo * GAP.x) },
  tLo: { label: 'from <i>t</i>', unit: 'nm', ...lin(0.2, 1, 0.01, 2), lo: 0.2, hi: 1, def: 0.35, fix: v => Math.min(v, state.s.tHi - GAP.t) },
  tHi: { label: 'to <i>t</i>', unit: 'nm', ...lin(0.25, 1.1, 0.01, 2), lo: 0.25, hi: 1.1, def: 0.5, fix: v => Math.max(v, state.s.tLo + GAP.t) },
};
const set = (key, v) => { const b = OWN[key]; state.s[key] = +b.fix(clamp(v, b.lo, b.hi)).toPrecision(3); };
const controls = valueControls({
  bindOf: key => (OWN[key] ? { ...OWN[key], get: () => state.s[key], set: v => set(key, v), caseV: () => caseS()[key], redraw: 'update' } : solid.bind(key)),
  update, draw, after: () => solid.refresh(),
});
solid.attach(controls);
const sums = foldingGroups(() => ({
  page: 'isotherm to pores', bet: `<i>x</i> ${f(state.s.lo, 3)} to ${f(state.s.hi, 3)}`, tplot: `${FILM_NAME[state.s.film]} · <i>t</i> ${f(state.s.tLo, 2)} to ${f(state.s.tHi, 2)} nm`,
  bjh: `${BRANCH[state.s.bjhBranch]}${state.s.bjhBranch === 'ads' ? `, ${state.s.meniscus === 'cyl' ? 'cylindrical' : 'hemispherical'}` : ''}`, ...solid.summaries(),
}));
for (const key of ['film', 'bjhBranch', 'meniscus']) segClick(key, v => { state.s[key] = v; update(); });
segClick('xview', v => { state.s.logx = v === 'log'; draw(); });
segClick('view2', v => { state.s.view2 = v; draw(); });
setSeg($('techSeg'), 'analysis');
segClick('techSeg', v => { if (v === 'isotherm') location.href = carryLink('../isotherm/index.html', state.s); });

// the two ends of a range as rulers: the one grabbed is the nearer one
function range(cv, plotOf, a, b) {
  let held = null;
  const nearer = px => (Math.abs(px - plotOf().at(state.s[a])) <= Math.abs(px - plotOf().at(state.s[b])) ? a : b);
  for (const ev of ['pointerdown', 'pointerup']) cv.addEventListener(ev, () => { held = null; });
  dragRuler(cv, { plotOf, rulerXs: () => (plotOf() ? [plotOf().at(state.s[a]), plotOf().at(state.s[b])] : []), onDrag: px => { held ??= nearer(px); set(held, plotOf().valueAt(px)); update(); } });
}
range($('cBet'), () => P2, 'lo', 'hi');
range($('cT'), () => P3, 'tLo', 'tHi');

const page = casePage({
  state, cases: CASES, displayOnly: DISPLAY_ONLY, dropParams: ['data'],
  apply: () => { solid.render(); compute(); }, draw,
  renderRail: () => { $('rail').innerHTML = page?.panels.left || !state.s ? '' : solid.railHtml(page, CASES); }, onRail: solid.onRail,
  general: GENERAL, equations: EQUATIONS, sources: SOURCES,
});
controls.fill(document);
rowTips($('readout'));
page.start(carriedMaterial(location.search));
