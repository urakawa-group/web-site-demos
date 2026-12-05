/**
 * PC-SAFT · Building the Model: the equation of state put together one term at
 * a time, from the ideal gas to hard spheres, chains, dispersion, hydrogen
 * bonds and a quadrupole, with what each term does to the molecule, to the
 * pair potential, to the Helmholtz energy and to the phase envelope. See the
 * comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { callout, frac, sum } from '../../../../assets/formulas.js';
import { legend } from '../../../../assets/plot.js';
import { valueControls, foldingGroups, setSeg, rail, layout, casePage, segClick, SC, $, lin, clamp, tooltip, dragRuler } from '../../../../assets/workbench.js';
import { TERMS, TERM_NAME, NEEDS, switchTerm, modelName, molL, bar } from '../fluid.js';
import { SOURCES } from '../parameters.js';
import { drawMolecule, drawPotential, drawTerms, drawEnvelope, drawIsotherm, TERM_COLOR, TOTAL, NOW } from '../draw.js';
import { helmholtz } from '../pcsaft.js';
import { CASES, solve } from './model.js';
import { READING } from '../equations.js';

initShell({ page: 'demo', views: true });
layout();

const DISPLAY_ONLY = ['view3', 'view4'];
const EQUATIONS = [
  callout({
    title: 'The Residual Helmholtz Energy', panel: 3,
    math: '<i>ã</i><sup>res</sup> = <i>ã</i><sup>hc</sup> + <i>ã</i><sup>disp</sup> + <i>ã</i><sup>assoc</sup> + <i>ã</i><sup>QQ</sup>',
    text: 'Everything the ideal gas does not describe, in units of <i>kT</i> per molecule, as a sum of terms that each stand for one kind of interaction. PC-SAFT has the first two [@gs2001, Eq. A.3, p. 1256]; hydrogen bonds [@gs2002] and the quadrupole [@gross2005, Eq. A4, p. 2567] are added to it. Panel 3 draws every term over density.',
    symbols: [['<i>ã</i>', 'Helmholtz energy over <i>NkT</i>'], ['hc, disp, assoc, QQ', 'hard chain, dispersion, association, quadrupole']],
  }),
  callout({
    title: 'The Segment and Its Diameter', panel: 2,
    math: `<i>u</i>(<i>r</i>) = ∞, 3<i>ε</i>, −<i>ε</i>, 0 &emsp; for <i>r</i> &lt; <i>σ</i> − <i>s</i><sub>1</sub>, &lt; <i>σ</i>, &lt; <i>λσ</i>, beyond; &emsp; <i>d</i>(<i>T</i>) = <i>σ</i> [1 − 0.12 exp(−3<i>ε</i>/<i>kT</i>)]`,
    text: 'Two segments repel softly within <i>s</i><sub>1</sub> = 0.12<i>σ</i> of contact and attract in a well of depth <i>ε</i> [@gs2001, Eq. 1, p. 1245]. The soft step is replaced by a hard sphere of diameter <i>d</i>, smaller the hotter the fluid [@gs2001, Eq. 3, p. 1245]. The width <i>λ</i> of the well is not a parameter: the dispersion term was fitted to real fluids instead.',
    symbols: [['<i>σ</i>', 'segment diameter'], ['<i>ε</i>', 'depth of the well, given as <i>ε</i>/<i>k</i> in K'], ['<i>d</i>', 'the temperature-dependent hard-sphere diameter']],
  }),
  callout({
    title: 'Hard Chains', panel: 3,
    math: `<i>ã</i><sup>hc</sup> = <i>m</i> <i>ã</i><sup>hs</sup> − (<i>m</i> − 1) ln <i>g</i><sup>hs</sup>(<i>d</i>)`,
    text: '<i>m</i> hard spheres per molecule, minus what the bonds between them take away: one bond fewer than segments, each weighted by the contact value of the hard-sphere pair correlation [@gs2001, Eq. A.4, p. 1256]. <i>m</i> is a fitted number, not a count of atoms, and need not be whole.',
    symbols: [['<i>ã</i><sup>hs</sup>', 'hard-sphere Helmholtz energy per segment (Eq. A.6)'], ['<i>g</i><sup>hs</sup>(<i>d</i>)', 'pair correlation of the hard spheres at contact (Eq. A.7)']],
  }),
  callout({
    title: 'Dispersion', panel: 3,
    math: `<i>ã</i><sup>disp</sup> = −2π<i>ρ</i> <i>I</i><sub>1</sub> <i>m</i>²${frac('<i>ε</i>', '<i>kT</i>')}<i>σ</i>³ − π<i>ρ</i> <i>m</i> <i>C</i><sub>1</sub> <i>I</i><sub>2</sub> <i>m</i>²${frac('<i>ε</i>²', '(<i>kT</i>)²')}<i>σ</i>³`,
    text: 'Second-order perturbation theory around the hard chain. The two integrals <i>I</i><sub>1</sub>, <i>I</i><sub>2</sub> are power series in the packing fraction with universal constants, adjusted to real substances [@gs2001, Eq. A.10, p. 1256; Table 1, p. 1247]. It is the only attraction in PC-SAFT itself, and the term that makes a liquid.',
    symbols: [['<i>ρ</i>', 'number density of molecules'], ['<i>I</i><sub>1</sub>, <i>I</i><sub>2</sub>', 'the integrals, Eqs. A.16 and A.17'], ['<i>C</i><sub>1</sub>', 'compressibility of the hard chain, Eq. A.11']],
  }),
  callout({
    title: 'Association', panel: 3,
    math: `<i>ã</i><sup>assoc</sup> = ${sum('<i>A</i>', '')} (ln <i>X</i><sup><i>A</i></sup> − ${frac('<i>X</i><sup><i>A</i></sup>', '2')}) + ${frac('<i>M</i>', '2')}, &emsp; <i>X</i><sup><i>A</i></sup> = [1 + <i>ρ</i> ${sum('<i>B</i>', '')} <i>X</i><sup><i>B</i></sup> Δ<sup><i>AB</i></sup>]<sup>−1</sup>, &emsp; Δ<sup><i>AB</i></sup> = <i>σ</i>³ <i>g</i><sup>hs</sup>(<i>d</i>) <i>κ</i><sup><i>AB</i></sup> [exp(<i>ε</i><sup><i>AB</i></sup>/<i>kT</i>) − 1]`,
    text: 'Wertheim\'s theory for sites that bond one to one, in the form of SAFT [@chapman, Eqs. 2, 3 and 6, pp. 32–33], with <i>σ</i>³ in place of <i>d</i>³ as in PC-SAFT. Methanol and water get one donor and one acceptor, the 2B scheme [@gs2002, p. 5511]. <i>X</i> is the share of sites not bonded.',
    symbols: [['<i>M</i>', 'sites per molecule, here 2'], ['<i>κ</i><sup><i>AB</i></sup>, <i>ε</i><sup><i>AB</i></sup>', 'volume and energy of one bond']],
  }),
  callout({
    title: 'The Quadrupole', panel: 3,
    math: `<i>ã</i><sup>QQ</sup> = ${frac('<i>ã</i><sub>2</sub>', '1 − <i>ã</i><sub>3</sub>/<i>ã</i><sub>2</sub>')}, &emsp; <i>Q</i>*² = ${frac('<i>Q</i>²', '<i>m ε σ</i>⁵')}`,
    text: 'A third-order perturbation theory summed by a Padé approximation; <i>ã</i><sub>2</sub> and <i>ã</i><sub>3</sub> carry the reduced moment to the fourth and sixth power, with integrals fitted to simulations of two-centre Lennard-Jones molecules [@gross2005, Eqs. 8–10, p. 2559; Table 2, p. 2561; Eq. A14, p. 2568]. <i>Q</i> is not fitted: CO₂ and N₂ keep their measured moments.',
    symbols: [['<i>Q</i>', 'quadrupole moment, in DÅ'], ['<i>ã</i><sub>2</sub>, <i>ã</i><sub>3</sub>', 'second- and third-order terms']],
  }),
  callout({
    title: 'Pressure and Coexistence', panel: 4,
    math: `<i>Z</i> = 1 + <i>ρ</i> ${frac('∂<i>ã</i><sup>res</sup>', '∂<i>ρ</i>')}, &emsp; <i>p</i> = <i>Z k T ρ</i>; &emsp; <i>p</i><sup>V</sup> = <i>p</i><sup>L</sup>, ln <i>φ</i><sup>V</sup> = ln <i>φ</i><sup>L</sup>, &emsp; ln <i>φ</i> = <i>ã</i><sup>res</sup> + <i>Z</i> − 1 − ln <i>Z</i>`,
    text: 'Pressure is the slope of the Helmholtz energy over density [@gs2001, Eqs. A.22 and A.23, p. 1257]. Vapour and liquid coexist where both have the same pressure and the same fugacity [@gs2001, Eqs. A.32 and A.33, p. 1258]. The critical point is where the isotherm\'s loop has shrunk to a point of zero slope.',
    symbols: [['<i>Z</i>', 'compressibility factor'], ['<i>φ</i>', 'fugacity coefficient']],
  }),
  READING(4),
];

const GENERAL = `<h2>What This Page Shows</h2>
  <p>PC-SAFT describes a molecule as a chain of spheres and adds up what those spheres do to each other: they cannot overlap, they are bonded, they attract, and some form hydrogen bonds or carry a quadrupole. Each of these is one term of the Helmholtz energy [@gs2001], and every property follows from their sum. This page adds the terms one at a time.</p>
  <p>Panel 1 is the molecule as the model sees it. Panel 2 is the potential between two segments and the diameter the hard-sphere term uses. Panel 3 draws every term over density, the newest one thick. Panel 4 is what the model then predicts: the phase envelope, or one isotherm, with the step before as a dashed line.</p>
  <h2>Using the Plots</h2>
  <p>Switch the terms on and off, change the molecule and the temperature on the left; a term takes what it needs along, and the i beside it says what it does. Drag the green line of the envelope to change the temperature. A case only sets values; hover it for what it shows. The Pure Substances page uses the same model with published parameters.</p>`;

/** What each term does, for its "i": the parameters it uses and what it needs. */
const TERM_INFO = {
  hs: ['Hard Spheres', 'Repulsion. Each segment is a hard sphere of diameter <i>d</i>(<i>T</i>), and spheres cannot overlap: the pressure climbs steeply as they fill space. On its own the <i>m</i> segments are free spheres.', 'uses <i>m</i>, <i>σ</i>, and <i>ε</i>/<i>k</i> through <i>d</i>(<i>T</i>)'],
  chain: ['Chain', 'The <i>m</i> segments bonded into one molecule. A chain has fewer free particles than loose spheres, so the pressure is lower.', 'uses <i>m</i> and <i>d</i>(<i>T</i>)'],
  disp: ['Dispersion', 'Attraction between segments, a well of depth <i>ε</i>, as a perturbation around the hard chain. The term that makes a liquid.', 'uses <i>m</i>, <i>σ</i>, <i>ε</i>/<i>k</i>'],
  assoc: ['Association', 'Hydrogen bonds between a donor and an acceptor site on each molecule (2B). A bond forms only where two sites meet, so its share depends on density and temperature.', 'uses <i>κ</i><sup>AB</sup>, <i>ε</i><sup>AB</sup>/<i>k</i>'],
  quad: ['Quadrupole', 'The electrostatic attraction between molecules with a quadrupole moment, such as CO₂ and N₂. <i>Q</i> is measured, not fitted.', 'uses |<i>Q</i>|'],
};
const NEEDED_BY = Object.fromEntries(TERMS.map(t => [t, TERMS.filter(u => NEEDS[u].includes(t))]));
const names = ts => ts.map(t => TERM_NAME[t]).join(', ');
function termTip(t) {
  const [title, what, uses] = TERM_INFO[t];
  const needs = NEEDS[t].length ? `Needs ${names(NEEDS[t])}: switched on with it.` : 'Needs nothing below it.';
  const by = NEEDED_BY[t].length ? ` Switched off, it takes ${names(NEEDED_BY[t])} with it.` : '';
  return `<div class="tip-title">${title}</div><p>${what}</p><p class="tip-hint">${uses}. ${needs}${by}</p>`;
}
const MODEL_TIP = `<div class="tip-title">The Model, Term by Term</div><p>The residual Helmholtz energy is a sum of terms, one for each thing the segments do. With all off, the fluid is an ideal gas. Each term builds on the ones above it: hard spheres, then the chain, then dispersion (PC-SAFT itself), and on top of that hydrogen bonds or a quadrupole.</p><p class="tip-hint">Panel 3 draws every term that is on; panel 4 dashes the model without the newest one.</p>`;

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
const termLegend = (terms, what) => [
  ...TERMS.filter(t => terms[t]).map(t => [TERM_NAME[t], TERM_COLOR[t], '']),
  TERMS.some(t => terms[t]) && [what === 'Z' ? '<i>Z</i>' : 'total', TOTAL, 'dashed'],
  S.sat && ['coexisting at <i>T</i>', NOW, 'dashed'],
];
function drawPanels() {
  const st = state.s, sc = SC(), T = S.terms;
  drawMolecule($('cMol'), S.sub, S.terms, sc);
  $('subMol').innerHTML = `${modelName(T)}: ${!T.hs ? 'points, no size, no forces' : !T.chain ? '<i>m</i> spheres, not bonded' : 'one chain of <i>m</i> segments'}.`;
  legend($('legMol'), [
    ['segment', C['ink-500'], 'dot'],
    S.terms.disp && ['dispersion', TERM_COLOR.disp, 'dashed'],
    S.terms.assoc && S.sub.kappa > 0 && ['donor site', C['data-b'], 'dot'], S.terms.assoc && S.sub.kappa > 0 && ['acceptor site', C['data-a'], 'dot'],
    S.terms.quad && S.sub.Q > 0 && ['quadrupole', TERM_COLOR.quad, 'dot'],
  ]);

  drawPotential($('cPot'), S.sub, st.T, S.terms, sc);
  $('subPot').innerHTML = `Two segments at distance <i>r</i>, at ${st.T.toFixed(0)} K: grey where the segment is, blue where it attracts. The hard-sphere term uses the diameter <i>d</i>(<i>T</i>).`;
  legend($('legPot'), [['<i>u</i>(<i>r</i>)', TOTAL, ''], S.terms.disp && ['well', TERM_COLOR.disp, ''], ['<i>d</i>(<i>T</i>)', NOW, 'dashed']]);

  const marks = S.sat ? [S.sat.etaV, S.sat.etaL] : [];
  drawTerms($('cTerms'), S.con, S.terms, st.view3, S.newest, marks, sc);
  $('subTerms').innerHTML = `${st.view3 === 'Z' ? 'Each term\'s share of <i>Z</i>' : 'Each term of <i>ã</i>'} over density at ${st.T.toFixed(0)} K.`;
  legend($('legTerms'), termLegend(S.terms, st.view3));

  const before = S.newest === 'hs' ? 'ideal gas' : `without ${TERM_NAME[S.newest]}`;
  P4 = null;
  if (st.view4 === 'isotherm') {
    const ps = S.iso.p.map(bar), top = S.env ? 2.5 * bar(S.env.crit.p) : Math.max(...ps.filter((_, i) => S.iso.rho[i] > 0)) * 0.3;
    const lo = S.sat ? Math.max(Math.min(...ps), -1.5 * top) : 0;
    drawIsotherm($('cPhase'), S.iso, S.ghostIso, [Math.min(lo, 0), top], sc, !S.env ? 'gas at every density' : st.T > S.env.crit.T ? 'above the critical point: one phase' : '');
    $('subPhase').innerHTML = `The isotherm: pressure over density at one temperature, ${st.T.toFixed(0)} K. Below <i>T</i><sub>c</sub> it has a loop; the real fluid instead splits into vapour and liquid at the vapour pressure (green), and the loop inside is dashed.`;
    legend($('legPhase'), [['model', TOTAL, ''], S.ghostIso && [before, C['ink-300'], 'dashed'], S.sat && ['coexistence', NOW, '']]);
  } else {
    const Ts = [S.env, S.ghost].filter(Boolean).map(e => e.crit.T), top = Math.max(st.T, ...Ts, 100) * 1.18;
    const Tr = [Math.min(st.T, ...[S.env, S.ghost].filter(Boolean).map(e => e.pts[0].T)) * 0.9, top];
    P4 = drawEnvelope($('cPhase'), S.env, S.ghost, st.T, S.sat, Tr, sc);
    $('subPhase').innerHTML = S.env ? 'The phase envelope: the densities of vapour and liquid that coexist at each temperature, up to the critical point (dot). Drag the green line to change <i>T</i>.' : 'No liquid: nothing holds the molecules together. Drag the green line to change <i>T</i>.';
    legend($('legPhase'), [S.env && ['model', TOTAL, ''], S.ghost && [before, C['ink-300'], 'dashed'], ['<i>T</i>', NOW, 'dashed']]);
  }
}

