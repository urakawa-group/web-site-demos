/**
 * PC-SAFT for mixtures, without the page: the residual Helmholtz energy of a
 * mixture, its pressure and fugacity coefficients, the density at T and p,
 * bubble points, the p-x-y diagram of a binary and its tie line at (T, p). The pure engine (pcsaft.js)
 * holds the universal constants; every equation here is the mixture form of
 * the same paper:
 *   hard chain and dispersion   Gross and Sadowski 2001, Appendix A (A.4 to A.19), kij in eq 24
 *   association                 Gross and Sadowski 2002, the cross terms by eqs 2 and 3 (Wolbach and Sandler)
 *   quadrupole                  Gross 2005, eqs 9 to 19
 *   dipole                      Gross and Vrabec 2006, eqs 8 to 16
 *
 * comps: a list of substances as in pcsaft.js ({ m, sigma, eps, kappa, epsAB, scheme, Q, mu }); x: mole
 * fractions; T in K; rho the number density of molecules in Å⁻³; kij a symmetric matrix (kij[i][j]).
 */
import { CONSTANTS as K, saturation } from './pcsaft.js';

export const K_B = 1.380649e-23;
const ALL = { hs: true, chain: true, disp: true, assoc: true, quad: true, dip: true };
const ETA_MAX = 0.7;

const diam = (c, T) => c.sigma * (1 - 0.12 * Math.exp(-3 * c.eps / T));
const etaOf = (comps, x, T, rho) => Math.PI / 6 * rho * comps.reduce((a, c, i) => a + x[i] * c.m * diam(c, T) ** 3, 0);
export const densityAtMix = (comps, x, T, eta) => eta / etaOf(comps, x, T, 1);
/** The coefficients of a perturbation integral for chain length m: c0 + (m−1)/m c1 + (m−1)/m (m−2)/m c2, at power n. */
const coef = (c0, c1, c2, m, n) => { const f1 = (m - 1) / m, f2 = f1 * (m - 2) / m; return c0[n] + f1 * c1[n] + f2 * c2[n]; };

