/**
 * PC-SAFT · Interfaces: the planar interface between vapour and liquid of a
 * pure substance from the density functional of Sauer and Gross 2017. The
 * functional runs in a worker (worker.js), one temperature at a time: first
 * the temperature set on the left, then those of panels 3 and 4. See the
 * comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C } from '../../../../assets/tokens.js';
import { callout, frac, eqNumber } from '../../../../assets/formulas.js';
import { legend } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, rail, layout, casePage, segClick, SC, $, lin, clamp, dragRuler } from '../../../../assets/workbench.js';
import { molL, bar } from '../fluid.js';
import { SOURCES, SUBSTANCES, setTitle } from '../parameters.js';
import { TERM_COLOR, TOTAL, NOW } from '../draw.js';
import { T_UNITS, tipRow, num, tStr as tText } from '../values.js';
import { T_ } from '../equations.js';
import { CASES, moleculeOf, criticalT, curveTs } from './model.js';
import { drawDensity, drawOmega, drawProfiles, drawGamma, drawWaiting } from './plots.js';

initShell({ page: 'demo', views: true });
layout();

const tStr = T => tText(T, controls.unit('T'));
const S_ = (s, i) => `${s}<sub>${i}</sub>`;

const EQUATIONS = [
  callout({
    title: 'Grand Potential and Surface Tension', panel: [2, 4],
    math: `Ω[<i>ρ</i>] = <i>F</i>[<i>ρ</i>] + ∫ <i>ρ</i>(<b>r</b>) (<i>V</i><sup>ext</sup> − <i>μ</i>) d<b>r</b>, &emsp; <i>γ</i> = ∫ (<i>f</i>[<i>ρ</i>(<i>z</i>)] − <i>μ ρ</i>(<i>z</i>) + <i>p</i>) d<i>z</i>`,
    text: 'An inhomogeneous fluid at given <i>T</i> and <i>μ</i> takes the density profile that makes its grand potential smallest [@sauer2017, Eq. 1, p. 4121]. Across a flat interface the grand potential density <i>ω</i> = <i>f</i> − <i>μρ</i> rises above −<i>p</i>, its value in both bulk phases; the area of that rise is the surface tension [@sauer2017, Eq. 8, p. 4121], panel 2.',
    symbols: [['<i>F</i>, <i>f</i>', 'Helmholtz energy and its density'], ['<i>μ</i>', 'chemical potential, the same in vapour and liquid'], ['<i>γ</i>', 'surface tension']],
  }),
  callout({
    title: 'The Density Profile', panel: 1,
    math: `<i>ρ</i>(<i>z</i>) = <i>ρ</i><sup>b</sup> exp[${frac('<i>μ</i><sup>res,b</sup>', '<i>kT</i>')} − ${frac('1', '<i>kT</i>')} ${frac('δ<i>F</i><sup>res</sup>', 'δ<i>ρ</i>(<i>z</i>)')}]`,
    text: 'Setting the derivative of the grand potential to zero gives the profile [@sauer2017, Eq. 4, p. 4121]. The residual functional holds the ideal-gas part of the chain term, (<i>m</i> − 1) <i>ρ</i>(ln <i>ρ</i> − 1) [@sauer2017, Eq. 14, p. 4122]; moved to the left, the page solves <i>m</i> ln <i>ρ</i>(<i>z</i>) = <i>m</i> ln <i>ρ</i><sup>b</sup> − (<i>c</i>(<i>z</i>) − <i>c</i><sup>b</sup>), with <i>c</i> the derivative of the rest, by Picard steps with Anderson mixing from a tanh between the two bulk densities.',
    symbols: [['b', 'bulk, vapour or liquid at coexistence'], ['<i>c</i>', 'δ<i>F</i><sup>res</sup>/δ<i>ρ</i> without the ideal part of the chain']],
  }),
  callout({
    title: 'The Functional',
    math: `<i>F</i><sup>res</sup> = ${T_('hs', '<i>F</i><sup>hs</sup>')} + ${T_('chain', '<i>F</i><sup>hc</sup>')} + ${T_('disp', '<i>F</i><sup>disp</sup>')} + ${T_('assoc', '<i>F</i><sup>assoc</sup>')}`,
    text: 'The same terms as the equation of state [@sauer2017, Eq. 13, p. 4122], each written for a density that varies in space. Hard spheres by fundamental measure theory in its White Bear form, whose bulk limit is the hard-sphere term of PC-SAFT [@sauer2017, p. 4122]. The chain by the functional of Tripathi and Chapman, written for the ideal gas of whole molecules [@sauer2017, Eq. 14, p. 4122]. In a uniform fluid every term returns the bulk PC-SAFT.',
    symbols: [['hs, hc', 'hard spheres, hard chain']],
  }),
  callout({
    title: 'Dispersion at a Weighted Density',
    math: `${S_('<i>ρ̄</i>', '')}(<b>r</b>) = ${frac('3', '4π<i>ψ</i>³<i>d</i>³')} ∫ <i>ρ</i>(<b>r</b>′) Θ(<i>ψd</i> − |<b>r</b> − <b>r</b>′|) d<b>r</b>′, &emsp; ${frac('<i>F</i><sup>disp</sup>', '<i>kT</i>')} = ∫ <i>ρ̄</i> <i>ã</i><sup>disp</sup>(<i>ρ̄</i>) d<b>r</b>`,
    text: 'Dispersion reaches further than the segment, so the bulk term is taken at the density averaged over a sphere of radius <i>ψd</i> [@sauer2017, Eqs. 17 and 18, p. 4123]. <i>ψ</i> = 1.3862 was adjusted once, to surface tensions of n-alkanes, and is the same for every substance [@sauer2017, p. 4124]. The polar terms use the same averaged density [@sauer2017, Eq. 35, p. 4124].',
    symbols: [['<i>ψ</i>', 'range of the averaging, in segment diameters'], ['Θ', 'step function']],
  }),
  callout({
    title: 'Association at the Interface',
    math: `<i>Δ</i> = <i>σ</i>³ <i>κ</i><sup>AB</sup> [exp(<i>ε</i><sup>AB</sup>/<i>kT</i>) − 1] <i>g</i><sup>hs</sup>(<i>n</i><sub><i>α</i></sub>), &emsp; <i>ξ</i> = 1 − ${frac('<b>n</b><sub>V2</sub> · <b>n</b><sub>V2</sub>', `${S_('<i>n</i>', '2')}²`)}`,
    text: 'Hydrogen bonds after Yu and Wu: the site densities and the contact value of the hard spheres come from the weighted densities of the fundamental measure theory, with <i>ξ</i> for how uneven the density is around a point [@sauer2017, Eqs. 30 to 34, p. 4124]. The fraction <i>X</i> of non-bonded sites then follows from the mass action at every <i>z</i>.',
    symbols: [['<i>n</i><sub><i>α</i></sub>', 'weighted densities of the fundamental measure theory'], ['<i>X</i>', 'fraction of non-bonded sites']],
  }),
];

const GENERAL = `<h2>What This Page Shows</h2>
  <p>A flat interface between a vapour and its liquid at the vapour pressure. Panel 1 is the density across it, panel 2 the grand potential density whose area is the surface tension, panel 3 the profile at other temperatures, panel 4 the surface tension over temperature.</p>
  <p>The density functional is the one of Sauer and Gross [@sauer2017, Eq. 13, p. 4122]. It takes the published PC-SAFT parameters of the bulk and one universal constant, <i>ψ</i> [@sauer2017, p. 4124]; nothing is fitted to an interface. The page solves it on a grid of 0.1 Å.</p>
  <h2>Using the Plots</h2>
  <p>Pick a substance by its case, and a parameter set on the left. Move <i>T</i> on the left or drag it in panel 4. Each temperature takes the density functional about a second; panels 3 and 4 fill in while you look.</p>`;


/* ---------------------------------------------------------------------------
   Engine: the worker and its queue, the temperature on the left first
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null };
const results = new Map();   // key → describe() result, or null
let queue = [], busy = null;
const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
const keyOf = (s, T) => JSON.stringify([s.sub, s.set, +T.toFixed(3)]);
worker.onmessage = ({ data: { key, at } }) => { results.set(key, at); busy = null; pump(); draw(); };
function pump() {
  if (busy || !queue.length) return;
  const job = queue.shift();
  if (results.has(job.key)) { pump(); return; }
  busy = job.key;
  worker.postMessage(job);
}
let S = null;
function compute() {
  const s = state.s, { sub, par } = moleculeOf(s), Tc = criticalT(s);
  const curve = curveTs(Tc).map(T => ({ T, key: keyOf(s, T) }));
  const key = keyOf(s, s.T);
  S = { sub, par, Tc, key, curve };
  // the temperature on the left first, then panels 3 and 4; jobs of another substance are dropped
  const jobs = [{ key, sub, T: s.T, Tc }, ...curve.map(c => ({ key: c.key, sub, T: c.T, Tc }))].filter(j => !results.has(j.key) && j.key !== busy);
  queue = jobs;
  pump();
}
const atNow = () => results.get(S.key);

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
let P4 = null;
function drawPanels() {
  const st = state.s, sc = SC(), at = atNow(), tu = controls.unit('T'), above = S.Tc && st.T >= S.Tc;
  const curve = S.curve.map(c => ({ T: c.T, at: results.get(c.key) }));
  const wait = above ? `above the critical point, ${tStr(S.Tc)}: no interface` : 'computing …';
  if (at) drawDensity($('cRho'), { at }, sc); else drawWaiting($('cRho'), wait, sc, 'z / Å', 'ρ / mol L⁻¹');
  $('subRho').innerHTML = `The density from vapour to liquid at ${tStr(st.T)}, centred on the equimolar surface, where a sharp step would hold the same amount.${S.sub.kappa > 0 ? ' Dashed, the fraction of sites not hydrogen-bonded, on the right axis.' : ''}`;
  legend($('legRho'), [['<i>ρ</i>(<i>z</i>)', TOTAL, ''], ['bulk', C['ink-300'], 'dashed'], S.sub.kappa > 0 && ['<i>X</i>, non-bonded sites', TERM_COLOR.assoc, 'dashed']]);
  if (at) drawOmega($('cOm'), { at }, sc); else drawWaiting($('cOm'), wait, sc, 'z / Å', 'ω + p / MPa');
  $('subOm').innerHTML = 'The grand potential density above its bulk value −<i>p</i>: zero in vapour and liquid, positive in between. The shaded area is the surface tension.';
  legend($('legOm'), [['<i>ω</i> + <i>p</i>', TOTAL, ''], ['area = <i>γ</i>', NOW, '']]);
  drawProfiles($('cProf'), { curve, at }, sc);
  $('subProf').innerHTML = 'The profiles of panel 4, scaled from vapour to liquid: the closer to the critical point, the paler and the wider. Green, the profile at <i>T</i>.';
  legend($('legProf'), [['from 0.5 <i>T</i><sub>c</sub> to 0.98 <i>T</i><sub>c</sub>', C['ink-500'], ''], ['at <i>T</i>', NOW, '']]);
  P4 = drawGamma($('cGam'), { curve, Tc: S.Tc, T: st.T, at, tu }, sc);
  $('subGam').innerHTML = `The surface tension from half the critical temperature to the critical point, ${tStr(S.Tc)}, where vapour and liquid become the same and the tension vanishes. Drag <i>T</i>.`;
  legend($('legGam'), [['<i>γ</i>(<i>T</i>)', TOTAL, ''], ['at <i>T</i>', NOW, '']]);
}

const f = (v, d) => (v == null || !Number.isFinite(v) ? '–' : v.toFixed(d));
const sig = v => (v == null || !Number.isFinite(v) ? '–' : num(v));
function drawTable() {
  const st = state.s, at = atNow(), tu = controls.unit('T'), eq = t => eqNumber(EQUATIONS, t), row = (l, v, w, b) => tipRow(l, v, w, b, eq);
  const GP = 'Grand Potential and Surface Tension', DP = 'The Density Profile', u = S.sub;
  let r = `<tr><th colspan="2">parameters: ${S.par.label}</th></tr>`;
  r += row('<i>m</i> · <i>σ</i> / Å', `${f(u.m, 4)} · ${f(u.sigma, 4)}`, 'Segments per molecule and their diameter, as published.', 'The Functional');
  r += row('<i>ε</i>/<i>k</i> / K', f(u.eps, 2), 'Well depth, as published.', 'Dispersion at a Weighted Density');
  if (u.kappa > 0) r += row('<i>κ</i><sup>AB</sup> · <i>ε</i><sup>AB</sup>/<i>k</i>', `${f(u.kappa, 4)} · ${f(u.epsAB, 0)}`, `Hydrogen bond volume and energy, ${u.scheme ?? '2B'}.`, 'Association at the Interface');
  r += `<tr><th colspan="2">interface at ${tStr(st.T)}</th></tr>`;
  r += row(`<i>T</i><sub>c</sub> / ${tu.u}`, sig(S.Tc && tu.to(S.Tc)), 'The model\'s critical temperature: above it there is no interface.', null);
  r += row('<i>p</i><sup>sat</sup> / bar', at ? sig(bar(at.sat.p)) : '–', 'Vapour pressure: the pressure of both bulk phases.', GP);
  r += row('<i>ρ</i><sup>V</sup> · <i>ρ</i><sup>L</sup> / mol L⁻¹', at ? `${sig(molL(at.sat.rhoV))} · ${sig(molL(at.sat.rhoL))}` : '–', 'The bulk densities the profile runs between.', DP);
  r += row('<i>γ</i> / mN m⁻¹', at ? f(at.gamma, 2) : '–', 'Surface tension: the area of panel 2.', GP);
  r += row('width / Å', at ? f(at.width, 2) : '–', 'Distance over which the density goes from 10 to 90 % of the way from vapour to liquid.', DP);
  if (at?.X) r += row('<i>X</i><sup>V</sup> · <i>X</i><sup>L</sup>', `${f(at.X[0], 3)} · ${f(at.X.at(-1), 3)}`, 'Fraction of sites not hydrogen-bonded, at the vapour end and the liquid end of the profile.', 'Association at the Interface');
  r += row('grid', at ? `${at.z.length} points, ${f(at.z.length * (at.z[1] - at.z[0]), 0)} Å` : '–', 'The profile is solved on this grid, 0.1 Å apart; the box widens near the critical point.', DP);
  r += row('residual', at ? sig(at.error) : '–', 'How far the last profile is from solving the equation, relative to the liquid density.', DP);
  $('readout').innerHTML = r;
  $('sideNote').innerHTML = 'All values are the model\'s; hover a row for what it is and the equation behind it. Click the unit of <i>T</i> for another.';
}

/** How far the worker is: the temperature on the left and the points of panels 3 and 4. */
function drawBusy() {
  const done = S.curve.filter(c => results.has(c.key)).length + (results.has(S.key) ? 1 : 0), all = S.curve.length + 1;
  $('busy').textContent = done < all ? `computing ${done + 1} of ${all} …` : 'all done';
}
function draw() { if (!S) return; drawPanels(); drawTable(); drawBusy(); sums(); controls.refresh(); }
function update() { compute(); draw(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const BIND = { T: { label: '<i>T</i>', unit: 'K', units: T_UNITS, unitStart: 1, ...lin(40, 1000, 1, 0), def: 300 } };
const controls = valueControls({
  bindOf: key => {
    const b = BIND[key];
    return { ...b, get: () => state.s[key], set: v => { state.s[key] = clamp(v, b.min, b.max); }, caseV: () => caseS()[key], redraw: 'update' };
  },
  update, draw, onUnit: () => draw(),
  after: () => { if (state.s) renderSets(); },
});
const sums = foldingGroups(() => ({ sets: S.par.label, state: tStr(state.s.T) }));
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
      `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1} · ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changedCase ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changedCase }), rail.rule,
    rail.fly('sub', rail.btn('subFly', S.par.formula, 'Substance', { text: true }),
      `<div class="fly-title">Substance</div>${SUBSTANCES.map(p => rail.item('sub', p.id, p.name, p.id === state.s.sub)).join('')}`),
  ].join('');
}
function onRail(r, b) { if (r === 'sub') { state.s.sub = b.dataset.v; state.s.set = SUBSTANCES.find(x => x.id === b.dataset.v).sets[0].id; update(); } }

/* panel 4: drag the green line of T; the worker runs when the drag ends */
dragRuler($('cGam'), {
  plotOf: () => P4, rulerXs: () => (P4 ? [P4.X(controls.unit('T').to(state.s.T))] : []),
  onDrag: x => { const r = P4.xRange, v = r[0] + clamp((x - P4.inner.l) / (P4.inner.r - P4.inner.l), 0, 1) * (r[1] - r[0]); state.s.T = clamp(Math.round(controls.unit('T').from(v) * 10) / 10, BIND.T.min, Math.min(BIND.T.max, S.Tc - 0.1)); update(); },
});

const page = casePage({
  state, cases: CASES, apply: compute, draw, renderRail, onRail,
  general: GENERAL, equations: EQUATIONS, sources: SOURCES,
});
controls.fill(document);
rowTips($('readout'));
page.start();
