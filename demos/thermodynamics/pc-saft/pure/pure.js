/**
 * PC-SAFT | Pure Substances: the published parameters of argon, nitrogen,
 * carbon dioxide (with and without its quadrupole), water, methanol, acetone and
 * dimethyl ether, and
 * what the model predicts with them: the molecule, the vapour pressure, the
 * phase envelope and an isotherm. Factors on m, σ and ε show what each
 * parameter does. See the comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C } from '../../../../assets/tokens.js';
import { callout, eqNumber } from '../../../../assets/formulas.js';
import { legend } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, rail, layout, casePage, segClick, SC, $, lin, clamp, dragRuler, localIn, log } from '../../../../assets/workbench.js';
import { TERMS, termsOf, molL, bar } from '../fluid.js';
import { SOURCES, SUBSTANCES, setTitle } from '../parameters.js';
import { drawMolecule, drawVapour, drawEnvelope, drawIsotherm, isoRange, TERM_COLOR, TOTAL, NOW, STATE } from '../draw.js';
import { CASES, solve, changed } from './model.js';
import { READING, VALUE_BOXES, T_, factorInfo } from '../equations.js';
import { T_UNITS, P_UNITS, valueRows, tipRow, tStr as tText, pStr as pText } from '../values.js';

initShell({ page: 'demo' });
layout();

const ALL = termsOf(TERMS.length);
const tStr = T => tText(T, controls.unit('T')), pStr = p => pText(p, controls.unit('p'));
const EQUATIONS = [
  callout({
    title: 'A Few Numbers per Substance', panel: 1,
    math: `${T_('chain', '<i>m</i>')}, <i>σ</i>, ${T_('disp', '<i>ε</i>/<i>k</i>')} &emsp; + ${T_('assoc', '<i>κ</i><sup>AB</sup>, <i>ε</i><sup>AB</sup>/<i>k</i>')} for hydrogen bonds &emsp; + ${T_('quad', '<i>Q</i>')} for a quadrupole &emsp; + ${T_('dip', '<i>μ</i>')} for a dipole`,
    text: 'Every substance is the same model with its own parameters: segments, their diameter and their attraction [@gs2001, p. 1245], two more for a hydrogen bond [@gs2002, p. 5511], the measured quadrupole moment, which is not fitted [@gross2005, p. 2559], and the dipole moment from the literature [@gv2006, Table 2, p. 1200]. The page takes them from the papers\' tables as printed.',
    symbols: [['<i>m</i>', 'segments per molecule'], ['<i>σ</i>', 'segment diameter'], ['<i>ε</i>', 'depth of the well between two segments']],
  }),
  callout({
    title: 'Coexistence', panel: 2,
    math: '<i>p</i>(<i>T</i>, <i>ρ</i><sup>V</sup>) = <i>p</i>(<i>T</i>, <i>ρ</i><sup>L</sup>), &emsp; ln <i>φ</i>(<i>T</i>, <i>ρ</i><sup>V</sup>) = ln <i>φ</i>(<i>T</i>, <i>ρ</i><sup>L</sup>)',
    text: 'The vapour pressure at each temperature is where vapour and liquid have the same pressure and the same fugacity [@gs2001, Eqs. A.32 and A.33, p. 1258]. Panel 2 is that pressure, panel 3 the two densities. They end at the critical point.',
    symbols: [['<i>φ</i>', 'fugacity coefficient'], ['V, L', 'vapour, liquid']],
  }),
  callout({
    title: 'What Each Parameter Scales', panel: 3,
    math: '<i>T</i> ∝ <i>ε</i>/<i>k</i>, &emsp; <i>ρ</i> ∝ 1/<i>σ</i>³, &emsp; <i>p</i> ∝ <i>ε</i>/<i>σ</i>³',
    text: 'Temperature enters the dispersion and the diameter only as <i>kT</i>/<i>ε</i>, and density only as <i>ρσ</i>³ [@gs2001, Eqs. 3 and A.10]. So <i>ε</i> stretches the envelope in temperature and <i>σ</i> in density; <i>m</i> changes its shape. Hydrogen bonds, the quadrupole and the dipole break this scaling.',
    symbols: [['∝', 'scales with, for a fluid of hard chains with dispersion only']],
  }),
  READING('3 4'),
  ...VALUE_BOXES,
];

const GENERAL = `<h2>What This Page Shows</h2>
  <p>One model, eight sets of published parameters. Panel 1 is the molecule, panel 2 the vapour pressure, panel 3 where vapour and liquid coexist, panel 4 one isotherm. Carbon dioxide appears twice: fitted with its quadrupole and without.</p>
  <p>The parameters are read from the papers' tables: argon and carbon dioxide without a quadrupole [@gs2001, Table 2, p. 1248], nitrogen and carbon dioxide with one [@gross2005, Table A1, p. 2567], water and methanol [@gs2002, Table 1, p. 5511], acetone and dimethyl ether with their dipoles [@gv2006, Table 2, p. 1200], dimethyl ether without its dipole [@gs2001, Table 2, p. 1249]. The other sets, Esper et al. 2023 for nitrogen and carbon dioxide, Tsochantaris et al. 2020 for water with four sites and Marshall 2020 for methanol, are read from the compilation of Roosta and Rezaei [@roosta, Table 2, p. 4].</p>
  <h2>Using the Plots</h2>
  <p>Pick a substance by its case, and one of its published parameter sets on the left; the other sets stay as dotted lines. The factors on <i>m</i>, <i>σ</i> and <i>ε</i> change the published parameters; the published fit then stays as a dashed line. A case only sets values; hover it for what it shows. Every value here is the model's, not a measurement.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null };
const cache = new Map();
let S = null;
function compute() { S = solve(state.s, cache); }

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
function drawPanels() {
  const st = state.s, sc = SC(), P = S.par, ghost = changed(st), tu = controls.unit('T');
  drawMolecule($('cMol'), S.sub, ALL, sc);
  $('subMol').innerHTML = `${P.name[0].toUpperCase() + P.name.slice(1)}, ${P.formula}: ${P.note}${ghost ? ', times the factors' : ''}.`;
  legend($('legMol'), [
    ['segment', C['ink-500'], 'dot'], ['dispersion', TERM_COLOR.disp, 'dashed'],
    S.sub.kappa > 0 && ['donor site', TERM_COLOR.assoc, 'dot'], S.sub.kappa > 0 && ['acceptor site', TERM_COLOR.assoc, 'ring'],
    S.sub.Q > 0 && ['quadrupole', TERM_COLOR.quad, 'dot'], S.sub.mu > 0 && ['dipole', TERM_COLOR.dip, 'dot'],
  ]);
  const others = S.others.map(o => o.env).filter(Boolean);
  const lines = [S.env && ['model', TOTAL, ''], ghost && S.ghost && ['published fit', C['ink-300'], 'dashed'], others.length && ['other sets', C['ink-300'], 'dashed'], ['<i>T</i>', NOW, 'dashed'], S.state && ['state', STATE, 'ring']];

  P2 = drawVapour($('cVap'), { env: S.env, ghost: ghost ? S.ghost : null, others, T: st.T, sat: S.sat, state: S.state, pBar: st.p, tu }, sc);
  $('subVap').innerHTML = `Vapour pressure up to the critical point, on a log scale: liquid above the curve, vapour below. The ring is the fluid at ${pStr(st.p)}. Drag the green line to change <i>T</i>, or click the critical point to go there.`;
  legend($('legVap'), lines);

  const all = [S.env, ghost && S.ghost, ...others].filter(Boolean);
  const Tr = [Math.min(st.T * 0.95, ...all.map(e => e.pts[0].T)), Math.max(st.T, ...all.map(e => e.crit.T)) * 1.16];
  P3 = drawEnvelope($('cEnv'), { env: S.env, ghost: ghost ? S.ghost : null, others, T: st.T, sat: S.sat, state: S.state, Tr, tu }, sc);
  $('subEnv').innerHTML = 'The phase envelope: the densities of vapour and liquid that coexist at each temperature, up to the critical point; shaded, the two-phase region. Drag the green line to change <i>T</i>, or click the critical point to go there.';
  legend($('legEnv'), lines);

  drawIsotherm($('cIso'), { iso: S.iso, ghost: ghost ? S.ghostIso : null, env: S.env, state: S.state, pBar: st.p, pr: isoRange(S.iso, S.env, st.p), label: !S.env ? 'gas at every density' : st.T > S.env.crit.T ? 'above the critical point: one phase' : '' }, sc);
  $('subIso').innerHTML = `The isotherm: pressure over density at ${tStr(st.T)}. Shaded, where vapour and liquid coexist at some temperature. Below <i>T</i><sub>c</sub> the isotherm loops; the fluid instead splits at <i>p</i><sup>sat</sup> (green), the densities of the two phases dropped to the axis.`;
  legend($('legIso'), [['model', TOTAL, ''], ghost && ['published fit', C['ink-300'], 'dashed'], S.sat && ['coexistence', NOW, ''], S.state && ['state', STATE, 'ring']]);
}

const f = (v, d) => (v == null || !Number.isFinite(v) ? '–' : v.toFixed(d));
function drawTable() {
  const st = state.s, u = S.sub, eq = t => eqNumber(EQUATIONS, t), P1 = 'A Few Numbers per Substance';
  const row = (l, v, w) => tipRow(l, v, `${w} Published set: ${S.par.label}.`, P1, eq);
  let rows = `<tr><th colspan="2">parameters: ${S.par.label}</th></tr>`;
  rows += row('<i>m</i>', f(u.m, 4), 'Segments per molecule, fitted; need not be whole.') + row('<i>σ</i> / Å', f(u.sigma, 4), 'Segment diameter.') + row('<i>ε</i>/<i>k</i> / K', f(u.eps, 2), 'Depth of the dispersion well between two segments.');
  if (u.kappa > 0) rows += row('<i>κ</i><sup>AB</sup>', f(u.kappa, 6), 'Effective volume of a hydrogen bond.') + row('<i>ε</i><sup>AB</sup>/<i>k</i> / K', f(u.epsAB, 1), 'Energy of a hydrogen bond.') + row('sites', u.scheme, 'Site scheme: 2B one donor and one acceptor, 4C two of each.');
  if (u.Q > 0) rows += row('<i>Q</i> / DÅ', f(u.Q, 4), 'Quadrupole moment.');
  if (u.mu > 0) rows += row('<i>μ</i> / D', f(u.mu, 2), 'Dipole moment.');
  rows += tipRow('<i>M</i> / g mol⁻¹', f(S.par.M, 3), 'Molar mass, to turn number density into mol per litre; the model does not use it otherwise.', null, eq);
  rows += valueRows({ title: 'model', E: S.env, boil: S.env?.boil, sat: S.sat, state: S.state, dhvap: S.dhvap, B: S.B, T: st.T, p: st.p, tu: controls.unit('T'), pu: controls.unit('p'), eq, coex: 'Coexistence' });
  $('readout').innerHTML = rows;
  $('sideNote').innerHTML = 'All values are the model\'s; hover a row for what it is and the equation behind it. The model knows no solid: below the triple point its liquid is still a liquid. Click the unit of <i>T</i> or <i>p</i> for another.';
}

function draw() { drawPanels(); drawTable(); sums(); controls.refresh(); }
function update() { compute(); draw(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const BIND = {
  fm: { label: 'factor on ' + T_('chain', '<i>m</i>'), unit: '', ...lin(0.8, 1.2, 0.01, 2), info: factorInfo('m'), def: 1 },
  fs: { label: 'factor on <i>σ</i>', unit: '', ...lin(0.8, 1.2, 0.01, 2), info: factorInfo('sigma'), def: 1 },
  fe: { label: 'factor on ' + T_('disp', '<i>ε</i>/<i>k</i>'), unit: '', ...lin(0.8, 1.2, 0.01, 2), info: factorInfo('eps'), def: 1 },
  T: { label: '<i>T</i>', unit: 'K', units: T_UNITS, unitStart: 1, ...lin(40, 1500, 1, 0), def: 300 },
  p: { label: '<i>p</i>', unit: 'bar', units: P_UNITS, ...log(0.001, 10000, 3), lo: 0.001, hi: 10000, def: 1 },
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
  sets: S.par.label,
  factors: changed(state.s) ? `<i>m</i> · ${state.s.fm.toFixed(2)} | <i>σ</i> · ${state.s.fs.toFixed(2)} | <i>ε</i> · ${state.s.fe.toFixed(2)}` : 'as published',
  state: `${tStr(state.s.T)}, ${pStr(state.s.p)}`,
}));
/* the published parameter sets of the substance of the case, one button each: the source on hover */
let shownSets = '';
function renderSets() {
  const sub = SUBSTANCES.find(x => x.id === state.s.sub), key = `${sub.id}/${state.s.set}`;
  if (key === shownSets) return;
  shownSets = key;
  $('setHead').innerHTML = `${sub.name}, ${sub.formula}: ${sub.sets.length === 1 ? 'one published set' : `${sub.sets.length} published sets`}`;
  $('setSeg').innerHTML = sub.sets.map(x => `<button type="button" data-v="${x.id}" title="${setTitle(x)}">${x.label}</button>`).join('');
  setSeg($('setSeg'), state.s.set);
}
segClick('setSeg', v => { state.s.set = v; shownSets = ''; update(); });

