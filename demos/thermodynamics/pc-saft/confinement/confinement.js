/**
 * PC-SAFT · Confinement: a pure fluid in a slit, a cylinder or a sphere, from the density functional of Sauer and
 * Gross 2017 with a wall potential. The functional runs in a worker (worker.js), one state at a time: first the
 * two states at the pressure set on the left, then those of the isotherm in panel 4. A change of a setting stops
 * the worker and starts a new one. See the comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C } from '../../../../assets/tokens.js';
import { callout, frac, eqNumber, eqLine } from '../../../../assets/formulas.js';
import { legend } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, rail, layout, casePage, segClick, SC, $, lin, log, clamp, dragRuler } from '../../../../assets/workbench.js';
import { molL } from '../fluid.js';
import { saturation } from '../pcsaft.js';
import { SOURCES, SUBSTANCES, setTitle } from '../parameters.js';
import { TOTAL, NOW } from '../draw.js';
import { T_UNITS, P_UNITS, tipRow, num, tStr as tText, pStr as pText } from '../values.js';
import { FUNCTIONAL } from '../equations.js';
import { CASES, STARTS, moleculeOf, poreOf, bulkOf, pressuresOf, sorted } from './model.js';
import { drawPore, drawWall, drawProfile, drawIsotherm, drawWaiting, WALL, GEO_NAME } from './plots.js';

initShell({ page: 'demo', views: true });
layout();

const tStr = T => tText(T, controls.unit('T')), pStr = p => pText(p, controls.unit('p'));
const WALL_NAME = { hard: 'hard wall', lj93: 'Lennard-Jones 9-3', steele: 'Steele 10-4-3' };
const SF = '<sub>sf</sub>', SIG = `<i>σ</i>${SF}`, EPS = `<i>ε</i>${SF}`, VEXT = '<i>V</i><sup>ext</sup>';

/* equations that a box and a panel subtitle both show: written once */
const EQ_93 = `${VEXT}(<i>z</i>) = ${frac('2π', '45')} <i>m</i> ${EPS} ${SIG}³ <i>ρ</i><sub>s</sub> [2 (${SIG}/<i>z</i>)⁹ − 15 (${SIG}/<i>z</i>)³]`;
const EQ_STEELE = `${VEXT}(<i>z</i>) = 2π <i>m</i> ${EPS} ${SIG}² Δ <i>ρ</i><sub>s</sub> [${frac('2', '5')} (${SIG}/<i>z</i>)¹⁰ − (${SIG}/<i>z</i>)⁴ − ${frac(`${SIG}⁴`, '3Δ (<i>z</i> + 0.61Δ)³')}]`;
const EQ_PROFILE = `<i>ρ</i>(<b>r</b>) = <i>ρ</i><sup>b</sup> exp[${frac('<i>μ</i><sup>res,b</sup>', '<i>kT</i>')} − ${frac('1', '<i>kT</i>')} ${frac('δ<i>F</i><sup>res</sup>', 'δ<i>ρ</i>(<b>r</b>)')} − ${frac(`${VEXT}(<b>r</b>)`, '<i>kT</i>')}]`;
const EQ_MEAN = `<i>ρ̄</i> = ${frac('1', '<i>V</i><sub>pore</sub>')} ∫ <i>ρ</i>(<b>r</b>) d<b>r</b>`;
const BOX_WALL = 'Wall Potentials', BOX_PROFILE = 'The Density Profile in a Pore', BOX_MEAN = 'Mean Density in the Pore', BOX_OMEGA = 'The Grand Potential in a Pore';

