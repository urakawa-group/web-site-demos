/**
 * PC-SAFT · Mixtures: three binaries, each component with its published
 * parameters, and the rules that combine them: the pair potentials, the
 * p-x-y diagram with the tie line at p, the fugacity coefficients of the
 * feed up to 1000 bar, and the y-x diagram. See the comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C } from '../../../../assets/tokens.js';
import { callout, frac, eqNumber } from '../../../../assets/formulas.js';
import { legend } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, rail, layout, casePage, segClick, SC, $, lin, clamp, dragRuler, log } from '../../../../assets/workbench.js';
import { molL } from '../fluid.js';
import { SOURCES, setTitle } from '../parameters.js';
import { TOTAL, NOW, STATE } from '../draw.js';
import { T_UNITS, P_UNITS, num, tipRow, tStr as tText, pStr as pText } from '../values.js';
import { CASES, ends, substancesOf } from './model.js';
import { background } from '../../../../assets/background.js';
import { drawPairs, drawPxy, drawPhi, drawYx, COMP, CROSS } from './plots.js';

initShell({ page: 'demo', views: true });
layout();

const tStr = T => tText(T, controls.unit('T')), pStr = p => pText(p, controls.unit('p'));
const sub = (s, i) => `${s}<sub>${i}</sub>`;

const EQUATIONS = [
  callout({
    title: 'Combining Rules', panel: 1,
    math: `${sub('<i>σ</i>', 'ij')} = ½ (${sub('<i>σ</i>', 'i')} + ${sub('<i>σ</i>', 'j')}), &emsp; ${sub('<i>ε</i>', 'ij')} = √(${sub('<i>ε</i>', 'i')} ${sub('<i>ε</i>', 'j')}) (1 − ${sub('<i>k</i>', 'ij')})`,
    text: 'A mixed pair, one segment of each kind, takes the mean diameter and the geometric mean of the two well depths [@gs2001, Eqs. 23 and 24, p. 1247]. The one binary interaction parameter <i>k</i><sub>ij</sub> corrects the cross attraction; it is fitted to mixture data, and 0 makes the mixture a prediction from the pure substances alone.',
    symbols: [['<i>k</i><sub>ij</sub>', 'binary interaction parameter, <i>k</i><sub>ij</sub> = <i>k</i><sub>ji</sub>, 0 for <i>i</i> = <i>j</i>']],
  }),
  callout({
    title: 'Cross-Association',
    math: `<i>ε</i><sup>A<sub><i>i</i></sub>B<sub><i>j</i></sub></sup> = ½ (<i>ε</i><sup>A<sub><i>i</i></sub>B<sub><i>i</i></sub></sup> + <i>ε</i><sup>A<sub><i>j</i></sub>B<sub><i>j</i></sub></sup>), &emsp; <i>κ</i><sup>A<sub><i>i</i></sub>B<sub><i>j</i></sub></sup> = √(<i>κ</i><sup>A<sub><i>i</i></sub>B<sub><i>i</i></sub></sup> <i>κ</i><sup>A<sub><i>j</i></sub>B<sub><i>j</i></sub></sup>) ${frac('√(<i>σ</i><sub><i>ii</i></sub> <i>σ</i><sub><i>jj</i></sub>)', '½ (<i>σ</i><sub><i>ii</i></sub> + <i>σ</i><sub><i>jj</i></sub>)')}³`,
    text: 'When both molecules carry sites, a donor of one bonds to an acceptor of the other. The page takes the cross bond from the two pure bonds by the rules of Wolbach and Sandler, with no parameter of its own [@gs2002, Eqs. 2 and 3, p. 5511]. Methanol and water use them; the table shows the result.',
    symbols: [['A, B', 'acceptor and donor site'], ['<i>κ</i>', 'effective association volume']],
  }),
  callout({
    title: 'Polar Cross Terms',
    math: `${sub('<i>m</i>', 'ij')} = (${sub('<i>m</i>', 'i')} ${sub('<i>m</i>', 'j')})<sup>1/2</sup>, &emsp; ${sub('<i>m</i>', 'ijk')} = (${sub('<i>m</i>', 'i')} ${sub('<i>m</i>', 'j')} ${sub('<i>m</i>', 'k')})<sup>1/3</sup>`,
    text: 'The quadrupole term of a mixture sums over pairs and triplets of molecules, each pair with its own moments, diameters and well depths [@gross2005, Eqs. 9 and 10, p. 2558], and a chain length per pair and per triplet [@gross2005, Eqs. 18 and 19, p. 2559]. Carbon dioxide and nitrogen both carry one, so their pair has a cross term with no parameter fitted to the mixture.',
    symbols: [['<i>m</i><sub>ij</sub>', 'chain length of a pair, used in the integrals of the polar term']],
  }),
  callout({
    title: 'Phase Equilibrium', panel: [2, 4],
    math: `${sub('<i>x</i>', 'i')} ${sub('<i>φ</i>', 'i')}<sup>L</sup> = ${sub('<i>y</i>', 'i')} ${sub('<i>φ</i>', 'i')}<sup>V</sup>, &emsp; ${sub('<i>K</i>', 'i')} = ${frac(sub('<i>y</i>', 'i'), sub('<i>x</i>', 'i'))} = ${frac(sub('<i>φ</i>', 'i') + '<sup>L</sup>', sub('<i>φ</i>', 'i') + '<sup>V</sup>')}, &emsp; <i>β</i> = ${frac(sub('<i>z</i>', '1') + ' − ' + sub('<i>x</i>', '1'), sub('<i>y</i>', '1') + ' − ' + sub('<i>x</i>', '1'))}`,
    text: 'Liquid and vapour coexist where every component has the same fugacity in both, with the fugacity coefficients from the residual chemical potential [@gs2001, Eqs. A.32 and A.33, p. 1258]. At each liquid composition the page finds the pressure and the vapour that satisfy this: the bubble curve and the dew curve. At <i>T</i> and <i>p</i> a binary has one tie line; the feed only decides how much of it is vapour, <i>β</i>, by the mass balance.',
    symbols: [['<i>x</i>, <i>y</i>, <i>z</i>', 'mole fractions in liquid, vapour and feed'], ['<i>K</i>', 'K-value'], ['<i>β</i>', 'vapour fraction']],
  }),
  callout({
    title: 'Fugacity', panel: 3,
    math: `${sub('<i>f</i>', 'i')} = ${sub('<i>x</i>', 'i')} ${sub('<i>φ</i>', 'i')} <i>p</i>, &emsp; ln ${sub('<i>φ</i>', 'i')} = ${frac(sub('<i>μ</i>', 'i') + '<sup>res</sup>', '<i>kT</i>')} − ln <i>Z</i>`,
    text: 'The fugacity is the pressure a component acts with; in an ideal gas it is its partial pressure and <i>φ</i> = 1. Below 1 the attraction holds the component back, above 1 the repulsion pushes it. The page takes ln <i>φ</i> from the residual chemical potential [@gs2001, Eqs. A.32 and A.33, p. 1258]; a rate law in fugacities needs these at reactor pressure.',
    symbols: [['<i>φ</i><sub>i</sub>', 'fugacity coefficient of component <i>i</i>'], ['<i>μ</i><sup>res</sup>', 'residual chemical potential']],
  }),
];

const GENERAL = `<h2>What This Page Shows</h2>
  <p>Five binaries, each component with one of its published sets from Pure Substances. Panel 1 is the pair potential of each pair of segments, panel 2 the pressure over composition at one temperature, panel 3 the fugacity coefficients of the feed over pressure, panel 4 the vapour over the liquid it is in equilibrium with.</p>
  <p>The cross parameters come from combining rules [@gs2001, Eqs. 23 and 24, p. 1247; @gs2002, Eqs. 2 and 3, p. 5511]. Only <i>k</i><sub>12</sub> is fitted to a mixture: for CO₂ with hydrogen and with argon the cases take it from Raju et al. [@raju, Table 1, p. 5218]; the others start at 0.</p>
  <h2>Using the Plots</h2>
  <p>Each case is one mixture; on the left pick the published set of each component, the source on hover. <i>T</i> sets the diagram, <i>p</i> the tie line (drag it in panel 2 or 3), <i>z</i> the feed. A branch of the diagram starts at every pure component that is below its critical temperature and steps along the composition up to the mixture critical point, where liquid and vapour become the same. Every value here is the model's, not a measurement.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null };
let S = null;
const solveBg = background(new URL('./worker.js', import.meta.url), r => { S = r.S; draw(); });
/** Solve in the background (worker.js, which keeps the cache) and draw when it is done. */
function compute() { solveBg(state.s, ['computing the diagram …']); }

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
const names = () => S.C.map(c => c.par.formula);
let P2 = null, P3 = null;
function drawPanels() {
  const st = state.s, sc = SC(), nm = names();
  drawPairs($('cPair'), { comps: S.comps, cross: S.cross, names: nm, kij: st.kij }, sc);
  $('subPair').innerHTML = 'The pair potential of PC-SAFT for each pure substance and for the mix, one segment of each kind: a step of 3<i>ε</i>, then the well of depth <i>ε</i>. The mix takes the mean diameter and the geometric mean of the depths, times 1 − <i>k</i><sub>12</sub>.';
  legend($('legPair'), [[nm[0], COMP[0], ''], [nm[1], COMP[1], ''], [`${nm[0]}–${nm[1]} mix`, CROSS, ''], st.kij !== 0 && ['<i>k</i><sub>12</sub> = 0', C['ink-300'], 'dashed']]);

  P2 = drawPxy($('cPxy'), { branches: S.branches, tie: S.tie, pBar: st.p, z: st.z, names: nm }, sc);
  $('subPxy').innerHTML = `Pressure over composition at ${tStr(st.T)}: liquid above the bubble curve, vapour below the dew curve, two phases between. The green tie line joins the liquid and the vapour at ${pStr(st.p)}; drag it.`;
  legend($('legPxy'), [['bubble curve, <i>x</i><sub>1</sub>', TOTAL, ''], ['dew curve, <i>y</i><sub>1</sub>', TOTAL, 'dashed'], ['tie line', NOW, ''], ['feed', STATE, 'ring']]);

  P3 = drawPhi($('cPhi'), { curve: S.phiCurve, pBar: st.p, bubble: S.bubble, dew: S.dew, names: nm, phases: S.phases }, sc);
  $('subPhi').innerHTML = `The fugacity coefficients of both components in the feed, <i>z</i><sub>1</sub> = ${st.z.toFixed(2)}, at ${tStr(st.T)}, both on log scales. Shaded, where the feed splits: there the curves are the feed as one phase, which does not exist, dashed. The dots are the phases at <i>p</i>; drag the line.`;
  legend($('legPhi'), [[nm[0], COMP[0], ''], [nm[1], COMP[1], ''], ['one phase, splits', C['ink-500'], 'dashed'], ['phases at <i>p</i>', C['ink-500'], 'dot']]);

  drawYx($('cYx'), { branches: S.branches, tie: S.tie }, sc);
  $('subYx').innerHTML = `The vapour over the liquid it coexists with, along the bubble curve at ${tStr(st.T)}. Far from the diagonal, one step of evaporation separates well; a crossing would be an azeotrope. Green, the tie line at <i>p</i>.`;
  legend($('legYx'), [['equilibrium', TOTAL, ''], ['<i>y</i><sub>1</sub> = <i>x</i><sub>1</sub>', C['ink-300'], 'dashed'], ['tie line at <i>p</i>', NOW, 'dot']]);
}

