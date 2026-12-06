/**
 * PC-SAFT · Interfaces, without the page: the settings, the cases with their
 * texts, and solve(). No drawing and no document in here, so tests/claims.mjs
 * can run every case and check what its text says.
 *
 * Settings:
 *   sub, set   the substance and which of its published parameter sets (parameters.js)
 *   T          the temperature of the interface, in K
 *
 * The density functional (dft.js) takes about a second per temperature; the page runs it in a worker.
 */
import { substance, SUBSTANCES } from '../parameters.js';
import { subOf } from '../fluid.js';
import { critical, K_B } from '../pcsaft.js';
import { interfaceAt } from '../dft.js';

export const base = { sub: 'argon', set: 'gs2001', T: 90 };
const first = id => SUBSTANCES.find(x => x.id === id).sets[0].id;
const cs = o => ({ ...base, set: first(o.sub ?? base.sub), ...o });

export const CASES = [
  {
    id: 'argon', title: 'Argon: The Simplest Interface', s: cs({ sub: 'argon', T: 90 }),
    text: `<p>At −183 °C the density climbs from vapour to liquid over about 7 Å, two atoms across, and the surface tension is 12.8 mN/m. Nothing here is fitted to an interface: the functional takes the published parameters of the bulk.</p><p>Move <i>T</i> towards the critical point and watch the interface thicken and the tension fall to zero.</p>`,
  },
  {
    id: 'co2', title: 'Carbon Dioxide: The Parameter Set Matters', s: cs({ sub: 'co2', T: 253.15 }),
    text: `<p>At −20 °C the set with the quadrupole gives 9.9 mN/m. Pick the others on the left: the set with a fitted quadrupole gives 8.9 mN/m, the two without one 8.2. Every set was fitted to vapour pressures and liquid densities, and still they disagree on the interface.</p>`,
  },
  {
    id: 'water', title: 'Water: Hydrogen Bonds at the Surface', s: cs({ sub: 'water', T: 298.15 }),
    text: `<p>At 25 °C the two-site set gives 92 mN/m, the four-site set 70 mN/m. At the surface a molecule loses partners: the fraction of sites not bonded rises from 4 % in the liquid to nearly all in the vapour, and that costs energy.</p><p>Both sets describe the bulk liquid; the interface tells them apart.</p>`,
  },
  {
    id: 'methanol', title: 'Methanol', s: cs({ sub: 'methanol', T: 298.15 }),
    text: `<p>At 25 °C the model gives 26.5 mN/m, against 92 for the two-site water. Both carry one donor and one acceptor, and methanol's bond is even the stronger. But methanol's 1.53 segments attract about half as strongly as water's one, <i>ε</i>/<i>k</i> = 189 K against 367 K, and that sets most of the tension.</p>`,
  },
];

const cacheKey = (st, T) => JSON.stringify([st.sub, st.set, T]);
/** The molecule of a setting, as the engine takes it, and its published set. */
export const moleculeOf = st => { const par = substance(st.sub, st.set); return { par, sub: subOf(par) }; };
/** The model's critical temperature of a setting, in K. */
export const criticalT = st => critical(moleculeOf(st).sub)?.T ?? null;
/** The temperatures of panels 3 and 4, from 0.5 Tc to just below Tc. */
export const curveTs = Tc => [0.5, 0.58, 0.66, 0.73, 0.8, 0.86, 0.91, 0.95, 0.98].map(f => f * Tc);

/**
 * What the page shows at one temperature, from the interface itself (dft.js): the profile centred on the
 * equimolar surface, the width from 10 to 90 %, the integrand of the surface tension, and the surface tension.
 */
export function describe(I, T) {
  if (!I) return null;
  const { z, rho, sat } = I, n = z.length, dz = z[1] - z[0], rV = sat.rhoV, rL = sat.rhoL;
  // equimolar surface: where a step from vapour to liquid holds the same amount as the profile
  let excess = 0;
  for (let i = 0; i < n; i++) excess += (rho[i] - rV) * dz;
  const ze = z[n - 1] + dz / 2 - excess / (rL - rV);
  const at = f => { const target = rV + f * (rL - rV); for (let i = 1; i < n; i++) if ((rho[i - 1] - target) * (rho[i] - target) <= 0) return z[i - 1] + dz * (target - rho[i - 1]) / (rho[i] - rho[i - 1]); return null; };
  const z10 = at(0.1), z90 = at(0.9);
  return { T, gamma: I.gamma, width: z10 != null && z90 != null ? Math.abs(z90 - z10) : null, z: Array.from(z, v => v - ze), rho: Array.from(rho), omega: I.omega, sat, iterations: I.iterations, error: I.error, X: I.X };
}

/** Everything for one setting at its temperature (synchronous; the page asks the worker instead). */
export function solve(st, cache = new Map()) {
  const { sub, par } = moleculeOf(st), key = cacheKey(st, st.T);
  if (!cache.has(key)) cache.set(key, describe(interfaceAt(sub, st.T), st.T));
  return { sub, par, Tc: criticalT(st), at: cache.get(key) };
}
export { K_B };
