/**
 * What the PC-SAFT pages draw, computed from pcsaft.js: the steps of the
 * model, the phase envelope, an isotherm, the contributions over density.
 * No document in here, so tests/claims.mjs can check what the case texts say.
 */
import { helmholtz, compressibility, pressure, saturation, critical, densityAt, N_A } from './pcsaft.js';

/**
 * The terms of the model, in the order they build on each other. Each is on or off; a term needs the ones in
 * NEEDS (the chain bonds hard spheres, dispersion is a perturbation around the hard chain, association and the
 * quadrupole are added to PC-SAFT with dispersion), so switching one on switches those on, and switching one
 * off switches off what needs it.
 */
export const TERMS = ['hs', 'chain', 'disp', 'assoc', 'quad'];
export const TERM_NAME = { hs: 'hard sphere', chain: 'chain', disp: 'dispersion', assoc: 'association', quad: 'quadrupole' };
export const NEEDS = { hs: [], chain: ['hs'], disp: ['hs', 'chain'], assoc: ['hs', 'chain', 'disp'], quad: ['hs', 'chain', 'disp'] };
/** The first n terms on: used where all of the model is wanted (termsOf(5)). */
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
  return ['PC-SAFT', terms.assoc && 'association', terms.quad && 'quadrupole'].filter(Boolean).join(' + ');
}

/** Plot units: density in mol/L from Å⁻³, pressure in bar from Pa. */
export const molL = rho => rho * 1e30 / N_A / 1000;
export const fromMolL = c => c * 1000 * N_A / 1e30;
export const bar = p => p / 1e5;

/** The parameters the engine needs, from a page's settings. */
export const subOf = st => ({ m: st.m, sigma: st.sigma, eps: st.eps, kappa: st.kappa ?? 0, epsAB: st.epsAB ?? 0, Q: st.Q ?? 0 });

/**
 * Vapour and liquid from 0.45 Tc up to the critical point, closer together near the top where the envelope bends:
 * { crit, pts: [{ T, p, rhoV, rhoL }] } in K, Pa and Å⁻³, or null where the model has no liquid.
 */
export function envelope(sub, terms, n = 26) {
  const crit = critical(sub, terms);
  if (!crit) return null;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const T = crit.T * (1 - 0.55 * (1 - i / n) ** 2), s = saturation(sub, T, terms);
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
  const eta = [], a = {}, Z = {};
  for (const t of TERMS) { a[t] = []; Z[t] = []; }
  const key = { hs: 'hs', chain: 'chain', disp: 'disp', assoc: 'assoc', quad: 'quad' };
  for (let i = 1; i <= n; i++) {
    const e = etaMax * i / n, r = densityAt(sub, T, e), h = 1e-4 * r;
    const lo = helmholtz(sub, T, r - h, terms), hi = helmholtz(sub, T, r + h, terms), at = helmholtz(sub, T, r, terms);
    eta.push(e);
    for (const t of TERMS) { a[t].push(terms[t] ? at[key[t]] : 0); Z[t].push(terms[t] ? r * (hi[key[t]] - lo[key[t]]) / (2 * h) : 0); }
  }
  return { eta, a, Z };
}

/** The temperature at which the vapour pressure is p (Pa), between 0.45 Tc and Tc; null outside. */
export function boilingAt(sub, terms, crit, p = 101325) {
  if (!crit || p >= crit.p) return null;
  let lo = 0.45 * crit.T, hi = crit.T;
  const at = T => saturation(sub, T, terms)?.p ?? crit.p;
  if (at(lo) > p) return null;
  for (let k = 0; k < 50; k++) { const T = (lo + hi) / 2; if (at(T) < p) lo = T; else hi = T; }
  return (lo + hi) / 2;
}

export { compressibility, helmholtz, pressure, saturation, critical, densityAt };