const f = (v, d) => (v == null || !Number.isFinite(v) ? '–' : v.toFixed(d));
function drawTable() {
  const st = state.s, E = S.env, s = S.sat, terms = S.terms;
  let rows = `<tr><th colspan="2">model: ${modelName(terms)}</th></tr>`;
  rows += `<tr><td><i>T</i><sub>c</sub> / K</td><td>${f(E?.crit.T, 1)}</td></tr>`;
  rows += `<tr><td><i>p</i><sub>c</sub> / bar</td><td>${f(E && bar(E.crit.p), 1)}</td></tr>`;
  rows += `<tr><td><i>ρ</i><sub>c</sub> / mol L⁻¹</td><td>${f(E && molL(E.crit.rho), 2)}</td></tr>`;
  rows += `<tr><td><i>T</i> at 1.013 bar / K</td><td>${f(S.boil, 1)}</td></tr>`;
  rows += `<tr><th colspan="2">at ${st.T.toFixed(0)} K</th></tr>`;
  rows += `<tr><td><i>p</i><sup>sat</sup> / bar</td><td>${s ? (+bar(s.p).toPrecision(4)).toString() : '–'}</td></tr>`;
  rows += `<tr><td>vapour / mol L⁻¹</td><td>${f(s && molL(s.rhoV), 4)}</td></tr>`;
  rows += `<tr><td>liquid / mol L⁻¹</td><td>${f(s && molL(s.rhoL), 2)}</td></tr>`;
  if (terms.assoc && S.sub.kappa > 0 && s) rows += `<tr><td>free sites, L / V</td><td>${(100 * S.X.L).toFixed(0)} % / ${(100 * S.X.V).toFixed(0)} %</td></tr>`;
  $('readout').innerHTML = rows;
  $('sideNote').innerHTML = 'All values are the model\'s, for the parameters on the left. The model knows no solid: below the triple point its liquid is still a liquid.';
}