/** Solves J d = g for a small dense system by Gaussian elimination with partial pivoting. */
function solve(J, g) {
  const n = g.length, A = J.map((r, i) => [...r, g[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    [A[c], A[piv]] = [A[piv], A[c]];
    for (let r = c + 1; r < n; r++) { const f = A[r][c] / A[c][c]; for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; }
  }
  const d = new Array(n);
  for (let r = n - 1; r >= 0; r--) { let v = A[r][n]; for (let k = r + 1; k < n; k++) v -= A[r][k] * d[k]; d[r] = v / A[r][r]; }
  return d;
}

/** ã^res of the mixture per molecule, in kT, by term: { hs, chain, disp, assoc, quad, dip, res, X }. */
export function helmholtzMix(comps, x, T, rho, kij, terms = ALL) {
  const n = comps.length, d = comps.map(c => diam(c, T));
  // A.8
  const z = [0, 1, 2, 3].map(k => Math.PI / 6 * rho * comps.reduce((a, c, i) => a + x[i] * c.m * d[i] ** k, 0));
  const eta = z[3], v = 1 - eta, mbar = comps.reduce((a, c, i) => a + x[i] * c.m, 0);
  // A.6 per segment, times the mean segment number (A.4)
  const perSeg = rho > 0 ? (3 * z[1] * z[2] / v + z[2] ** 3 / (z[3] * v * v) + (z[2] ** 3 / (z[3] * z[3]) - z[0]) * Math.log(v)) / z[0] : 0;
  const hs = terms.hs === false ? 0 : mbar * perSeg;
  // A.7: the pair correlation at contact of i and j
  const g = (i, j) => { const q = d[i] * d[j] / (d[i] + d[j]); return 1 / v + q * 3 * z[2] / (v * v) + q * q * 2 * z[2] * z[2] / v ** 3; };
  const chain = terms.chain ? -comps.reduce((a, c, i) => a + x[i] * (c.m - 1) * Math.log(g(i, i)), 0) : 0;
  const sij = (i, j) => (comps[i].sigma + comps[j].sigma) / 2;
  let disp = 0;
  if (terms.disp) {
    // A.16 to A.19 with the mean segment number; A.11; A.12 and A.13 with the combining rules of eq 24
    let I1 = 0, I2 = 0;
    for (let k = 6; k >= 0; k--) { I1 = I1 * eta + coef(K.A0, K.A1, K.A2, mbar, k); I2 = I2 * eta + coef(K.B0, K.B1, K.B2, mbar, k); }
    const C1 = 1 / (1 + mbar * (8 * eta - 2 * eta * eta) / v ** 4 + (1 - mbar) * (20 * eta - 27 * eta ** 2 + 12 * eta ** 3 - 2 * eta ** 4) / ((1 - eta) * (2 - eta)) ** 2);
    let s1 = 0, s2 = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const e = Math.sqrt(comps[i].eps * comps[j].eps) * (1 - (kij?.[i]?.[j] ?? 0)) / T, w = x[i] * x[j] * comps[i].m * comps[j].m * sij(i, j) ** 3;
      s1 += w * e; s2 += w * e * e;
    }
    disp = -2 * Math.PI * rho * I1 * s1 - Math.PI * rho * mbar * C1 * I2 * s2;
  }
  // association: every component's donors and acceptors share one X (2B: one of each, 4C: two of each); the cross
  // energy and volume by eqs 2 and 3 of Gross and Sadowski 2002; Δ with σij³ and the contact value g_ij
  let assoc = 0, X = comps.map(() => 1);
  const sites = comps.map(c => (c.kappa > 0 ? (c.scheme === '4C' ? 2 : 1) : 0));
  if (terms.assoc && sites.some(s => s) && rho > 0) {
    const D = comps.map((ci, i) => comps.map((cj, j) => {
      if (!sites[i] || !sites[j]) return 0;
      const kap = Math.sqrt(ci.kappa * cj.kappa) * (Math.sqrt(ci.sigma * cj.sigma) / sij(i, j)) ** 3, eab = (ci.epsAB + cj.epsAB) / 2;
      return sij(i, j) ** 3 * g(i, j) * kap * (Math.exp(eab / T) - 1);
    }));
    // X_i = 1 / (1 + ρ Σ_j x_j n_j X_j Δ_ij): a few damped substitutions, then Newton on
    // g_i = X_i (1 + ρ Σ_j x_j n_j X_j Δ_ij) − 1, whose Jacobian is diagonal plus X_i ρ x_k n_k Δ_ik
    const on = comps.map((_, i) => i).filter(i => sites[i]);
    const S = i => 1 + rho * on.reduce((a, j) => a + x[j] * sites[j] * X[j] * D[i][j], 0);
    for (let it = 0; it < 5; it++) X = X.map((Xi, i) => (sites[i] ? 0.5 * Xi + 0.5 / S(i) : 1));
    for (let it = 0; it < 50; it++) {
      const g = on.map(i => X[i] * S(i) - 1);
      const J = on.map(i => on.map(k => (i === k ? S(i) : 0) + X[i] * rho * x[k] * sites[k] * D[i][k]));
      const dX = solve(J, g);
      let step = 1;
      while (on.some((i, a) => X[i] - step * dX[a] <= 0)) step /= 2;   // X stays a fraction above zero
      on.forEach((i, a) => { X[i] -= step * dX[a]; });
      if (Math.max(...dX.map(Math.abs)) < 1e-14) break;
    }
    assoc = comps.reduce((a, _, i) => a + (sites[i] ? x[i] * 2 * sites[i] * (Math.log(X[i]) - X[i] / 2 + 0.5) : 0), 0);
  }
  // the quadrupole, Gross 2005 eqs 9 and 10 with mij = (mi mj)^(1/2), mijk = (mi mj mk)^(1/3), εij = (εi εj)^(1/2)
  let quad = 0;
  const qs = comps.map(c => (terms.quad && c.Q > 0 ? c.Q ** 2 * 1e-69 / (c.m * c.eps * 1.380658e-23 * c.sigma ** 5 * 1e-50) : 0));
  if (qs.some(q => q) && rho > 0) {
    let A2 = 0, A3 = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (!qs[i] || !qs[j]) continue;
      const mij = Math.sqrt(comps[i].m * comps[j].m), eij = Math.sqrt(comps[i].eps * comps[j].eps) / T;
      let J2 = 0; for (let k = 4; k >= 0; k--) J2 = J2 * eta + coef(K.QA0, K.QA1, K.QA2, mij, k) + coef(K.QB0, K.QB1, K.QB2, mij, k) * eij;
      A2 += x[i] * x[j] * (comps[i].eps / T) * (comps[j].eps / T) * comps[i].sigma ** 5 * comps[j].sigma ** 5 / sij(i, j) ** 7 * qs[i] * qs[j] * J2;
      for (let l = 0; l < n; l++) {
        if (!qs[l]) continue;
        const mijk = Math.cbrt(comps[i].m * comps[j].m * comps[l].m);
        let J3 = 0; for (let k = 4; k >= 0; k--) J3 = J3 * eta + coef(K.QC0, K.QC1, K.QC2, mijk, k);
        A3 += x[i] * x[j] * x[l] * (comps[i].eps / T) * (comps[j].eps / T) * (comps[l].eps / T) * comps[i].sigma ** 5 * comps[j].sigma ** 5 * comps[l].sigma ** 5
          / (sij(i, j) ** 3 * sij(i, l) ** 3 * sij(j, l) ** 3) * qs[i] * qs[j] * qs[l] * J3;
      }
    }
    A2 *= -Math.PI * 9 / 16 * rho; A3 *= 4 * Math.PI ** 2 / 3 * 27 / 64 * rho * rho;
    quad = A2 ? A2 / (1 - A3 / A2) : 0;   // no quadrupolar molecule present (x = 0)
  }
  // the dipole, Gross and Vrabec 2006 eqs 8 and 9, with mij and mijk capped at 2 (eqs 15 and 16)
  let dip = 0;
  const ms = comps.map(c => (terms.dip && c.mu > 0 ? c.mu ** 2 * 1e4 / 1.3807 / (c.m * c.eps * c.sigma ** 3) : 0));
  if (ms.some(q => q) && rho > 0) {
    let A2 = 0, A3 = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (!ms[i] || !ms[j]) continue;
      const mij = Math.min(Math.sqrt(comps[i].m * comps[j].m), 2), eij = Math.sqrt(comps[i].eps * comps[j].eps) / T;
      let J2 = 0; for (let k = 4; k >= 0; k--) J2 = J2 * eta + coef(K.DA0, K.DA1, K.DA2, mij, k) + coef(K.DB0, K.DB1, K.DB2, mij, k) * eij;
      A2 += x[i] * x[j] * (comps[i].eps / T) * (comps[j].eps / T) * comps[i].sigma ** 3 * comps[j].sigma ** 3 / sij(i, j) ** 3 * ms[i] * ms[j] * J2;
      for (let l = 0; l < n; l++) {
        if (!ms[l]) continue;
        const mijk = Math.min(Math.cbrt(comps[i].m * comps[j].m * comps[l].m), 2);
        let J3 = 0; for (let k = 4; k >= 0; k--) J3 = J3 * eta + coef(K.DC0, K.DC1, K.DC2, mijk, k);
        A3 += x[i] * x[j] * x[l] * (comps[i].eps / T) * (comps[j].eps / T) * (comps[l].eps / T) * comps[i].sigma ** 3 * comps[j].sigma ** 3 * comps[l].sigma ** 3
          / (sij(i, j) * sij(i, l) * sij(j, l)) * ms[i] * ms[j] * ms[l] * J3;
      }
    }
    A2 *= -Math.PI * rho; A3 *= -4 * Math.PI ** 2 / 3 * rho * rho;
    dip = A2 ? A2 / (1 - A3 / A2) : 0;
  }
  return { hs, chain, disp, assoc, quad, dip, X, res: hs + chain + disp + assoc + quad + dip };
}

