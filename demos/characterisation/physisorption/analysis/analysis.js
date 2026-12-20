/**
 * N₂ Physisorption | From Isotherm to Pores: the page. State, controls and drawing; the measurement and what a
 * report computes from it come from model.js. See the comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C } from '../../../../assets/tokens.js';
import { eqNumber, onPanel } from '../../../../assets/formulas.js';
import { legend } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, layout, casePage, segClick, SC, $, lin, log, clamp, dragRuler, tipRow, tableHead as head } from '../../../../assets/workbench.js';
import { FILM_NAME } from '../sorption.js';
import { FITS, P0 } from '../methods.js';
import { modeName, carriedMaterial, carryLink } from '../material.js';
import { drawPsd, drawIsotherm, drawFit, fitAxis, T_AXIS, COLOR, TOTAL, NOW, FITTED, MODEL } from '../draw.js';
import { materialControls } from '../controls.js';
import { SOURCES, EQ_BET, EQ_ROUQUEROL, EQ_LANGMUIR, EQ_FREUNDLICH, EQ_TEMKIN, EQ_TPLOT, EQ_TOTAL, EQ_BJH, EQ_FILM, EQ_KELVIN, f } from '../equations.js';
import { CASES, DISPLAY_ONLY, solve } from './model.js';

initShell({ page: 'demo' });
layout();

const EQUATIONS = [onPanel(EQ_BET, 2), onPanel(EQ_ROUQUEROL, 2), onPanel(EQ_LANGMUIR, 2), onPanel(EQ_FREUNDLICH, 2), onPanel(EQ_TEMKIN, 2), onPanel(EQ_TPLOT, 3), EQ_TOTAL, onPanel(EQ_BJH, 4), onPanel(EQ_FILM, 3), onPanel(EQ_KELVIN, 4)];
const GENERAL = `<h2>What This Page Shows</h2>
  <p>The points of a measured isotherm and the numbers an instrument report prints from them. Panel 2 fits an isotherm equation as a line: BET for the surface area, or Langmuir, Freundlich or Temkin; panel 1 draws the fitted equation back over the points. Panel 3 is the t-plot for the micropore volume and the area outside the micropores, panel 4 the pore size distribution by BJH. Before any of these, the isotherm itself says where the pores fill and where the loop is: the green dot in panel 1 and the rows under "the isotherm itself". The solid is the one of the other page of this topic, so each result stands beside what the solid really holds: its pores are the coloured lines of panel 4 and the last rows of the table.</p>
  <p>The methods use the constants and the forms of a Micromeritics TriStar report, and the table names the field of <code>lab-data-parser</code> that holds each number of such a report.</p>
  <h2>Using the Plots</h2>
  <p>Pick the isotherm equation on the left. Drag the green rulers in panel 1 or 2 to set the range of its fit and in panel 3 that of the t-plot; the filled points are the fitted ones. Every equation keeps its own range, and the table shows all four. The thickness curve, and the branch, starting point and meniscus of BJH are on the left, the solid below them; the highest pressure of the measurement is in the measurement group. The switch of panel 4 shows the populations of the solid each as a line, or stacked as filled areas whose top is the distribution BJH should find. A case only sets values; hover it for what it shows.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null, seed: 1 };
let D = null;
function compute() { D = solve(state.s, state.seed); }

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
let P1 = null, P2 = null, P3 = null;
const BRANCH = { ads: 'adsorption', des: 'desorption' };
/** Panel 2 shows n(1 − x) only for BET; for the other equations it is always their line. */
const view2 = () => (state.s.fit === 'bet' ? state.s.view2 : 'fit');
function drawPanels() {
  const s = state.s, sc = SC(), { S, P, fits, B, T, J } = D, kind = s.fit, def = FITS[kind], F = fits[kind], [lo, hi] = s.ranges[kind], x = P.ads.x;
  P1 = drawIsotherm($('cIso'), {
    S, lines: [{ ys: S.des, color: C['ink-300'], w: 1 }, { ys: S.ads, color: C['ink-300'], w: 1 }], points: [{ ...P.des, color: C['ink-500'] }, { ...P.ads, color: TOTAL }],
    bands: [[lo, hi]], rulers: [lo, hi], logx: s.logx, model: F.ok ? v => def.curve(v, F) : null,
    // the condensation step, where the adsorption points rise most steeply (table: the isotherm itself)
    dot: D.L.step != null ? [D.L.step, S.at(D.L.step).ads] : null,
  }, sc);
  $('subIso').innerHTML = `The measured points of both branches, as gas at STP. Shaded: the range of the ${def.name} fit; drag its two rulers, here or in panel 2. Dashed: the fitted equation.`;
  legend($('legIso'), [['adsorption', TOTAL, 'dot'], ['desorption', C['ink-500'], 'dot'], [`${def.name}, fitted`, MODEL, 'dashed'], ['range', NOW, 'dashed'], D.L.step != null && ['step', NOW, 'dot']]);

  const shown = x.map((_, k) => k).filter(k => x[k] <= 0.5), rq = view2() === 'rouquerol', peak = shown.reduce((a, k) => (B.rouq[k] > B.rouq[a] ? k : a), shown[0]);
  P2 = drawFit($('cBet'), {
    ...fitAxis(rq ? 'rouquerol' : kind, s.logx, P0), X: F.X, Y: rq ? B.rouq : F.Y, shown, fitted: F.idx, ends: [def.X(lo), def.X(hi)],
    line: !rq && F.ok ? F : null, note: rq ? { k: peak, text: `maximum at ${f(x[peak], 3)}` } : null,
  }, sc);
  $('subBet').innerHTML = rq ? 'Criterion 2: the range of the BET fit must end before the maximum of <i>n</i>(1 − <i>x</i>).' : `The adsorption points in the coordinates in which the ${def.name} equation is a line. Drag the rulers to set the range.`;
  legend($('legBet'), [['fitted', FITTED, 'dot'], ['not fitted', C['ink-300'], 'dot'], !rq && [`${def.name} line`, TOTAL, ''], ['range', NOW, 'dashed']]);

  P3 = drawFit($('cT'), { ...T_AXIS, X: T.t, Y: P.ads.n, shown: T.t.map((_, k) => k).filter(k => T.t[k] <= T_AXIS.xr[1]), fitted: T.idx, ends: [s.tLo, s.tHi], line: T.ok ? T : null, origin: true }, sc);
  $('subT').innerHTML = `The adsorption points over the film thickness of a flat surface (${FILM_NAME[s.film]}). The intercept of the line is the micropore volume, its slope the area outside the micropores.`;
  legend($('legT'), [['fitted', FITTED, 'dot'], ['not fitted', C['ink-300'], 'dot'], ['line, with its intercept', TOTAL, ''], ['range', NOW, 'dashed']]);

  const stacked = s.view4 === 'stacked';
  drawPsd($('cPsd'), { s, found: J.classes, stacked }, sc);
  $('subPsd').innerHTML = `BJH on the ${BRANCH[s.bjhBranch]} branch, from <i>x</i> = ${f(D.bjhFrom, 3)} down, over the pores the solid has${stacked ? ', stacked: their top is the sum BJH should find' : ''}.`;
  legend($('legPsd'), [['BJH', TOTAL, ''], ...S.pops.map(q => [`${q.key}, as built`, COLOR[q.key], stacked ? 'bar' : '', modeName(q.mode)]), s.vmic + s.vmic2 > 0 && ['micropores, as built', COLOR.micro, 'bar']]);
  setSeg($('xview'), s.logx ? 'log' : 'lin'); setSeg($('view2'), view2()); setSeg($('fitKind'), kind); setSeg($('film'), s.film); setSeg($('bjhBranch'), s.bjhBranch); setSeg($('meniscus'), s.meniscus); setSeg($('view4'), s.view4);
  $('meniscus').querySelectorAll('button').forEach(b => { b.disabled = s.bjhBranch !== 'ads'; });
  $('view2').querySelector('[data-v="rouquerol"]').disabled = kind !== 'bet';
}