function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const changedCase = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }),
      `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1}. ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changedCase ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changedCase }), rail.rule,
    rail.fly('sub', rail.btn('subFly', S.par.formula, 'Substance', { text: true }),
      `<div class="fly-title">Substance</div>${SUBSTANCES.map(p => rail.item('sub', p.id, p.name, p.id === state.s.sub)).join('')}`),
  ].join('');
}
function onRail(r, b) { if (r === 'sub') { state.s.sub = b.dataset.v; state.s.set = SUBSTANCES.find(x => x.id === b.dataset.v).sets[0].id; update(); } }

/* panels 2 and 3: drag the green line of T */
let P2 = null, P3 = null;
const setT = T => { const b = BIND.T; state.s.T = clamp(Math.round(T), b.min, b.max); update(); };
const toVal = (pos, a, b, range) => range[0] + clamp((pos - a) / (b - a), 0, 1) * (range[1] - range[0]);
// a click on the critical point sets T there
const crit = (P, cv) => {
  const hover = e => { if (!P()?.crit) return false; const { x, y } = localIn(cv, e); return Math.hypot(x - P().crit.x, y - P().crit.y) < 10; };
  return { hover, down: e => { if (!hover(e)) return false; state.s.T = P().crit.T; update(); return true; } };
};
dragRuler($('cVap'), { ...crit(() => P2, $('cVap')), plotOf: () => P2, rulerXs: () => (P2 ? [P2.X(state.s.T)] : []), onDrag: x => setT(toVal(x, P2.inner.l, P2.inner.r, P2.xRange)) });
dragRuler($('cEnv'), { ...crit(() => P3, $('cEnv')), axis: 'y', plotOf: () => P3, rulerXs: () => (P3 ? [P3.Y(state.s.T)] : []), onDrag: y => setT(toVal(y, P3.inner.b, P3.inner.t, P3.yRange)) });

const page = casePage({
  state, cases: CASES, apply: compute, draw, renderRail, onRail,
  general: GENERAL, equations: EQUATIONS, sources: SOURCES,
});
controls.fill(document);
rowTips($('readout'));
page.start();