/** Z = 1 + ρ ∂ã/∂ρ (A.22), the slope taken numerically. */
export function compressibilityMix(comps, x, T, rho, kij, terms = ALL) {
  const h = rho * 1e-5;
  return 1 + rho * (helmholtzMix(comps, x, T, rho + h, kij, terms).res - helmholtzMix(comps, x, T, rho - h, kij, terms).res) / (2 * h);
}
/** In Pa. */
export const pressureMix = (comps, x, T, rho, kij, terms = ALL) => compressibilityMix(comps, x, T, rho, kij, terms) * K_B * T * rho * 1e30;

/**
 * ln φ_i of every component: the residual chemical potential, the slope of N ã at fixed V and T with respect to the
 * amount of i, minus ln Z (A.32 and A.33). Taken numerically on N = x, V = 1/ρ. A liquid's Z is small and its
 * numerical slope loses digits, so a caller that knows the pressure passes Z = p/(ρkT) instead.
 */
export function lnPhiMix(comps, x, T, rho, kij, terms = ALL, Zknown) {
  const V = 1 / rho, F = N => { const tot = N.reduce((a, b) => a + b, 0); return tot * helmholtzMix(comps, N.map(v => v / tot), T, tot / V, kij, terms).res; };
  const Z = Zknown ?? compressibilityMix(comps, x, T, rho, kij, terms);
  return x.map((_, i) => {
    const h = 1e-6, up = x.slice(), dn = x.slice(); up[i] += h; dn[i] -= h;
    return (F(up) - F(dn)) / (2 * h) - Math.log(Z);
  });
}

