/**
 * PC-SAFT · Pure Substances: the published parameters of argon, nitrogen,
 * carbon dioxide (with and without its quadrupole), water, methanol, acetone and
 * dimethyl ether, and
 * what the model predicts with them: the molecule, the vapour pressure, the
 * phase envelope and an isotherm. Factors on m, σ and ε show what each
 * parameter does. See the comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C } from '../../../../assets/tokens.js';
import { callout } from '../../../../assets/formulas.js';
import { legend } from '../../../../assets/plot.js';
import { valueControls, foldingGroups, setSeg, rail, layout, casePage, segClick, SC, $, lin, clamp, dragRuler, localIn } from '../../../../assets/workbench.js';
import { TERMS, termsOf, molL, bar } from '../fluid.js';
import { SOURCES, SUBSTANCES } from '../parameters.js';
import { drawMolecule, drawVapour, drawEnvelope, drawIsotherm, TERM_COLOR, TOTAL, NOW } from '../draw.js';
import { CASES, solve, changed } from './model.js';
import { READING } from '../equations.js';

initShell({ page: 'demo', views: true });
layout();

const ALL = termsOf(TERMS.length);
/** A part of an equation in the colour of its term, as in every panel. */
const T_ = (t, html) => `<span style="color: ${TERM_COLOR[t]}">${html}</span>`;
/** Temperature is held in K; it can be shown in °C (click the unit of T). */
const T_UNITS = [{ u: 'K', to: v => v, from: v => v }, { u: '°C', to: v => v - 273.15, from: v => v + 273.15 }];
const tStr = T => { const u = controls.unit('T'); return `${u.to(T).toFixed(0)} ${u.u}`; };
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
];

const GENERAL = `<h2>What This Page Shows</h2>
  <p>One model, eight sets of published parameters. Panel 1 is the molecule, panel 2 the vapour pressure, panel 3 where vapour and liquid coexist, panel 4 one isotherm. Carbon dioxide appears twice: fitted with its quadrupole and without.</p>
  <p>The parameters are read from the papers' tables: argon and carbon dioxide without a quadrupole [@gs2001, Table 2, p. 1248], nitrogen and carbon dioxide with one [@gross2005, Table A1, p. 2567], water and methanol [@gs2002, Table 1, p. 5511], acetone and dimethyl ether with their dipoles [@gv2006, Table 2, p. 1200].</p>
  <h2>Using the Plots</h2>
  <p>Pick a substance on the left. The factors on <i>m</i>, <i>σ</i> and <i>ε</i> change the published parameters; the published fit then stays as a dashed line. A case only sets values; hover it for what it shows. Every value here is the model's, not a measurement.</p>`;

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
  $('subMol').innerHTML = `${P.name[0].toUpperCase() + P.name.slice(1)}, ${P.formula}, as published${ghost ? ', times the factors' : ''}.`;
  legend($('legMol'), [
    ['segment', C['ink-500'], 'dot'], ['dispersion', TERM_COLOR.disp, 'dashed'],
    S.sub.kappa > 0 && ['donor site', TERM_COLOR.assoc, 'dot'], S.sub.kappa > 0 && ['acceptor site', TERM_COLOR.assoc, 'ring'],
    S.sub.Q > 0 && ['quadrupole', TERM_COLOR.quad, 'dot'], S.sub.mu > 0 && ['dipole', TERM_COLOR.dip, ''],
  ]);
  const lines = [S.env && ['model', TOTAL, ''], ghost && S.ghost && ['published fit', C['ink-300'], 'dashed'], ['<i>T</i>', NOW, 'dashed']];

  P2 = drawVapour($('cVap'), S.env, ghost ? S.ghost : null, st.T, S.sat, sc, tu);
  $('subVap').innerHTML = 'Vapour pressure up to the critical point, on a log scale: liquid above the curve, vapour below. Drag the green line to change <i>T</i>, or click the critical point to go there.';
  legend($('legVap'), lines);

  const all = [S.env, ghost && S.ghost].filter(Boolean);
  const Tr = [Math.min(st.T, ...all.map(e => e.pts[0].T)) * 0.92, Math.max(st.T, ...all.map(e => e.crit.T)) * 1.16];
  P3 = drawEnvelope($('cEnv'), S.env, ghost ? S.ghost : null, st.T, S.sat, Tr, sc, tu);
  $('subEnv').innerHTML = 'The phase envelope: the densities of vapour and liquid that coexist at each temperature, up to the critical point. Drag the green line to change <i>T</i>, or click the critical point to go there.';
  legend($('legEnv'), lines);

  const top = 2.5 * bar(S.env.crit.p), ps = S.iso.p.map(bar), lo = S.sat ? Math.max(Math.min(...ps), -1.5 * top) : 0;
  drawIsotherm($('cIso'), S.iso, ghost ? S.ghostIso : null, [Math.min(lo, 0), top], sc, !S.env ? 'gas at every density' : st.T > S.env.crit.T ? 'above the critical point: one phase' : '');
  $('subIso').innerHTML = `The isotherm: pressure over density at ${tStr(st.T)}. Below <i>T</i><sub>c</sub> it has a loop; the real fluid instead splits into vapour and liquid at the vapour pressure (green), and the loop inside is dashed.`;
  legend($('legIso'), [['model', TOTAL, ''], ghost && ['published fit', C['ink-300'], 'dashed'], S.sat && ['coexistence', NOW, '']]);
}

