/**
 * PC-SAFT · Mixtures, without the page: the settings, the cases with their
 * texts, and solve(). No drawing and no document in here, so tests/claims.mjs
 * can run every case and check what its text says.
 *
 * Settings:
 *   pair      which binary (PAIRS), set by the case or the rail
 *   set1, set2  the published parameter set of each component (parameters.js); the first set by default
 *   kij       the binary interaction parameter of the dispersion, ε₁₂ = √(ε₁ε₂)(1 − k₁₂)
 *   T, p      the state, in K and bar: the isotherm of the p-x-y diagram and its tie line
 *   z         the feed, as the mole fraction of component 1
 */
import { substance, SUBSTANCES } from '../parameters.js';
import { subOf } from '../fluid.js';
import { pxy, tieLine, leverRule, densityMix, lnPhiMix, K_B } from '../mixture.js';

/** The binaries of the page. Component 1 is the lighter one: x₁ and y₁ are its mole fractions. */
export const PAIRS = [
  { id: 'co2-meoh', a: 'co2', b: 'methanol', label: 'CO₂ + methanol' },
  { id: 'meoh-water', a: 'methanol', b: 'water', label: 'methanol + water' },
  { id: 'co2-n2', a: 'co2', b: 'nitrogen', label: 'CO₂ + N₂' },
];
export const pairOf = id => PAIRS.find(q => q.id === id);
/** The substances of a pair, as in parameters.js, each with all its sets. */
export const substancesOf = id => { const q = pairOf(id); return [q.a, q.b].map(s => SUBSTANCES.find(x => x.id === s)); };
/** The first set of each component: what a case or a new pair starts from. */
export const firstSets = id => { const [a, b] = substancesOf(id); return { set1: a.sets[0].id, set2: b.sets[0].id }; };
/** The two components of a setting: { par: the published set, sub: the engine's molecule }. */
export const componentsOf = st => { const q = pairOf(st.pair); return [[q.a, st.set1], [q.b, st.set2]].map(([s, set]) => { const par = substance(s, set); return { par, sub: subOf(par) }; }); };

export const base = { pair: 'co2-meoh', ...firstSets('co2-meoh'), kij: 0, T: 313, p: 60, z: 0.5 };
const cs = o => ({ ...base, ...firstSets(o.pair ?? base.pair), ...o });

export const CASES = [
  {
    id: 'co2-meoh', title: 'Carbon Dioxide and Methanol', s: cs({}),
    text: `<p>At 313 K carbon dioxide is above its critical temperature, so the diagram starts only at pure methanol, at 0.34 bar. Dissolved CO₂ raises the bubble pressure steeply; the curves close near 150 bar, the mixture critical point.</p><p>At 60 bar the liquid holds 25 % CO₂ and the vapour 99 %. Move the feed <i>z</i>: the tie line stays, only the vapour fraction changes.</p>`,
  },
  {
    id: 'kij', title: 'What k₁₂ Does', s: cs({ kij: 0.05 }),
    text: `<p>The same pair with <i>k</i><sub>12</sub> = 0.05: the cross attraction is 5 % weaker than the geometric mean. CO₂ is pushed out of the liquid, and a liquid with 10 % CO₂ boils at 47 bar instead of 30 bar.</p><p>Near 24 % CO₂ the bubble curve climbs past 300 bar, between two dense phases: the liquid no longer mixes with compressed CO₂. The pure substances stay as they are; <i>k</i><sub>12</sub> is the one number a mixture adds.</p>`,
  },
  {
    id: 'meoh-water', title: 'Methanol and Water: Cross-Association', s: cs({ pair: 'meoh-water', T: 333, p: 0.6 }),
    text: `<p>Both molecules carry a donor and an acceptor, so methanol also bonds to water. The cross bond takes the mean of the two bond energies; nothing is fitted to the mixture.</p><p>Both pure ends are liquids at 333 K, so the diagram runs from water at 0.20 bar to methanol at 0.81 bar, with no azeotrope. At 0.6 bar the liquid holds 27 % methanol, the vapour 71 %.</p>`,
  },
  {
    id: 'co2-n2', title: 'Carbon Dioxide and Nitrogen: Two Quadrupoles', s: cs({ pair: 'co2-n2', T: 250, p: 50, z: 0.8 }),
    text: `<p>Now nitrogen is above its critical temperature. The diagram starts at pure CO₂, at 18 bar, and the curves close near 255 bar.</p><p>Both molecules have a quadrupole; the cross term takes the two moments and the mean diameter. At 50 bar the liquid is 96 % CO₂, the vapour only 47 %: nitrogen stays in the gas.</p>`,
  },
  {
    id: 'one-phase', title: 'Above Both Critical Points', s: cs({ pair: 'co2-n2', T: 320, p: 200, z: 0.5 }),
    text: `<p>At 320 K both components are above their critical temperatures, and no pressure splits the mixture: panels 2 and 4 stay empty.</p><p>The fugacity coefficients still matter. At 200 bar <i>φ</i> of CO₂ is 0.50 and that of nitrogen 1.14: CO₂ is held by the attraction, nitrogen pushed by the repulsion. Panel 3 shows both from 0.1 to 300 bar.</p>`,
  },
];