/**
 * The densities at T and p (Pa) for composition x: every root on a log grid of the packing, closed by bisection.
 * which: 'V' the lowest, 'L' the highest, 'stable' the one with the lower Gibbs energy (Σ x ln φ). null where none.
 */
export function densityMix(comps, x, T, p, kij, which = 'stable', terms = ALL, guess) {
  if (guess && which !== 'stable') {
    // Newton on ln ρ from the last root; kept only where it lands on a mechanically stable root (dp/dρ > 0)
    let r = guess, close = 0;
    for (let it = 0; it < 30; it++) {
      const h = 1e-6, pr = pressureMix(comps, x, T, r, kij, terms), dp = (pressureMix(comps, x, T, r * (1 + h), kij, terms) - pr) / h;
      if (!(dp > 0)) break;
      const step = Math.max(-0.5, Math.min(0.5, (p - pr) / dp));
      r *= Math.exp(step);
      // a liquid's μ moves with dp/dlnρ, so take two more steps once close: the pressure's own rounding sets the floor
      if (Math.abs(step) < 1e-9 && ++close > 2) return r;
    }
  }
  const N = 140, lo = Math.log(1e-12), hi = Math.log(ETA_MAX), at = i => Math.exp(lo + (hi - lo) * i / N);
  const f = e => pressureMix(comps, x, T, densityAtMix(comps, x, T, e), kij, terms) - p;
  const roots = [];
  let a = at(0), fa = f(a);
  for (let i = 1; i <= N; i++) {
    const b = at(i), fb = f(b);
    if ((fa > 0) !== (fb > 0)) {
      let l = a, r = b, fl = fa;
      for (let k = 0; k < 80; k++) { const m = Math.sqrt(l * r), fm = f(m); if ((fm > 0) === (fl > 0)) { l = m; fl = fm; } else r = m; if (r / l - 1 < 1e-13) break; }
      roots.push(densityAtMix(comps, x, T, Math.sqrt(l * r)));
    }
    a = b; fa = fb;
  }
  if (!roots.length) return null;
  if (which === 'V') return roots[0];
  if (which === 'L') return roots[roots.length - 1];
  const G = r => lnPhiMix(comps, x, T, r, kij, terms, p / (K_B * T * r * 1e30)).reduce((s, v, i) => s + x[i] * v, 0);
  return roots.reduce((u, w) => (G(w) < G(u) ? w : u));
}