const f = (v, d) => (v == null || !Number.isFinite(v) ? '–' : v.toFixed(d));
function drawTable() {
  const st = state.s, E = S.env, s = S.sat, u = S.sub;
  let rows = `<tr><th colspan="2">parameters</th></tr>`;
  rows += `<tr><td><i>m</i></td><td>${f(u.m, 4)}</td></tr><tr><td><i>σ</i> / Å</td><td>${f(u.sigma, 4)}</td></tr><tr><td><i>ε</i>/<i>k</i> / K</td><td>${f(u.eps, 2)}</td></tr>`;
  if (u.kappa > 0) rows += `<tr><td><i>κ</i><sup>AB</sup></td><td>${f(u.kappa, 6)}</td></tr><tr><td><i>ε</i><sup>AB</sup>/<i>k</i> / K</td><td>${f(u.epsAB, 1)}</td></tr>`;
  if (u.Q > 0) rows += `<tr><td><i>Q</i> / DÅ</td><td>${f(u.Q, 2)}</td></tr>`;
  if (u.mu > 0) rows += `<tr><td><i>μ</i> / D</td><td>${f(u.mu, 2)}</td></tr>`;
  rows += `<tr><td><i>M</i> / g mol⁻¹</td><td>${f(S.par.M, 3)}</td></tr>`;
  rows += `<tr><th colspan="2">model</th></tr>`;
  const tu = controls.unit('T'), tv = v => (v == null ? v : tu.to(v));
  rows += `<tr><td><i>T</i><sub>c</sub> / ${tu.u}</td><td>${f(tv(E?.crit.T), 1)}</td></tr>`;
  rows += `<tr><td><i>p</i><sub>c</sub> / bar</td><td>${f(E && bar(E.crit.p), 1)}</td></tr>`;
  rows += `<tr><td><i>ρ</i><sub>c</sub> / mol L⁻¹</td><td>${f(E && molL(E.crit.rho), 2)}</td></tr>`;
  rows += `<tr><td><i>T</i> at 1.013 bar / ${tu.u}</td><td>${f(tv(E?.boil), 1)}</td></tr>`;
  rows += `<tr><th colspan="2">at ${tStr(st.T)}</th></tr>`;
  rows += `<tr><td><i>p</i><sup>sat</sup> / bar</td><td>${s ? (+bar(s.p).toPrecision(4)).toString() : '–'}</td></tr>`;
  rows += `<tr><td>vapour / mol L⁻¹</td><td>${f(s && molL(s.rhoV), 4)}</td></tr>`;
  rows += `<tr><td>liquid / mol L⁻¹</td><td>${f(s && molL(s.rhoL), 2)}</td></tr>`;
  $('readout').innerHTML = rows;
  $('sideNote').innerHTML = 'All values are the model\'s. The model knows no solid: below the triple point its liquid is still a liquid.';
}