const f = (v, d) => (v == null || !Number.isFinite(v) ? '–' : v.toFixed(d));
const sig = v => (v == null || !Number.isFinite(v) ? '–' : num(v));
function drawTable() {
  const st = state.s, [a, b] = S.comps, nm = names(), pu = controls.unit('p'), pv = p => pu.to(p / 1e5), E = ends(S.branches);
  const sw = (s, i) => `<span style="color: ${COMP[i]}">${s}</span>`, eq = t => eqNumber(EQUATIONS, t);
  const row = (l, v, w, box) => tipRow(l, v, w, box, eq), both = (u, v) => `${u} · ${v}`;
  const CR = 'Combining Rules', XA = 'Cross-Association', PE = 'Phase Equilibrium', FU = 'Fugacity';
  const pub = 'The published value of each component (Pure Substances), component 1 · component 2.';
  let r = `<tr><th colspan="2">parameters: ${sw(nm[0], 0)} · ${sw(nm[1], 1)}</th></tr>`;
  r += row('<i>m</i>', both(f(a.m, 4), f(b.m, 4)), `Segments per molecule. ${pub}`, null);
  r += row('<i>σ</i> / Å', both(f(a.sigma, 4), f(b.sigma, 4)), `Segment diameter. ${pub}`, null);
  r += row('<i>ε</i>/<i>k</i> / K', both(f(a.eps, 2), f(b.eps, 2)), `Depth of the dispersion well. ${pub}`, null);
  if (a.Q > 0 || b.Q > 0) r += row('<i>Q</i> / DÅ', both(f(a.Q, 4), f(b.Q, 4)), `Quadrupole moment; the pair adds a cross term. ${pub}`, 'Polar Cross Terms');
  if (a.kappa > 0 || b.kappa > 0) r += row('<i>ε</i><sup>AB</sup>/<i>k</i> / K', both(f(a.epsAB, 1), f(b.epsAB, 1)), `Energy of a hydrogen bond. ${pub}`, null) + row('<i>κ</i><sup>AB</sup>', both(f(a.kappa, 6), f(b.kappa, 6)), `Effective volume of a hydrogen bond. ${pub}`, null);
  r += `<tr><th colspan="2">mix</th></tr>`;
  r += row('<i>k</i><sub>12</sub>', f(st.kij, 4), 'Binary interaction parameter: makes the cross attraction weaker (above 0) or stronger (below 0) than the geometric mean.', CR);
  r += row('<i>σ</i><sub>12</sub> / Å', f(S.cross.sigma, 4), 'Diameter of a mixed pair, one segment of each kind: the mean of the two.', CR);
  r += row('<i>ε</i><sub>12</sub>/<i>k</i> / K', f(S.cross.eps, 2), 'Well depth of a mixed pair: the geometric mean, times 1 − <i>k</i><sub>12</sub>.', CR);
  if (S.cross.epsAB != null) r += row('<i>ε</i><sup>A<sub>1</sub>B<sub>2</sub></sup>/<i>k</i> / K', f(S.cross.epsAB, 1), 'Energy of the cross hydrogen bond: the mean of the two pure bonds.', XA) + row('<i>κ</i><sup>A<sub>1</sub>B<sub>2</sub></sup>', f(S.cross.kappa, 6), 'Volume of the cross hydrogen bond: the geometric mean, corrected for the two diameters.', XA);
  r += `<tr><th colspan="2">at ${tStr(st.T)}: diagram</th></tr>`;
  r += row(`<i>p</i><sup>sat</sup> / ${pu.u}`, E.pure.map(v => (v ? sig(pv(v)) : '>&#8239;<i>T</i><sub>c</sub>')).join(' · '), 'Vapour pressure of each pure component at <i>T</i>, the ends of the diagram; none above the critical temperature.', PE);
  r += row(`<i>p</i><sub>max</sub> / ${pu.u}`, E.top ? sig(pv(E.top.p)) : '–', 'The highest pressure of the diagram: at the mixture critical point, or at a pure end.', PE);
  r += `<tr><th colspan="2">tie line at ${pStr(st.p)}</th></tr>`;
  const t = S.tie;
  r += row('<i>x</i><sub>1</sub>, liquid', t ? f(t.x, 4) : '–', 'Mole fraction of component 1 in the liquid at <i>T</i> and <i>p</i>.', PE);
  r += row('<i>y</i><sub>1</sub>, vapour', t ? f(t.y, 4) : '–', 'Mole fraction of component 1 in the vapour at <i>T</i> and <i>p</i>.', PE);
  r += row('<i>K</i><sub>1</sub> · <i>K</i><sub>2</sub>', t ? both(sig(t.y / t.x), sig((1 - t.y) / (1 - t.x))) : '–', 'K-values <i>y</i>/<i>x</i>: above 1 a component prefers the vapour.', PE);
  r += `<tr><th colspan="2">feed: <i>z</i><sub>1</sub> = ${f(st.z, 2)} ${nm[0]}</th></tr>`;
  r += row('<i>β</i>, vapour', S.beta == null ? '–' : f(clamp(S.beta, 0, 1), 3), 'Vapour fraction of the feed, from the mass balance on the tie line; 0 all liquid, 1 all vapour.', PE);
  for (const ph of S.phases) {
    r += `<tr><td colspan="2"><i>${ph.name}</i>, <i>x</i><sub>1</sub> = ${f(ph.x[0], 4)}</td></tr>`;
    r += row('<i>ρ</i> / mol L⁻¹', sig(molL(ph.rho)), `Density of the ${ph.name}.`, FU) + row('<i>Z</i>', f(ph.Z, 3), `Compressibility factor <i>p</i>/(<i>ρkT</i>) of the ${ph.name}: 1 for an ideal gas.`, FU);
    r += row('<i>φ</i><sub>1</sub> · <i>φ</i><sub>2</sub>', both(f(ph.phi[0], 3), f(ph.phi[1], 3)), `Fugacity coefficient of each component in the ${ph.name}.`, FU);
    r += row(`<i>f</i><sub>1</sub> · <i>f</i><sub>2</sub> / ${pu.u}`, both(sig(pu.to(ph.x[0] * ph.phi[0] * st.p)), sig(pu.to(ph.x[1] * ph.phi[1] * st.p))), `Fugacity <i>xφp</i> of each component in the ${ph.name}; in two phases equal in liquid and vapour.`, FU);
  }
  $('readout').innerHTML = r;
  $('sideNote').innerHTML = 'All values are the model\'s; hover a row for what it is and the equation behind it. Two values in a row are component 1 · component 2. Click the unit of <i>T</i> or <i>p</i> for another.';
}