const phiAt = (comps, x, T, rho, p, kij, terms) => lnPhiMix(comps, x, T, rho, kij, terms, p / (K_B * T * rho * 1e30));

/**
 * The bubble point at T of a liquid x: { p (Pa), y, rhoL, rhoV }, started from a guess { p, y, rhoL?, rhoV? }.
 * A few successive substitutions on K = φL/φV, then Newton on (ln p, ln K) with a numerical Jacobian, updated by Broyden:
 *   F_i = ln K_i + ln φV_i(y) − ln φL_i(x) = 0,   F_n = Σ x_i K_i − 1 = 0,   y = K x / Σ K x.
 * null where it does not converge, falls onto the trivial solution y = x, or lands past the mixture critical point
 * (the liquid lighter than the vapour).
 */
export function bubblePoint(comps, x, T, kij, guess, terms = ALL) {
  const n = x.length;
  let rL = guess.rhoL, rV = guess.rhoV;
  const F = v => {
    const p = Math.exp(v[0]), Kv = v.slice(1).map(Math.exp), S = Kv.reduce((a, k, i) => a + k * x[i], 0), y = Kv.map((k, i) => k * x[i] / S);
    const L = densityMix(comps, x, T, p, kij, 'L', terms, rL), V = densityMix(comps, y, T, p, kij, 'V', terms, rV);
    if (!L || !V) return null;
    const fL = phiAt(comps, x, T, L, p, kij, terms), fV = phiAt(comps, y, T, V, p, kij, terms);
    return { r: [...fL.map((f, i) => v[i + 1] + fV[i] - f), S - 1], L, V, y, p, fL, fV };
  };
  // successive substitution to get near
  let v = [Math.log(guess.p), ...guess.y.map((yi, i) => Math.log(Math.max(yi, 1e-12) / Math.max(x[i], 1e-12)))];
  let f = null;
  for (let it = 0; it < 3; it++) {
    f = F(v); if (!f) return null; rL = f.L; rV = f.V;
    const Kv = f.fL.map((g, i) => Math.exp(g - f.fV[i])), S = Kv.reduce((a, k, i) => a + k * x[i], 0);
    v = [v[0] + Math.log(S), ...Kv.map(Math.log)];
  }
  // Newton with the Jacobian taken once by differences, then kept up to date by Broyden's rank-one update
  let J = null, fr = null, dv = null;
  for (let it = 0; it < 40; it++) {
    f = F(v); if (!f) return null; rL = f.L; rV = f.V;
    if (Math.max(...f.r.map(Math.abs)) < 1e-9) {
      // the trivial solution (one phase, not two), or past the mixture critical point, where the phase of
      // composition x is the lighter one: that is a dew point, not a bubble point
      if (rL / rV - 1 < 1e-3) return null;
      return { p: f.p, y: f.y, rhoL: rL, rhoV: rV };
    }
    if (J && it % 8) {
      // J += (Δf − J Δv) Δvᵀ / (Δvᵀ Δv)
      const df = f.r.map((r, i) => r - fr[i]), Jdv = J.map(row => row.reduce((a, c, j) => a + c * dv[j], 0)), dd = dv.reduce((a, c) => a + c * c, 0);
      if (dd > 0) J = J.map((row, i) => row.map((c, j) => c + (df[i] - Jdv[i]) * dv[j] / dd));
    } else {
      const h = 1e-6;
      J = f.r.map(() => new Array(n + 1));
      for (let j = 0; j <= n; j++) {
        const w = v.slice(); w[j] += h; const g = F(w); if (!g) return null;
        g.r.forEach((rv, i) => { J[i][j] = (rv - f.r[i]) / h; });
      }
    }
    const d = solve(J, f.r), big = Math.max(...d.map(Math.abs)), step = big > 0.5 ? 0.5 / big : 1;
    dv = d.map(c => -step * c); fr = f.r;
    v = v.map((vi, i) => vi + dv[i]);
    if (!v.every(Number.isFinite)) return null;
  }
  return null;
}