const EQUATIONS = [
  callout({
    title: BOX_OMEGA, panel: [3, 4],
    math: `Ω[<i>ρ</i>] = <i>F</i>[<i>ρ</i>] + ∫ <i>ρ</i>(<b>r</b>) (${VEXT}(<b>r</b>) − <i>μ</i>) d<b>r</b>`,
    text: 'At the temperature and the chemical potential of the bulk outside, the fluid in the pore takes the density profile that makes its grand potential smallest [@sauer2017, Eq. 1, p. 4121]. Where two profiles are minima, the film at the walls and the full pore, the one with the lower Ω is the stable state and the other is metastable.',
    symbols: [['<i>F</i>', 'Helmholtz energy of the fluid'], [VEXT, 'potential of the walls on one molecule'], ['<i>μ</i>', 'chemical potential, that of the bulk at <i>T</i> and <i>p</i>']],
  }),
  callout({
    title: BOX_PROFILE, panel: 3,
    math: EQ_PROFILE,
    text: 'Setting the derivative of the grand potential to zero gives the profile [@sauer2017, Eq. 4, p. 4121]. The page solves it on a grid of 0.1 Å by Picard steps with Anderson mixing, twice: from the gas pulled in by the wall, and from the liquid. Where the two end in different profiles, both are shown.',
    symbols: [['b', 'the bulk outside the pore'], ['<i>F</i><sup>res</sup>', 'the functional without the ideal gas']],
  }),
  callout({
    title: BOX_WALL, panel: 2,
    math: [EQ_93, EQ_STEELE],
    text: 'Two solids seen from the fluid. The 9-3 potential is a solid of Lennard-Jones centres of density <i>ρ</i><sub>s</sub>, summed over the half-space behind the wall. Steele\'s 10-4-3 potential is a stack of lattice planes Δ = 3.35 Å apart: the first plane gives the first two terms, the planes below the third [@sauer2017, Eq. 11, p. 4122]. Every segment of a molecule feels the wall, hence the factor <i>m</i>, as in the FeOs code, version 0.11, whose forms the page uses; in a cylinder and a sphere it uses FeOs\'s closed forms for the same solids around a curved wall. A hard wall is closed within <i>σ</i><sub>sf</sub> and has no force beyond.',
    symbols: [['<i>z</i>', 'distance from the wall'], [`${SIG}, ${EPS}`, '(<i>σ</i> + <i>σ</i><sub>ss</sub>)/2 and (<i>ε</i> <i>ε</i><sub>ss</sub>)<sup>½</sup>, fluid with solid [@sauer2017, p. 4121]'], ['<i>ρ</i><sub>s</sub>', 'density of the solid']],
  }),
  callout({
    title: BOX_MEAN, panel: 4,
    math: EQ_MEAN,
    text: 'The amount in the pore over its volume from wall to wall: the width <i>H</i> per area of a slit, π<i>R</i>² per length of a cylinder, 4π<i>R</i>³/3 for a sphere. The strip next to the wall that no molecule reaches is part of that volume, so a full pore stays below the density of the liquid.',
    symbols: [['<i>V</i><sub>pore</sub>', 'volume of the pore, wall to wall']],
  }),
  FUNCTIONAL,
];

const GENERAL = `<h2>What This Page Shows</h2>
  <p>A pure fluid in a pore that is open to a bulk fluid at <i>T</i> and <i>p</i>. Panel 1 is the pore to scale, panel 2 the potential of its wall, panel 3 the density across it, panel 4 how much it holds over the pressure outside.</p>
  <p>The density functional is the one of the Interfaces page [@sauer2017, Eq. 13, p. 4122], with a wall potential added. A slit is solved with the same planar averages. In a sphere and a cylinder the page averages by its own matrices; they are tested against FeOs, with which a slit agrees to four digits and a curved pore to a few per cent.</p>
  <h2>Using the Plots</h2>
  <p>Pick the geometry, the width and the wall on the left, then the state of the bulk; the fluid is at the bottom. Drag the green line of panel 4 to change <i>p</i>. Each state takes about half a second; the isotherm fills in while you look. The wall parameters of the cases are illustrative unless a case names their source.</p>`;