function draw() { drawPanels(); drawTable(); sums(); controls.refresh(); }
function update() { compute(); free(); draw(); page.markChanged(); }
/** The share of sites not bonded in the coexisting phases, for the table. */
function free() {
  const s = S.sat;
  S.X = s ? { V: helmholtz(S.sub, state.s.T, s.rhoV, S.terms).X, L: helmholtz(S.sub, state.s.T, s.rhoL, S.terms).X } : null;
}

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const BIND = {
  m: { label: '<i>m</i>, segments', unit: '', ...lin(0.8, 6, 0.01, 3), def: 1.5 },
  sigma: { label: '<i>σ</i>', unit: 'Å', ...lin(2.5, 4.5, 0.01, 3), def: 3.5 },
  eps: { label: '<i>ε</i>/<i>k</i>', unit: 'K', ...lin(50, 500, 1, 1), def: 200 },
  kappa: { label: '<i>κ</i><sup>AB</sup>', unit: '', ...lin(0, 0.1, 0.001, 4), def: 0.035 },
  epsAB: { label: '<i>ε</i><sup>AB</sup>/<i>k</i>', unit: 'K', ...lin(0, 4000, 10, 0), def: 2500 },
  Q: { label: '|<i>Q</i>|', unit: 'DÅ', ...lin(0, 8, 0.01, 2), def: 0 },
  T: { label: '<i>T</i>', unit: 'K', ...lin(50, 900, 1, 0), def: 300 },
};
const controls = valueControls({
  bindOf: key => {
    const b = BIND[key];
    const st = () => state.s, off = () => (key === 'kappa' || key === 'epsAB' ? !st().assoc : key === 'Q' ? !st().quad : key === 'T' ? false : !st().hs);
    return { ...b, get: () => state.s[key], set: v => { state.s[key] = clamp(v, b.min, b.max); }, caseV: () => caseS()[key], off, redraw: 'update' };
  },
  update, draw,
  after: () => { if (!state.s) return; markTerms(); setSeg($('view3'), state.s.view3); setSeg($('view4'), state.s.view4); },
});
const sums = foldingGroups(() => ({
  model: modelName(S.terms),
  molecule: `<i>m</i> ${state.s.m.toFixed(2)} · <i>σ</i> ${state.s.sigma.toFixed(2)} Å · <i>ε</i>/<i>k</i> ${state.s.eps.toFixed(0)} K`,
  state: `${state.s.T.toFixed(0)} K`,
}));