const yes = on => (on ? 'yes' : '<b>no</b>');
function drawTable() {
  const s = state.s, { fits, B, T, J, truth: t } = D, eq = title => eqNumber(EQUATIONS, title), { langmuir: La, freundlich: Fr, temkin: Te } = fits;
  // a row: what it is, its equation box, and where lab-data-parser holds the value of a report
  const row = (label, value, what, title, parser) => tipRow(label, value, what, title, eq, parser ? `lab-data-parser: <code>${parser}</code>` : '');
  const of = (kind, name) => `report["analyses"]["${kind}"]["report"]["scalars"]["${name}"]`, range = kind => `<i>x</i> = ${f(s.ranges[kind][0], 3)} to ${f(s.ranges[kind][1], 3)}`;
  const BET = 'BET Equation', RQ = 'Rouquerol Criteria', TP = 't-Plot', TOT = 'Total Pore Volume and Mean Width', BJ = 'BJH, Step by Step', k = B.criteria ?? {};
  const tp = 'report["analyses"]["t_plot"]', bj = `report["analyses"]["bjh_${s.bjhBranch === 'ads' ? 'adsorption' : 'desorption'}"]`;
  let r = head(`BET, ${range('bet')}`);
  r += row('<i>a</i><sub>BET</sub> / m² g⁻¹', f(B.area, 1), 'BET surface area: the monolayer capacity times the area of one N₂, 0.162 nm².', BET, 'bet["surface_area"]');
  r += row('<i>C</i> / –', f(B.C, 1), 'BET constant. Negative: the range lies beyond where the BET equation holds.', BET, 'bet["c_constant"]');
  r += row('<i>n</i><sub>m</sub> / cm³ g⁻¹', f(B.nm, 2), 'Monolayer capacity, as gas at STP.', BET, 'bet["monolayer_capacity"]');
  r += row('slope / g cm⁻³', f(B.s, 5), 'Slope of the BET line.', BET, 'bet["slope"]');
  r += row('intercept / g cm⁻³', f(B.i, 6), 'Intercept of the BET line.', BET, 'bet["y_intercept"]');
  r += row('correlation / –', f(B.r, 5), 'Correlation coefficient of the BET line. Close to 1 in every range that looks linear: it does not pick the range.', BET, 'bet["correlation_coefficient"]');
  r += row('points', B.idx.length, 'Points of the adsorption branch inside the range.', BET);
  r += row('1. <i>C</i> &gt; 0', yes(k.positive), 'First criterion: a positive intercept.', RQ);
  r += row('2. <i>n</i>(1 − <i>x</i>) rises', yes(k.rising), `Second criterion: <i>n</i>(1 − <i>x</i>) rises from point to point over the whole range. Its maximum is at <i>x</i> = ${f(B.xPeak, 3)}.`, RQ);
  r += row('a. <i>n</i><sub>m</sub> in the range', yes(k.inside), `First check: the isotherm reaches <i>n</i><sub>m</sub> at <i>x</i> = ${f(B.xnm, 3)}, which has to lie inside the range.`, RQ);
  r += row('b. <i>x</i><sub>m</sub> agrees', yes(k.agrees), `Second check: <i>x</i><sub>m</sub> from <i>C</i> is ${f(B.xm, 3)}, to be within 10 % of ${f(B.xnm, 3)}.`, RQ);
  r += head(`Langmuir, ${range('langmuir')}`);
  r += row('<i>a</i><sub>L</sub> / m² g⁻¹', f(La.area, 1), 'Langmuir surface area: the capacity of the one layer times the area of one N₂.', 'Langmuir Equation', of('langmuir', 'Langmuir Surface Area'));
  r += row('<i>n</i><sub>m</sub> / cm³ g⁻¹', f(La.nm, 2), 'Capacity of the layer, the inverse slope of the line.', 'Langmuir Equation', of('langmuir', 'Qm'));
  r += row('<i>b</i> / mmHg⁻¹', f(La.b, 4), 'Langmuir constant: slope over intercept.', 'Langmuir Equation', of('langmuir', 'b'));
  r += row('correlation / –', f(La.r, 5), 'Correlation coefficient of the Langmuir line.', 'Langmuir Equation', of('langmuir', 'Correlation Coefficient'));
  r += head(`Freundlich, ${range('freundlich')}`);
  r += row('<i>n</i><sub>m</sub><i>C</i> / cm³ g⁻¹', f(Fr.qc, 2), 'Ten to the intercept of the line: the amount the equation gives at 1 mmHg.', 'Freundlich Equation', of('freundlich', 'Qm·C'));
  r += row('<i>m</i> / –', f(Fr.m, 2), 'Inverse slope of the line.', 'Freundlich Equation', of('freundlich', 'm'));
  r += row('correlation / –', f(Fr.r, 5), 'Correlation coefficient of the Freundlich line.', 'Freundlich Equation', of('freundlich', 'Correlation Coefficient'));
  r += head(`Temkin, ${range('temkin')}`);
  r += row('<i>qα</i>/<i>n</i><sub>m</sub> / kJ mol⁻¹ g cm⁻³', f(Te.qa, 4), '<i>RT</i> over the slope of the line, with <i>T</i> = 77.35 K.', 'Temkin Equation', of('temkin', 'q·alpha/Qm'));
  r += row('<i>A</i> / mmHg⁻¹', Te.A > 1e4 ? Te.A.toExponential(2) : f(Te.A, 3), 'Temkin constant: e to the intercept over the slope.', 'Temkin Equation', of('temkin', 'A'));
  r += row('correlation / –', f(Te.r, 5), 'Correlation coefficient of the Temkin line.', 'Temkin Equation', of('temkin', 'Correlation coefficient'));
  r += head(`t-plot, ${FILM_NAME[s.film]}, <i>t</i> = ${f(s.tLo, 2)} to ${f(s.tHi, 2)} nm`);
  r += row('<i>a</i><sub>ext</sub> / m² g⁻¹', f(T.aExt, 1), 'Area outside the micropores, from the slope of the line.', TP, tp);
  r += row('<i>V</i><sub>micro</sub> / cm³ g⁻¹', f(T.vMicro, 4), 'Micropore volume, from the intercept of the line.', TP, tp);
  r += row('correlation / –', f(T.r, 5), 'Correlation coefficient of the t-plot line.', TP, tp);
  r += row('points', T.idx.length, 'Points of the adsorption branch inside the range of thickness.', TP);
  r += head(`from the highest point, <i>x</i> = ${f(s.xTop, 3)}`);
  r += row('<i>V</i><sub>p</sub> / cm³ g⁻¹', f(D.vTotal, 3), `Total pore volume: the amount adsorbed at the highest point, <i>x</i> = ${f(s.xTop, 3)}, as liquid.`, TOT);
  r += row('4<i>V</i><sub>p</sub>/<i>a</i><sub>BET</sub> / nm', f(D.wMean, 2), 'Mean pore width of cylinders with the total pore volume and the BET area.', TOT);
  r += head('the isotherm itself');
  r += row('step at <i>x</i>', D.L.step != null ? f(D.L.step, 3) : '–', 'Where the adsorption points rise most steeply between <i>x</i> = 0.1 and 0.95: the pressure at which most pores fill. The green dot in panel 1.');
  r += row('loop, <i>x</i>', D.L.loopLo != null ? `${f(D.L.loopLo, 2)} to ${f(D.L.loopHi, 2)}` : 'closed', 'Where the desorption points lie more than 1 % of the highest amount above the adsorption branch. A loop that closes near <i>x</i> = 0.42 closes because the liquid cavitates, whatever the width of the pores.');
  r += row('widest gap / %', f(100 * D.L.gap, 1), 'The largest difference between the two branches, as a share of the highest amount adsorbed.');
  r += head(`BJH, ${BRANCH[s.bjhBranch]}, from <i>x</i> = ${f(D.bjhFrom, 3)}, 1.7 to 300 nm`);
  r += row('<i>V</i> / cm³ g⁻¹', f(J.volume, 3), 'Cumulative pore volume of the BJH classes between 1.7 and 300 nm.', BJ, bj);
  r += row('<i>a</i> / m² g⁻¹', f(J.area, 1), 'Cumulative wall area of the BJH classes, 2<i>V</i>/<i>r</i> per class. Barrett, Joyner and Halenda compare it with the BET area as a check.', BJ, bj);
  r += row('mode / nm', f(J.mode, 2), 'Width of the class with the highest d<i>V</i>/dlog <i>w</i>.', BJ, bj);
  r += row('widest class / nm', J.classes.length ? f(Math.max(...J.classes.map(c => c.wHi)), 1) : '–', 'Upper edge of the widest class: set by the point BJH starts from. Pores wider than this are not in the distribution.', BJ);
  r += row('4<i>V</i>/<i>a</i> / nm', f(J.mean, 2), 'Mean width from the cumulative volume and area of BJH.', BJ, bj);
  r += head('the solid, as built');
  r += row('<i>a</i> outside micropores / m² g⁻¹', f(t.aOut, 1), 'Open surface plus the walls of all cylinders: what BET without micropores and the t-plot should return.');
  r += row('<i>V</i><sub>micro</sub> / cm³ g⁻¹', f(t.vMicro, 3), 'Volume of pores narrower than 2 nm.');
  r += row('<i>V</i><sub>p</sub> / cm³ g⁻¹', f(t.vPore, 3), 'Pore volume: micropores and all cylinders.');
  for (const q of D.S.pops) r += row(`${q.key}: median <i>w</i> / nm`, f(q.mode.w, 1), `${modeName(q.mode)}: ${f(q.mode.V, 2)} cm³ g⁻¹.`);
  $('readout').innerHTML = r;
  $('sideNote').innerHTML = 'Hover a row for what it is, the equation behind it and where <code>lab-data-parser</code> holds it. Volumes of gas are at STP; pressures in mmHg take <i>p</i>° = 760 mmHg.';
}