/* ---------------------------------------------------------------------------
   Engine: the worker and its queue, the pressure on the left first
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null };
const results = new Map();   // key → describe() result, or null
let queue = [], busy = null, worker = null;
function startWorker() {
  worker?.terminate();
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data: { key, at } }) => { results.set(key, at); busy = null; pump(); draw(); };
  worker.onerror = () => { if (busy) results.set(busy.key, null); busy = null; pump(); draw(); };
  busy = null;
}
const keyOf = (s, p, start) => JSON.stringify([s.sub, s.set, s.T, s.geo, s.width, s.wall, s.sigmaS, s.epsS, s.rhoS, +(+p).toPrecision(4), start]);
function pump() {
  if (busy || !queue.length) return;
  const job = queue.shift();
  if (results.has(job.key)) { pump(); return; }
  busy = job;
  worker.postMessage({ key: job.key, st: job.st, p: job.p, start: job.start });
}
let S = null;
function compute() {
  const s = state.s, { sub, par } = moleculeOf(s), B = bulkOf(s), ps = pressuresOf(B.psat);
  if (results.size > 1500) results.clear();
  const jobOf = p => STARTS.map(start => ({ key: keyOf(s, p, start), st: { ...s }, p, start }));
  S = { sub, par, ...B, pore: poreOf(s), ps, now: jobOf(s.p), iso: ps.map(jobOf), liquid: B.psat ? saturation(sub, s.T).rhoL : null };
  // the pressure on the left first, then the isotherm; a job running for settings that are gone is stopped
  const jobs = [...S.now, ...S.iso.flat()].filter(j => !results.has(j.key));
  if (!worker || (busy && !jobs.some(j => j.key === busy.key))) startWorker();
  queue = jobs.filter(j => j.key !== busy?.key);
  pump();
}
/** The two states at the pressure on the left, sorted (model.js), once both are there. */
const nowStates = () => (S.now.every(j => results.has(j.key)) ? sorted(results.get(S.now[0].key), results.get(S.now[1].key)) : null);

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
let P4 = null;
function drawPanels() {
  const st = state.s, sc = SC(), now = nowStates(), at = now?.stable, pu = controls.unit('p'), eqOf = (title, math) => eqLine(EQUATIONS, title, math);
  const waiting = now && !at ? 'no room for the fluid between these walls' : 'computing …';
  drawPore($('cPore'), { geo: st.geo, width: st.width, at, text: at ? '' : waiting }, sc);
  $('subPore').innerHTML = `The pore cut across, to scale: ${st.geo === 'slit' ? 'two flat walls' : st.geo === 'cylinder' ? 'a cylinder seen along its axis' : 'a sphere cut through its centre'}. Grey: the wall. The darker the fluid, the denser.`;
  legend($('legPore'), [['wall', WALL, 'bar'], ['fluid, by density', C['ink-700'], 'bar']]);

  drawWall($('cWall'), { pore: S.pore, sub: S.sub, T: st.T, width: st.width }, sc);
  const others = ['slit', 'cylinder', 'sphere'].filter(g => g !== st.geo).join(' and ');
  $('subWall').innerHTML = st.wall === 'hard' ? `A hard wall: closed within ${SIG} of the wall, no force beyond.`
    : `The potential of the wall on one molecule, in <i>kT</i> at ${tStr(st.T)}. Dashed: the same wall as ${others}.${eqOf(BOX_WALL, st.wall === 'lj93' ? EQ_93 : EQ_STEELE)}`;
  legend($('legWall'), [[GEO_NAME[st.geo], TOTAL, ''], st.wall !== 'hard' && [others, C['ink-300'], 'dashed'], ['closed', WALL, 'bar']]);

  if (at) drawProfile($('cRho'), { geo: st.geo, width: st.width, stable: at, other: now.other, liquid: S.liquid }, sc);
  else drawWaiting($('cRho'), waiting, sc, st.geo === 'slit' ? 'z / Å' : 'r / Å', 'ρ / mol L⁻¹');
  $('subRho').innerHTML = `The density ${st.geo === 'slit' ? 'from wall to wall' : 'from the centre to the wall'} at ${tStr(st.T)} and ${pStr(st.p)}.${now?.other ? ` Dashed: the metastable state, the ${now.full ? 'film' : 'full pore'}.` : ''} Thin lines: the bulk outside${S.liquid ? ' and the liquid at <i>T</i>' : ''}.${eqOf(BOX_PROFILE, EQ_PROFILE)}`;
  legend($('legRho'), [[now?.other ? 'stable' : '<i>ρ</i>', TOTAL, ''], now?.other && ['metastable', C['ink-500'], 'dashed'], ['bulk', C['ink-300'], 'dashed'], ['wall', WALL, 'bar']]);

  const mean = k => S.iso.map((jobs, i) => ({ p: S.ps[i], at: results.get(jobs[k].key) }));
  const E = mean(0), F = mean(1), iso = S.ps.map((p, i) => ({ p, empty: E[i].at?.mean ?? null, filled: F[i].at?.mean ?? null }));
  P4 = drawIsotherm($('cIso'), { iso, p: st.p, psat: S.psat, now: at?.mean ?? null, pu }, sc);
  $('subIso').innerHTML = `The mean density in the pore over the pressure outside. Solid: filling, each pressure from the empty pore. Dashed: emptying, from the full pore. Green: <i>p</i>, drag it.${eqOf(BOX_MEAN, EQ_MEAN)}`;
  legend($('legIso'), [['filling', TOTAL, ''], ['emptying', C['ink-500'], 'dashed'], ['<i>p</i>', NOW, 'dashed']]);
}

