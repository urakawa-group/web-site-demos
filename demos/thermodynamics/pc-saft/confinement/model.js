/**
 * PC-SAFT · Confinement, without the page: the settings, the cases with their texts, and solve(). No drawing and
 * no document in here, so tests/claims.mjs can run every case and check what its text says.
 *
 * Settings:
 *   geo      'slit' | 'cylinder' | 'sphere' (pore.js)
 *   width    the distance from wall to wall in Å: the width H of the slit, the diameter of the cylinder or sphere
 *   wall     'hard' | 'lj93' | 'steele', with sigmaS (σ_ss in Å), epsS (ε_ss/k in K) and rhoS (ρ_s in Å⁻³) of the solid
 *   T, p     the bulk fluid outside the pore, K and bar
 *   sub, set the fluid and which of its published parameter sets (parameters.js)
 *
 * The density functional (pore.js) takes about half a second per state; the page runs it in a worker.
 */
import { substance, SUBSTANCES } from '../parameters.js';
import { subOf } from '../fluid.js';
import { critical, saturation } from '../pcsaft.js';
import { poreAt } from '../pore.js';

export const base = { geo: 'slit', width: 30, wall: 'lj93', sigmaS: 3.0, epsS: 100, rhoS: 0.08, T: 90, p: 0.8, sub: 'argon', set: 'gs2001' };
const first = id => SUBSTANCES.find(x => x.id === id).sets[0].id;
const cs = o => ({ ...base, set: first(o.sub ?? base.sub), ...o });
/** Graphite for Steele's potential: σ_ss, ε_ss/k and ρ_s as Sauer and Gross 2017 give them (p. 4122). */
const GRAPHITE = { wall: 'steele', sigmaS: 3.40, epsS: 28.0, rhoS: 0.114 };

export const CASES = [
  {
    id: 'liquid', title: 'Hard Walls: A Liquid in Layers', s: cs({ wall: 'hard', p: 20 }),
    text: `<p>Liquid argon at −183 °C and 20 bar between two hard walls 30 Å apart. A hard wall only excludes: no centre of an atom comes closer to it than <i>σ</i><sub>sf</sub> = 3.24 Å. The liquid does not wet such a wall. Its density falls towards the wall, from 34 mol/L in the middle to about <i>p</i>/<i>kT</i> = 2.7 mol/L at contact.</p><p>Raise <i>p</i>: the density at the wall follows <i>p</i>/<i>kT</i>, and at 1000 bar the liquid stands in layers.</p>`,
  },
  {
    id: 'film', title: 'An Attracting Wall: A Film', s: cs({ p: 0.3 }),
    text: `<p>The same pore with an attracting wall, the Lennard-Jones 9-3 potential, at 0.3 bar, 22 % of the vapour pressure. The gas outside has 0.040 mol/L. The pore holds 5.9 mol/L on average, most of it in the layers next to the walls.</p><p>The pore could also be full: started from the liquid it stays at 28.7 mol/L, the dashed profile. The film has the lower grand potential and is the stable state.</p>`,
  },
  {
    id: 'condense', title: 'Capillary Condensation', s: cs({ p: 0.8 }),
    text: `<p>At 0.8 bar, 60 % of the vapour pressure, the fluid outside is still a gas of 0.11 mol/L. The pore is full of liquid, 31.4 mol/L: capillary condensation. The film, 9.1 mol/L, is left as the dashed, metastable state.</p><p>Panel 4 has both branches. From 20 to 60 % of the vapour pressure the pore can be in either state: it fills later on the way up than it empties on the way down.</p>`,
  },
  {
    id: 'cylinder', title: 'A Cylinder Fills Earlier', s: cs({ geo: 'cylinder', p: 0.3 }),
    text: `<p>The same wall as a cylinder of the same width, 30 Å, at 0.3 bar. The cylinder is full, 28.2 mol/L, where the slit holds a film of 5.9 mol/L. The curved wall is closer on every side, so its potential is deeper: −8.4 <i>kT</i> at its lowest against −6.9 <i>kT</i> in the slit (panel 2).</p><p>Lower <i>p</i> to find where the cylinder empties.</p>`,
  },
  {
    id: 'sphere', title: 'A Spherical Cage', s: cs({ geo: 'sphere', p: 0.3 }),
    text: `<p>A spherical cage of 30 Å diameter at 0.3 bar holds 26.6 mol/L. Its wall closes in from every side: of the three geometries it has the deepest potential, and it fills at the lowest pressure.</p><p>Switch the geometry on the left at this pressure: sphere and cylinder are full, the slit holds a film.</p>`,
  },
  {
    id: 'graphite', title: 'Carbon Dioxide between Graphite Walls', s: cs({ sub: 'co2', ...GRAPHITE, T: 280, p: 20 }),
    text: `<p>Carbon dioxide at 7 °C and 20 bar, about half its vapour pressure, between graphite walls 30 Å apart. The wall is Steele's 10-4-3 potential with the graphite parameters <i>σ</i><sub>ss</sub> = 3.40 Å, <i>ε</i><sub>ss</sub>/<i>k</i> = 28.0 K and <i>ρ</i><sub>s</sub> = 0.114 Å⁻³ [@sauer2017, p. 4122].</p><p>The gas outside has 0.99 mol/L, the pore 9.3 mol/L on average: nine times as much, in layers at the walls.</p>`,
  },
  {
    id: 'supercritical', title: 'Above the Critical Point', s: cs({ sub: 'co2', ...GRAPHITE, width: 20, T: 320, p: 100 }),
    text: `<p>Carbon dioxide at 47 °C and 100 bar, above the model's critical temperature of 305 K, in a graphite slit of 20 Å. Nothing can condense here, and the isotherm of panel 4 has one branch only.</p><p>The pore still holds more than the bulk: 17.3 mol/L against 10.0 mol/L outside. Raise <i>p</i>: the bulk catches up, because the layers at the wall are already dense.</p>`,
  },
];