function draw() { drawPanels(); drawTable(); sums(); controls.refresh(); }
function update() { compute(); draw(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const BIND = {
  fm: { label: T_('chain', '<i>m</i>') + ' ×', unit: '', ...lin(0.8, 1.2, 0.01, 2), def: 1 },
  fs: { label: '<i>σ</i> ×', unit: '', ...lin(0.8, 1.2, 0.01, 2), def: 1 },
  fe: { label: T_('disp', '<i>ε</i>/<i>k</i>') + ' ×', unit: '', ...lin(0.8, 1.2, 0.01, 2), def: 1 },
  T: { label: '<i>T</i>', unit: 'K', units: T_UNITS, ...lin(40, 900, 1, 0), def: 300 },
};
const controls = valueControls({
  bindOf: key => {
    const b = BIND[key];
    return { ...b, get: () => state.s[key], set: v => { state.s[key] = clamp(v, b.min, b.max); }, caseV: () => caseS()[key], redraw: 'update' };
  },
  update, draw, onUnit: () => draw(),
  after: () => { if (state.s) setSeg($('subSeg'), state.s.sub); },
});
const sums = foldingGroups(() => ({
  substance: S.par.name,
  factors: changed(state.s) ? `<i>m</i> ×${state.s.fm.toFixed(2)} · <i>σ</i> ×${state.s.fs.toFixed(2)} · <i>ε</i> ×${state.s.fe.toFixed(2)}` : 'as published',
  state: tStr(state.s.T),
}));
segClick('subSeg', v => { state.s.sub = v; update(); });

function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const changedCase = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }),
      `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1} · ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changedCase ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changedCase }), rail.rule,
    rail.fly('sub', rail.btn('subFly', S.par.formula, 'Substance', { text: true }),
      `<div class="fly-title">Substance</div>${SUBSTANCES.map(p => rail.item('sub', p.id, p.name, p.id === state.s.sub)).join('')}`),
  ].join('');
}
function onRail(r, b) { if (r === 'sub') { state.s.sub = b.dataset.v; update(); } }

/* panels 2 and 3: drag the green line of T */
let P2 = null, P3 = null;
const setT = T => { const b = BIND.T; state.s.T = clamp(Math.round(T), b.min, b.max); update(); };
const toVal = (pos, a, b, range) => range[0] + clamp((pos - a) / (b - a), 0, 1) * (range[1] - range[0]);
// a click on the critical point sets T there
const crit = (P, cv) => ({
  hover: e => { if (!P()?.crit) return false; const { x, y } = localIn(cv, e); return Math.hypot(x - P().crit.x, y - P().crit.y) < 10; },
  down(e) { if (!this.hover(e)) return false; state.s.T = P().crit.T; update(); return true; },
});
dragRuler($('cVap'), { ...crit(() => P2, $('cVap')), plotOf: () => P2, rulerXs: () => (P2 ? [P2.X(state.s.T)] : []), onDrag: x => setT(toVal(x, P2.inner.l, P2.inner.r, P2.xRange)) });
dragRuler($('cEnv'), { ...crit(() => P3, $('cEnv')), axis: 'y', plotOf: () => P3, rulerXs: () => (P3 ? [P3.Y(state.s.T)] : []), onDrag: y => setT(toVal(y, P3.inner.b, P3.inner.t, P3.yRange)) });

const page = casePage({
  state, cases: CASES, apply: compute, draw, renderRail, onRail,
  general: GENERAL, equations: EQUATIONS, sources: SOURCES,
});
controls.fill(document);
page.start();