const f = (v, d) => (v == null || !Number.isFinite(v) ? '–' : v.toFixed(d));
const sig = v => (v == null || !Number.isFinite(v) ? '–' : num(v));
/** The amount in the pore in the unit of its geometry: per nm² of slit, per nm of cylinder, per sphere. */
const amountOf = (geo, a) => (geo === 'slit' ? [`${sig(a * 100)}`, 'nm⁻²'] : geo === 'cylinder' ? [`${sig(a * 10)}`, 'nm⁻¹'] : [`${sig(a)}`, '–']);
function drawTable() {
  const st = state.s, now = nowStates(), at = now?.stable, eq = t => eqNumber(EQUATIONS, t), row = (l, v, w, b) => tipRow(l, v, w, b, eq), u = S.sub;
  let r = `<tr><th colspan="2">fluid: ${S.par.name}, ${S.par.label}</th></tr>`;
  r += row('<i>m</i> · <i>σ</i> / Å', `${f(u.m, 3)} · ${f(u.sigma, 3)}`, 'Segments per molecule and their diameter, as published.', 'The Functional');
  r += row('<i>ε</i>/<i>k</i> / K', f(u.eps, 1), 'Depth of the well between two segments, as published.', 'The Functional');
  r += row(`${SIG} / Å`, f((u.sigma + st.sigmaS) / 2, 2), 'Fluid with solid: the mean of the two diameters. No molecule comes closer to a hard wall.', BOX_WALL);
  r += row(`${EPS}/<i>k</i> / K`, st.wall === 'hard' ? '–' : f(Math.sqrt(u.eps * st.epsS), 1), 'Fluid with solid: the geometric mean of the two energies.', BOX_WALL);
  r += `<tr><th colspan="2">bulk at ${tStr(st.T)}, ${pStr(st.p)}</th></tr>`;
  r += row('<i>p</i>/<i>p</i><sup>sat</sup>', S.psat ? f(st.p / S.psat, 2) : 'above <i>T</i><sub>c</sub>', 'The pressure outside over the vapour pressure at <i>T</i>. Above the critical temperature there is none.', null);
  r += row('<i>ρ</i><sup>b</sup> / mol L⁻¹', at ? sig(molL(at.bulk)) : '–', 'Density of the bulk fluid outside the pore.', BOX_PROFILE);
  r += `<tr><th colspan="2">in the pore</th></tr>`;
  r += row('state', !now ? '…' : !at ? 'no room' : now.other ? (now.full ? 'full, film metastable' : 'film, full metastable') : 'one state', 'Whether the pore has one state at this pressure or two: a film at the walls and the full pore. The lower grand potential is the stable one.', BOX_OMEGA);
  r += row('<i>ρ̄</i> / mol L⁻¹', at ? sig(molL(at.mean)) : '–', 'Mean density: the amount in the pore over its volume from wall to wall.', BOX_MEAN);
  r += row('<i>ρ̄</i>/<i>ρ</i><sup>b</sup>', at ? sig(at.mean / at.bulk) : '–', 'How much denser the fluid is in the pore than outside.', BOX_MEAN);
  if (at) { const [v, unit] = amountOf(st.geo, at.amount); r += row(`amount / ${unit}`, v, 'The number of molecules in the pore: per nm² of a slit, per nm of a cylinder, or in one sphere.', BOX_MEAN); }
  r += row('<i>ρ</i><sub>max</sub> / mol L⁻¹', at ? sig(molL(Math.max(...at.rho))) : '–', 'The highest density of the profile, in the layer next to the wall.', BOX_PROFILE);
  r += row('grid', at ? `${at.points} points, ${f(at.dz, 1)} Å apart` : '–', 'The profile is solved on this grid, which ends a few Å behind the wall.', BOX_PROFILE);
  r += row('residual', at ? `${sig(at.error)}${at.converged ? '' : ', not converged'}` : '–', 'How far the profile is from solving its equation, relative to its density. Above 10⁻⁶ the state is marked as not converged.', BOX_PROFILE);
  $('readout').innerHTML = r;
  $('sideNote').innerHTML = 'All values are the model\'s; hover a row for what it is and the equation behind it. Click the unit of <i>T</i> or <i>p</i> for another.';
}