function draw() {
  if (S) { drawPanels(); drawTable(); }   // no result yet on the first load
  sums(); controls.refresh();
}
function update() { compute(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const BIND = {
  kij: { label: '<i>k</i><sub>12</sub>', unit: '', ...lin(-0.1, 0.1, 0.0001, 4), def: 0, info: '<div class="tip-title"><i>k</i><sub>12</sub>, binary interaction parameter</div><p>The one number a mixture adds: it corrects the attraction between a segment of each kind, <i>ε</i><sub>12</sub> = √(<i>ε</i><sub>1</sub><i>ε</i><sub>2</sub>)(1 − <i>k</i><sub>12</sub>).</p><p>Above 0 the two kinds attract each other less than the mean: they separate more readily and the bubble pressure rises. Below 0 they attract more.</p><p class="tip-hint">Fitted to mixture data. The cases with hydrogen and argon take the fitted value from Raju et al.; the others start at 0, a prediction from the pure substances alone.</p>' },
  T: { label: '<i>T</i>', unit: 'K', units: T_UNITS, unitStart: 1, ...lin(150, 800, 1, 0), def: 300 },
  p: { label: '<i>p</i>', unit: 'bar', units: P_UNITS, ...log(0.001, 1000, 3), lo: 0.001, hi: 1000, def: 1 },
  z: { label: 'feed, <i>z</i><sub>1</sub>', unit: '', ...lin(0, 1, 0.01, 2), def: 0.5 },
};
const controls = valueControls({
  bindOf: key => {
    const b = BIND[key];
    return { ...b, get: () => state.s[key], set: v => { state.s[key] = clamp(v, b.lo ?? b.min, b.hi ?? b.max); }, caseV: () => caseS()[key], redraw: 'update' };
  },
  update, draw, onUnit: () => draw(),
  after: () => { if (state.s) renderSets(); },
});
const sums = foldingGroups(() => ({
  sets: S ? S.C.map(c => c.par.label).join(' · ') : '',
  pair: `<i>k</i><sub>12</sub> = ${state.s.kij.toFixed(4)}`,
  state: `${tStr(state.s.T)}, ${pStr(state.s.p)}, feed <i>z</i><sub>1</sub> = ${state.s.z.toFixed(2)}`,
}));
/* the published sets of the two components of the pair, one row each: the source on hover */
let shownSets = '';
function renderSets() {
  const key = `${state.s.pair}/${state.s.set1}/${state.s.set2}`;
  if (key === shownSets) return;
  shownSets = key;
  substancesOf(state.s.pair).forEach((sub, i) => {
    const n = i + 1, sets = sub.sets;
    $(`setHead${n}`).innerHTML = `<span style="color: ${COMP[i]}">${sub.name}, ${sub.formula}</span>: ${sets.length === 1 ? 'one published set' : `${sets.length} published sets`}`;
    $(`setSeg${n}`).innerHTML = sets.map(x => `<button type="button" data-v="${x.id}" title="${setTitle(x)}">${x.label}</button>`).join('');
    setSeg($(`setSeg${n}`), state.s[`set${n}`]);
  });
}
for (const n of [1, 2]) segClick(`setSeg${n}`, v => { state.s[`set${n}`] = v; shownSets = ''; update(); });

function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const changedCase = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }),
      `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1} · ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changedCase ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changedCase }),
  ].join('');
}
function onRail() {}

/* panels 2 and 3: drag the green line of p */
const setP = v => { const b = BIND.p; state.s.p = clamp(+v.toPrecision(3), b.lo, b.hi); update(); };
const toVal = (pos, a, b, range) => range[0] + clamp((pos - a) / (b - a), 0, 1) * (range[1] - range[0]);
dragRuler($('cPxy'), { axis: 'y', plotOf: () => P2, rulerXs: () => (P2 ? [P2.Y(state.s.p)] : []), onDrag: y => setP(Math.max(toVal(y, P2.inner.b, P2.inner.t, P2.yRange), 0.01)) });
dragRuler($('cPhi'), { plotOf: () => P3, rulerXs: () => (P3 ? [P3.X(Math.log10(state.s.p))] : []), onDrag: x => setP(10 ** toVal(x, P3.inner.l, P3.inner.r, P3.xRange)) });

const page = casePage({
  state, cases: CASES, apply: compute, draw, renderRail, onRail,
  general: GENERAL, equations: EQUATIONS, sources: SOURCES,
});
controls.fill(document);
rowTips($('readout'));
page.start();