/** The molecule of a setting, as the engine takes it, and its published set. */
export const moleculeOf = st => { const par = substance(st.sub, st.set); return { par, sub: subOf(par) }; };
/** The pore of a setting, as the engine takes it: the slit by its width, a curved pore by its radius. */
export const poreOf = st => ({ geo: st.geo, size: st.geo === 'slit' ? st.width : st.width / 2, wall: { kind: st.wall, sigma: st.sigmaS, eps: st.epsS, rho: st.rhoS } });
/** The bulk of a setting: the critical temperature and, below it, the vapour pressure in bar. */
export function bulkOf(st) {
  const { sub } = moleculeOf(st), Tc = critical(sub)?.T ?? null, sat = Tc && st.T < Tc ? saturation(sub, st.T) : null;
  return { Tc, psat: sat ? sat.p / 1e5 : null };
}
/** The pressures of the isotherm in panel 4, in bar: up to the vapour pressure, or to 300 bar above the critical point. */
const FRACTIONS = [0.02, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.97];
const HIGH = [1, 2, 5, 10, 20, 35, 50, 75, 100, 150, 200, 300];
export const pressuresOf = psat => (psat ? FRACTIONS.map(f => +(f * psat).toPrecision(4)) : HIGH);
/** The two starts of a state: the pore filling from the gas, and emptying from the liquid. */
export const STARTS = ['empty', 'filled'];

/** What the page keeps of one state of the pore (pore.js: poreAt), as plain arrays so it can cross to the page. */
export function describe(P) {
  if (!P) return null;
  return { x: Array.from(P.x), rho: Array.from(P.rho), V: Array.from(P.V), X: P.X ? Array.from(P.X) : null, mean: P.mean, amount: P.amount, omega: P.omega, bulk: P.bulk.rho, error: P.error, converged: P.converged, iterations: P.iterations, points: P.grid.n, dz: P.grid.dz };
}
/** One state: the pore of a setting at p bar, from one of the STARTS. */
export const stateAt = (st, pBar, start) => describe(poreAt(moleculeOf(st).sub, st.T, pBar * 1e5, poreOf(st), { start }));

/**
 * The two states at one pressure, sorted: { stable, other, full }. other is null where both starts end in the same
 * profile; where they differ (inside the hysteresis loop) the lower grand potential is the stable one, and full
 * says whether that is the filled pore.
 */
export function sorted(empty, filled) {
  const a = empty ?? filled, b = filled ?? empty;
  if (!a) return { stable: null, other: null };
  if (Math.abs(a.mean - b.mean) <= 1e-3 * Math.max(a.mean, b.mean)) return { stable: a.error <= b.error ? a : b, other: null };
  return a.omega <= b.omega ? { stable: a, other: b, full: false } : { stable: b, other: a, full: true };
}

/** Everything for one setting at its T and p (synchronous; the page asks the worker instead). */
export function solve(st, cache = new Map()) {
  const key = start => JSON.stringify([st.sub, st.set, st.T, st.p, st.geo, st.width, st.wall, st.sigmaS, st.epsS, st.rhoS, start]);
  for (const s of STARTS) if (!cache.has(key(s))) cache.set(key(s), stateAt(st, st.p, s));
  const { sub, par } = moleculeOf(st);
  return { sub, par, ...bulkOf(st), empty: cache.get(key('empty')), filled: cache.get(key('filled')), ...sorted(cache.get(key('empty')), cache.get(key('filled'))) };
}