/** How far the worker is: what it computes now, and how many of the states of this setting are done. */
function drawBusy() {
  const all = [...S.now, ...S.iso.flat()], done = all.filter(j => results.has(j.key)).length;
  $('busy').textContent = done < all.length && busy ? `${busy.start === 'empty' ? 'filling' : 'emptying'} at ${pStr(busy.p)} · ${done + 1} of ${all.length}` : 'all done';
  $('bar').value = done / all.length;
}
function draw() { if (!S) return; drawPanels(); drawTable(); drawBusy(); sums(); controls.refresh(); }
function update() { compute(); draw(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const BIND = {
  width: { label: 'width, wall to wall', unit: 'Å', ...lin(8, 60, 0.5, 1), def: 30 },
  sigmaS: { label: '<i>σ</i>ₛₛ, solid', unit: 'Å', ...lin(2.5, 4.5, 0.01, 2), def: 3 },
  epsS: { label: '<i>ε</i>ₛₛ/<i>k</i>, solid', unit: 'K', ...lin(5, 200, 1, 0), def: 100 },
  rhoS: { label: '<i>ρ</i>ₛ, solid', unit: 'Å⁻³', ...lin(0.02, 0.15, 0.001, 3), def: 0.08 },
  T: { label: '<i>T</i>', unit: 'K', units: T_UNITS, unitStart: 1, ...lin(40, 600, 1, 0), def: 300 },
  p: { label: '<i>p</i>', unit: 'bar', units: P_UNITS, ...log(0.001, 1000, 3), lo: 0.001, hi: 1000, def: 1 },
};
const controls = valueControls({
  bindOf: key => {
    const b = BIND[key], off = () => state.s.wall === 'hard' && (key === 'epsS' || key === 'rhoS');   // a hard wall has a size only
    return { ...b, get: () => state.s[key], set: v => { state.s[key] = clamp(v, b.lo ?? b.min, b.hi ?? b.max); }, caseV: () => caseS()[key], off, redraw: 'update' };
  },
  update, draw, onUnit: () => draw(),
  after: () => { if (!state.s) return; setSeg($('geo'), state.s.geo); setSeg($('wallSeg'), state.s.wall); renderFluid(); },
});
const sums = foldingGroups(() => ({
  pore: `${GEO_NAME[state.s.geo]}, ${state.s.width.toFixed(1)} Å`,
  wall: WALL_NAME[state.s.wall],
  state: `${tStr(state.s.T)}, ${pStr(state.s.p)}`,
  fluid: `${S.par.name}, ${S.par.label}`,
}));
segClick('geo', v => { state.s.geo = v; update(); });
segClick('wallSeg', v => { state.s.wall = v; update(); });

/* the fluid, at the bottom: the substance and its published sets */
$('subSel').innerHTML = SUBSTANCES.map(x => `<option value="${x.id}">${x.name}, ${x.formula}</option>`).join('');
$('subSel').addEventListener('change', e => { state.s.sub = e.target.value; state.s.set = SUBSTANCES.find(x => x.id === state.s.sub).sets[0].id; shownSets = ''; update(); });
let shownSets = '';
function renderFluid() {
  const sub = SUBSTANCES.find(x => x.id === state.s.sub), key = `${sub.id}/${state.s.set}`;
  if (key === shownSets) return;
  shownSets = key;
  $('subSel').value = sub.id;
  $('setSeg').innerHTML = sub.sets.map(x => `<button type="button" data-v="${x.id}" title="${setTitle(x)}">${x.label}</button>`).join('');
  setSeg($('setSeg'), state.s.set);
}
segClick('setSeg', v => { state.s.set = v; shownSets = ''; update(); });

function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const changed = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }),
      `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1} · ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changed ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changed }), rail.rule,
    rail.fly('geo', rail.btn('geoFly', GEO_NAME[state.s.geo][0].toUpperCase(), 'Geometry', { text: true }),
      `<div class="fly-title">Geometry</div>${Object.keys(GEO_NAME).map(g => rail.item('geo', g, GEO_NAME[g], g === state.s.geo)).join('')}`),
    rail.fly('wall', rail.btn('wallFly', 'W', 'Wall', { text: true }),
      `<div class="fly-title">Wall</div>${Object.keys(WALL_NAME).map(w => rail.item('wall', w, WALL_NAME[w], w === state.s.wall)).join('')}`),
  ].join('');
}
function onRail(r, b) { if (r === 'geo') { state.s.geo = b.dataset.v; update(); } else if (r === 'wall') { state.s.wall = b.dataset.v; update(); } }

/* panel 4: drag the green line of p */
dragRuler($('cIso'), {
  plotOf: () => P4, rulerXs: () => (P4 ? [P4.X(controls.unit('p').to(state.s.p))] : []),
  onDrag: x => { const r = P4.xRange, v = r[0] + clamp((x - P4.inner.l) / (P4.inner.r - P4.inner.l), 0, 1) * (r[1] - r[0]); state.s.p = clamp(+controls.unit('p').from(v).toPrecision(3), BIND.p.lo, BIND.p.hi); update(); },
});

const page = casePage({
  state, cases: CASES, apply: compute, draw, renderRail, onRail,
  general: GENERAL, equations: EQUATIONS, sources: SOURCES,
});
controls.fill(document);
rowTips($('readout'));
page.start();
