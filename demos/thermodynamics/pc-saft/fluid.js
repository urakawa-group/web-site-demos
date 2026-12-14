/**
 * What the PC-SAFT pages draw, computed from pcsaft.js: the steps of the
 * model, the phase envelope, an isotherm, the contributions over density.
 * No document in here, so tests/claims.mjs can check what the case texts say.
 */
import { helmholtz, compressibility, pressure, saturation, critical, densityAt, densityTP, residual, lnPhi, secondVirial, responses, N_A } from './pcsaft.js';

/**
 * The terms of the model, in the order they build on each other. Each is on or off; a term needs the ones in
 * NEEDS (the chain bonds hard spheres, dispersion is a perturbation around the hard chain, association and the
 * quadrupole and the dipole are added to PC-SAFT with dispersion), so switching one on switches those on, and switching one
 * off switches off what needs it.
 */
export const TERMS = ['hs', 'chain', 'disp', 'assoc', 'quad', 'dip'];
export const TERM_NAME = { hs: 'hard sphere', chain: 'chain', disp: 'dispersion', assoc: 'association', quad: 'quadrupole', dip: 'dipole' };
export const NEEDS = { hs: [], chain: ['hs'], disp: ['hs', 'chain'], assoc: ['hs', 'chain', 'disp'], quad: ['hs', 'chain', 'disp'], dip: ['hs', 'chain', 'disp'] };
/** The first n terms on (termsOf(TERMS.length): all of the model). */
export const termsOf = n => Object.fromEntries(TERMS.map((t, i) => [t, i < n]));
/** The terms of a page's settings, which hold one switch per term. */
export const termsFrom = st => Object.fromEntries(TERMS.map(t => [t, !!st[t]]));
/** Switch term t in the settings st, and with it what it needs (on) or what needs it (off). */
export function switchTerm(st, t, on) {
  st[t] = on;
  if (on) for (const n of NEEDS[t]) st[n] = true;
  else for (const u of TERMS) if (NEEDS[u].includes(t)) st[u] = false;
}
/** The last term that is on, in the order of TERMS; null for the ideal gas. */
export const newestOf = terms => [...TERMS].reverse().find(t => terms[t]) ?? null;
/** A short name for a set of terms. */
export function modelName(terms) {
  if (!terms.hs) return 'ideal gas';
  if (!terms.chain) return 'hard spheres';
  if (!terms.disp) return 'hard chains';
  return ['PC-SAFT', terms.assoc && 'association', terms.quad && 'quadrupole', terms.dip && 'dipole'].filter(Boolean).join(' + ');
}

/** Plot units: density in mol/L from Å⁻³, pressure in bar from Pa. */
export const molL = rho => rho * 1e30 / N_A / 1000;
export const fromMolL = c => c * 1000 * N_A / 1e30;
export const bar = p => p / 1e5;

/** The parameters the engine needs, from a page's settings; nD, nA, nS where the page sets the association sites itself. */
export const subOf = st => ({ m: st.m, sigma: st.sigma, eps: st.eps, kappa: st.kappa ?? 0, epsAB: st.epsAB ?? 0, Q: st.Q ?? 0, mu: st.mu ?? 0, scheme: st.scheme ?? '2B', ...(st.nD == null ? {} : { sites: { d: st.nD, a: st.nA ?? 0, s: st.nS ?? 0 } }) });

/**
 * Vapour and liquid from 0.35 Tc up to the critical point, closer together near the top where the envelope bends:
 * { crit, pts: [{ T, p, rhoV, rhoL }] } in K, Pa and Å⁻³, or null where the model has no liquid.
 */
export function envelope(sub, terms, n = 26) {
  const crit = critical(sub, terms);
  if (!crit) return null;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const T = crit.T * (1 - 0.65 * (1 - i / n) ** 2), s = saturation(sub, T, terms);
    if (s) pts.push({ T, p: s.p, rhoV: s.rhoV, rhoL: s.rhoL });
  }
  pts.push({ T: crit.T, p: crit.p, rhoV: crit.rho, rhoL: crit.rho });
  return { crit, pts };
}