/**
 * The p-x-y diagram of a binary at T: bubble points stepped along x₁ from each pure end that is below its own
 * critical temperature, each solved from the one before. A branch ends where the steps no longer converge, which
 * is the mixture critical point (or a pure end the other branch reaches); a branch that ends close to it (ρL/ρV below
 * 1.1) is closed there by a point with x = y, marked crit. Returns branches of { x, y, p, rhoL, rhoV, crit? } with x
 * and y the mole fractions of component 1, sorted by x.
 */
export function pxy(comps, T, kij, terms = ALL, n = 40) {
  const branches = [];
  for (const end of [0, 1]) {
    const sat = saturation(comps[end], T, terms);
    if (!sat) continue;
    const xs = end === 0 ? 1 : 0, dir = end === 0 ? -1 : 1;   // x₁ of this end, and the way into the mixture
    if (branches.some(b => b.some(q => Math.abs(q.x - xs) < 1e-9))) continue;   // the other branch got here already
    const pure = [xs, 1 - xs];
    let last = bubblePoint(comps, pure, T, kij, { p: sat.p, y: pure, rhoL: sat.rhoL, rhoV: sat.rhoV }, terms);
    if (!last) continue;
    const pts = [{ x: xs, y: xs, p: last.p, rhoL: last.rhoL, rhoV: last.rhoV }];
    let x = xs, step = 1 / n;
    while (step > 1 / (64 * n)) {
      const xn = Math.min(1, Math.max(0, x + dir * step));
      if (xn === x) break;
      const r = bubblePoint(comps, [xn, 1 - xn], T, kij, last, terms);
      if (r && (xn === 0 || xn === 1 || Math.abs(r.y[0] - xn) > 1e-6)) {   // y = x only at a pure end
         x = xn; last = r; pts.push({ x, y: r.y[0], p: r.p, rhoL: r.rhoL, rhoV: r.rhoV }); step = Math.min(step * 1.5, 1 / n); }
      else step /= 2;
    }
    // where the steps stop just short of the critical point, close the loop there: x and y meet
    const tip = pts.at(-1);
    if (pts.length > 1 && tip.rhoL / tip.rhoV < 1.1) { const xc = (tip.x + tip.y) / 2; pts.push({ x: xc, y: xc, p: tip.p, rhoL: tip.rhoL, rhoV: tip.rhoV, crit: true }); }
    branches.push(pts.sort((u, v) => u.x - v.x));
  }
  return branches;
}

/**
 * The tie line of a binary at T and p, read off the p-x-y branches and refined by the secant method on x₁:
 * { x, y, rhoL, rhoV }, or null where p crosses no branch (one phase).
 */
export function tieLine(comps, T, p, kij, branches, terms = ALL) {
  for (const b of branches) for (let i = 1; i < b.length; i++) {
    const u = b[i - 1], w = b[i];
    if ((u.p - p) * (w.p - p) > 0) continue;
    let x0 = u.x, f0 = u.p - p, x1 = w.x, f1 = w.p - p, g = w;
    for (let it = 0; it < 30; it++) {
      if (Math.abs(f1) < 1e-9 * p) break;
      const x = Math.min(Math.max(x1 - f1 * (x1 - x0) / (f1 - f0), Math.min(u.x, w.x)), Math.max(u.x, w.x));
      const r = bubblePoint(comps, [x, 1 - x], T, kij, { p: g.p, y: [g.y, 1 - g.y], rhoL: g.rhoL, rhoV: g.rhoV }, terms);
      if (!r) return null;
      x0 = x1; f0 = f1; x1 = x; f1 = r.p - p; g = { p: r.p, y: r.y[0], rhoL: r.rhoL, rhoV: r.rhoV };
    }
    return { x: x1, y: g.y, rhoL: g.rhoL, rhoV: g.rhoV };
  }
  return null;
}

/** A feed z₁ on a tie line: the vapour fraction β by the lever rule; below 0 the feed is all liquid, above 1 all vapour. */
export const leverRule = (z1, tie) => (z1 - tie.x) / (tie.y - tie.x);