function draw() { drawPanels(); drawTable(); sums(); controls.refresh(); }
function update() { compute(); draw(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const solid = materialControls(state, caseS, update);
/**
 * The two ends of a range: lo and hi of the chosen equation in x (they keep a factor 1.2 apart), tLo and tHi of
 * the t-plot in nm (0.03 nm apart). get and put read and write an end in the settings s.
 */
const X_END = i => ({ get: s => s.ranges[s.fit][i], put: (s, v) => { s.ranges[s.fit][i] = v; } }), T_END = key => ({ get: s => s[key], put: (s, v) => { s[key] = v; } });
const ENDS = {
  bjhTop: { label: 'BJH from <i>x</i> at most', unit: '', ...lin(0.8, 1, 0.005, 3), lim: [0.8, 1], def: 1, info: '<div class="tip-title">Where BJH starts</div><p>BJH walks the branch down from its highest point at or below this pressure. At 1 it takes the whole branch. An instrument report can start lower, near <i>x</i> = 0.90, and then leaves out every pore wider than about 20 nm.</p>', ...T_END('bjhTop'), fix: v => v },
  lo: { label: 'from <i>x</i>', unit: '', ...log(0.001, 0.4, 3), lim: [0.001, 0.4], def: 0.05, ...X_END(0), fix: v => Math.min(v, ENDS.hi.get(state.s) / 1.2) },
  hi: { label: 'to <i>x</i>', unit: '', ...log(0.002, 0.5, 3), lim: [0.002, 0.5], def: 0.2, ...X_END(1), fix: v => Math.max(v, ENDS.lo.get(state.s) * 1.2) },
  tLo: { label: 'from <i>t</i>', unit: 'nm', ...lin(0.2, 1, 0.01, 2), lim: [0.2, 1], def: 0.35, ...T_END('tLo'), fix: v => Math.min(v, state.s.tHi - 0.03) },
  tHi: { label: 'to <i>t</i>', unit: 'nm', ...lin(0.25, 1.1, 0.01, 2), lim: [0.25, 1.1], def: 0.5, ...T_END('tHi'), fix: v => Math.max(v, state.s.tLo + 0.03) },
};
/** Set an end of a range: inside its limits and on the right side of the other end. */
const setEnd = (key, v) => { const b = ENDS[key]; b.put(state.s, +b.fix(clamp(v, ...b.lim)).toPrecision(3)); };
const controls = valueControls({
  bindOf: key => (ENDS[key] ? { ...ENDS[key], get: () => ENDS[key].get(state.s), set: v => setEnd(key, v), caseV: () => ENDS[key].get({ ...caseS(), fit: state.s.fit }), redraw: 'update' } : solid.bind(key)),
  update, draw, after: () => solid.refresh(),
});
solid.attach(controls);
const sums = foldingGroups(() => ({
  page: 'isotherm to pores', fit: `${FITS[state.s.fit].name} | <i>x</i> ${f(ENDS.lo.get(state.s), 3)} to ${f(ENDS.hi.get(state.s), 3)}`, tplot: `${FILM_NAME[state.s.film]} | <i>t</i> ${f(state.s.tLo, 2)} to ${f(state.s.tHi, 2)} nm`,
  bjh: `${BRANCH[state.s.bjhBranch]}${state.s.bjhBranch === 'ads' ? `, ${state.s.meniscus === 'cyl' ? 'cylindrical' : 'hemispherical'}` : ''} | from <i>x</i> ≤ ${f(state.s.bjhTop, 3)}`, ...solid.summaries(),
}));
for (const key of ['film', 'bjhBranch', 'meniscus']) segClick(key, v => { state.s[key] = v; update(); });
segClick('fitKind', v => { if (v in FITS) { state.s.fit = v; update(); } });
segClick('xview', v => { state.s.logx = v === 'log'; draw(); });
segClick('view2', v => { state.s.view2 = v; draw(); });
segClick('view4', v => { if (v === 'lines' || v === 'stacked') { state.s.view4 = v; draw(); } });
setSeg($('techSeg'), 'analysis');
segClick('techSeg', v => { if (v === 'isotherm') location.href = carryLink('../isotherm/index.html', state.s); });

/** The two ends of a range as rulers in a plot: the one grabbed is the nearer one. toValue: a coordinate of the plot as the value of the end. */
function range(cv, plotOf, a, b, toPlot, toValue) {
  let held = null;
  const at = key => plotOf().at(toPlot(ENDS[key].get(state.s)));
  for (const ev of ['pointerdown', 'pointerup']) cv.addEventListener(ev, () => { held = null; });
  dragRuler(cv, { plotOf, rulerXs: () => (plotOf() ? [at(a), at(b)] : []), onDrag: px => { held ??= Math.abs(px - at(a)) <= Math.abs(px - at(b)) ? a : b; setEnd(held, toValue(plotOf().coordAt(px))); update(); } });
}
// in the n(1 − x) view the coordinate of panel 2 is x itself, as for BET
const def2 = () => FITS[view2() === 'rouquerol' ? 'bet' : state.s.fit];
range($('cBet'), () => P2, 'lo', 'hi', v => def2().X(v), X => def2().x(X));
range($('cIso'), () => P1, 'lo', 'hi', v => v, v => v);
range($('cT'), () => P3, 'tLo', 'tHi', v => v, v => v);

const page = casePage({
  state, cases: CASES, displayOnly: DISPLAY_ONLY, dropParams: ['data'],
  apply: () => { solid.render(); compute(); }, draw,
  renderRail: () => { $('rail').innerHTML = page?.panels.left || !state.s ? '' : solid.railHtml(page, CASES); }, onRail: solid.onRail,
  general: GENERAL, equations: EQUATIONS, sources: SOURCES,
});
controls.fill(document);
rowTips($('readout'));
page.start(carriedMaterial(location.search));