/** The isotherm p(ρ) at T up to packing etaMax, and the coexistence at T if there is one: { rho[], p[], sat }. */
export function isotherm(sub, T, terms, etaMax = 0.55, n = 220) {
  const rho = [], p = [];
  for (let i = 0; i <= n; i++) {
    const eta = etaMax * (i / n) ** 1.5 + 1e-9, r = densityAt(sub, T, eta);
    rho.push(r); p.push(pressure(sub, T, r, terms));
  }
  return { rho, p, sat: saturation(sub, T, terms) };
}

/**
 * Each term of the model over the packing fraction at T: { eta[], a: { term: [] }, Z: { term: [] } }, with ã in kT per
 * molecule and its share ρ ∂ã/∂ρ of the compressibility factor.
 */
export function contributions(sub, T, terms, etaMax = 0.5, n = 120) {
  const eta = [], a = {}, Z = {}, off = [];   // off: where a polar term has left the range of its fit (pcsaft.js)
  for (const t of TERMS) { a[t] = []; Z[t] = []; }
    for (let i = 1; i <= n; i++) {
    const e = etaMax * i / n, r = densityAt(sub, T, e), h = 1e-4 * r;
    const lo = helmholtz(sub, T, r - h, terms), hi = helmholtz(sub, T, r + h, terms), at = helmholtz(sub, T, r, terms);
    eta.push(e); off.push(at.polarOff);
    for (const t of TERMS) { a[t].push(terms[t] ? at[t] : 0); Z[t].push(terms[t] ? r * (hi[t] - lo[t]) / (2 * h) : 0); }
  }
  return { eta, a, Z, off };
}

/** The temperature at which the vapour pressure is p (Pa), between 0.35 Tc and Tc; null outside. */
export function boilingAt(sub, terms, crit, p = 101325) {
  if (!crit || p >= crit.p) return null;
  let lo = 0.35 * crit.T, hi = crit.T;
  const at = T => saturation(sub, T, terms)?.p ?? crit.p;
  if (at(lo) > p) return null;
  for (let k = 0; k < 50; k++) { const T = (lo + hi) / 2; if (at(T) < p) lo = T; else hi = T; }
  return (lo + hi) / 2;
}

const R_GAS = 8.314462618;   // J/(mol K)

/**
 * The fluid at T (K) and p (bar), as a page shows it: the stable density, the phase it is in, Z, the fugacity
 * coefficient and the fugacity, the residual enthalpy (J/mol) and entropy at (p, T) (J/(mol K)), the isothermal
 * compressibility κT (1/Pa) and the thermal expansion αp (1/K). crit names
 * the phase; null where the model has no root.
 */
export function stateAt(sub, T, pBar, terms, crit) {
  const d = densityTP(sub, T, pBar * 1e5, terms);
  if (!d) return null;
  const r = residual(sub, T, d.rho, terms), lnphi = lnPhi(sub, T, d.rho, terms);
  const phase = !crit ? 'gas' : T >= crit.T ? (pBar * 1e5 >= crit.p ? 'supercritical' : 'gas') : d.rho > crit.rho ? 'liquid' : 'vapour';
  const resp = responses(sub, T, d.rho, terms);
  return { rho: d.rho, eta: d.eta, phase, Z: r.Z, phi: Math.exp(lnphi), f: pBar * Math.exp(lnphi), h: r.h * R_GAS * T, s: r.s * R_GAS, kappaT: resp.kappaT, alphaP: resp.alphaP };
}
/** The second virial coefficient at T, in cm³/mol. */
export function virial(sub, T, terms) {
  return secondVirial(sub, T, terms) * N_A * 1e-24;
}
/** The enthalpy of vaporisation at T, J/mol: the ideal-gas parts cancel, so it is the difference of the residual ones. */
export function vaporisation(sub, T, sat, terms) {
  if (!sat) return null;
  return (residual(sub, T, sat.rhoV, terms).h - residual(sub, T, sat.rhoL, terms).h) * R_GAS * T;
}

export { compressibility, helmholtz, pressure, saturation, critical, densityAt };