/* the terms: one switch each, with its colour and an "i" */
$('termList').innerHTML = TERMS.map(t => `<label class="term-row" data-t="${t}"><span class="switch"><input type="checkbox" data-t="${t}"><span></span></span><span class="term-sw" style="--c: ${TERM_COLOR[t]}"></span><span class="term-name">${TERM_NAME[t]}</span><button type="button" class="term-i" data-tip="${t}" aria-label="about ${TERM_NAME[t]}">i</button></label>`).join('');
function markTerms() {
  for (const row of $('termList').children) { const on = !!state.s[row.dataset.t]; row.classList.toggle('on', on); row.querySelector('input').checked = on; }
}
$('termList').addEventListener('change', e => { const t = e.target.dataset.t; if (t) { switchTerm(state.s, t, e.target.checked); update(); } });
$('termList').addEventListener('click', e => { if (e.target.closest('.term-i')) e.preventDefault(); });   // the "i" informs, it does not switch
const tipOn = (el, html) => {
  el.addEventListener('mouseenter', e => tooltip.show(html(), e.clientX, e.clientY));
  el.addEventListener('mousemove', e => tooltip.show(html(), e.clientX, e.clientY));
  el.addEventListener('mouseleave', () => tooltip.hide());
};
for (const b of $('termList').querySelectorAll('.term-i')) tipOn(b, () => termTip(b.dataset.tip));
tipOn($('modelInfo'), () => MODEL_TIP);
segClick('view3', v => { state.s.view3 = v; draw(); });
segClick('view4', v => { state.s.view4 = v; draw(); });