const PMIN = 0.1, PMAX = 300, NPHI = 56;   // panel 3: the fugacity coefficients of the feed from PMIN to PMAX bar, log-spaced
const keyOf = st => JSON.stringify([st.pair, st.set1, st.set2, st.T, st.kij]);

/**
 * Everything the page shows for a setting. The p-x-y branches depend on pair, T and k₁₂ only, and the curves of
 * panel 3 on those and z: pass a Map to keep them between calls, so a change of p or z redraws at once.
 */
export function solve(st, cache = new Map()) {
  const C = componentsOf(st), comps = C.map(c => c.sub), k = [[0, st.kij], [st.kij, 0]], T = st.T, z = [st.z, 1 - st.z];
  const kb = keyOf(st);
  if (!cache.has(kb)) cache.set(kb, pxy(comps, T, k));
  const branches = cache.get(kb), pPa = st.p * 1e5;
  const tie = tieLine(comps, T, pPa, k, branches);
  const beta = tie ? leverRule(st.z, tie) : null;
  // the pressures where the feed starts to boil and to condense: where the bubble and the dew curve pass z
  const cross = (key) => branches.flatMap(b => b.slice(1).flatMap((q, i) => {
    const u = b[i], a = u[key] - st.z, c = q[key] - st.z;
    return a * c <= 0 && a !== c ? [u.p + (q.p - u.p) * a / (a - c)] : [];
  }));
  const bubble = cross('x'), dew = cross('y');
  const phiAt = (x, rho, p) => lnPhiMix(comps, x, T, rho, k, undefined, p / (K_B * T * rho * 1e30)).map(Math.exp);
  // the feed as one phase from 0.1 to 300 bar, from its stable root
  const kf = JSON.stringify([kb, st.z]);
  if (!cache.has(kf)) {
    const pts = [];
    for (let i = 0; i < NPHI; i++) {
      const p = PMIN * (PMAX / PMIN) ** (i / (NPHI - 1)) * 1e5, rho = densityMix(comps, z, T, p, k);
      if (rho) pts.push({ p: p / 1e5, phi: phiAt(z, rho, p), rho });
    }
    cache.set(kf, pts);
  }
  // at p: two phases where the tie line holds the feed, otherwise the feed as one phase
  let phases;
  if (tie && beta > 0 && beta < 1) {
    phases = [
      { name: 'liquid', x: [tie.x, 1 - tie.x], rho: tie.rhoL, phi: phiAt([tie.x, 1 - tie.x], tie.rhoL, pPa) },
      { name: 'vapour', x: [tie.y, 1 - tie.y], rho: tie.rhoV, phi: phiAt([tie.y, 1 - tie.y], tie.rhoV, pPa) },
    ];
  } else {
    const rho = densityMix(comps, z, T, pPa, k);
    phases = rho ? [{ name: beta == null ? 'one phase' : beta <= 0 ? 'liquid' : 'vapour', x: z, rho, phi: phiAt(z, rho, pPa) }] : [];
  }
  for (const ph of phases) ph.Z = pPa / (K_B * T * ph.rho * 1e30);
  // the cross parameters of the pair, as the engine combines them
  const [s1, s2] = comps, cross12 = {
    sigma: (s1.sigma + s2.sigma) / 2, eps: Math.sqrt(s1.eps * s2.eps) * (1 - st.kij),
    epsAB: s1.kappa > 0 && s2.kappa > 0 ? (s1.epsAB + s2.epsAB) / 2 : null,
    kappa: s1.kappa > 0 && s2.kappa > 0 ? Math.sqrt(s1.kappa * s2.kappa) * (Math.sqrt(s1.sigma * s2.sigma) / ((s1.sigma + s2.sigma) / 2)) ** 3 : null,
  };
  return { C, comps, cross: cross12, branches, tie, beta, bubble, dew, phases, phiCurve: cache.get(kf) };
}

/** The ends of the branches: the vapour pressure of a pure component, and the highest bubble pressure the steps reached. */
export function ends(branches) {
  const pure = [null, null];
  let top = null;
  for (const b of branches) for (const q of b) {
    if (q.x === 1) pure[0] = q.p;
    if (q.x === 0) pure[1] = q.p;
    if (!top || q.p > top.p) top = q;
  }
  return { pure, top };
}