function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const changed = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }),
      `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1} · ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changed ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changed }), rail.rule,
    rail.fly('term', rail.btn('termFly', String(TERMS.filter(t => state.s[t]).length), 'Terms on', { text: true }),
      `<div class="fly-title">Terms</div>${TERMS.map(t => rail.item('term', t, `${state.s[t] ? '✓' : '·'} ${TERM_NAME[t]}`, state.s[t])).join('')}`),
  ].join('');
}
function onRail(r, b) { if (r === 'term') { const t = b.dataset.v; switchTerm(state.s, t, !state.s[t]); update(); } }

function apply() { compute(); free(); }

/* panel 4, envelope: drag the green line to change T */
let P4 = null;
dragRuler($('cPhase'), {
  axis: 'y', plotOf: () => P4, rulerXs: () => (P4 ? [P4.Y(state.s.T)] : []),
  onDrag: y => {
    const { inner } = P4, frac = (inner.b - clamp(y, inner.t, inner.b)) / (inner.b - inner.t), [lo, hi] = P4.yRange;
    const b = BIND.T; state.s.T = clamp(Math.round(lo + frac * (hi - lo)), b.min, b.max); update();
  },
});
const page = casePage({
  state, cases: CASES, displayOnly: DISPLAY_ONLY, apply, draw, renderRail, onRail,
  general: GENERAL, equations: EQUATIONS, sources: SOURCES,
});
controls.fill(document);
page.start();
