/**
 * PC-SAFT density functional theory of a pure fluid in a pore, without the page: the density profile between the
 * walls and how much the pore holds, at the temperature and the pressure of the bulk fluid outside.
 *
 * The functional is the one of dft.js (Sauer and Gross 2017, as FeOs 0.11 implements it). Here it meets a wall:
 *   geometry   'slit' (two flat walls, size = their distance H), 'cylinder' and 'sphere' (size = the radius R);
 *              the profile depends on one coordinate, z from the middle of the slit or r from the axis or centre
 *   wall       { kind, sigma, eps, rho }: 'hard' (no fluid centre closer to the wall than σ_sf), 'lj93' (a
 *              Lennard-Jones solid of density rho, integrated: the 9-3 potential) or 'steele' (layers of a
 *              Lennard-Jones solid 3.35 Å apart: the 10-4-3 potential of Steele); sigma in Å, eps as ε/k in K,
 *              rho in Å⁻³. Fluid and solid combine as σ_sf = (σ + σ_ss)/2 and ε_sf = (ε ε_ss)^½.
 * The potentials in a cylinder and in a sphere are the same solids integrated around the curved wall, in the
 * closed forms FeOs 0.11 uses (external_potential.rs); every segment of a molecule feels the wall, hence the m.
 *
 * Weighted densities, by geometry:
 *   slit       the planar kernels of dft.js, with nothing beyond the walls
 *   sphere     each kernel as a matrix, exact for a density that is level within each grid cell; the normal component
 *              follows from n_V2 = −∇n_3
 *   cylinder   each kernel as a matrix, from a quadrature over the sphere around every grid point
 * Euler-Lagrange for chains of m segments: m ln ρ(x) = μ − c(x) − V(x), with c = δF_res/δρ, solved by Picard steps
 * with Anderson mixing.
 *
 * sub as in pcsaft.js, T in K, p in Pa. Lengths in Å, densities in molecules per Å³, energies in kT.
 * tests/engines.mjs checks the profiles and the amounts against FeOs.
 */
import { helmholtz, compressibility, diameter, densityTP, saturation } from './pcsaft.js';
import { functional, planarOps, kernelsFor, reach, anderson, PSI } from './dft.js';

export const GEOMETRIES = ['slit', 'cylinder', 'sphere'];
export const WALLS = ['hard', 'lj93', 'steele'];
const DELTA = 3.35;   // Å, the distance between the layers of the solid in Steele's potential
export const V_MAX = 50;   // kT: above this the wall counts as closed, as in FeOs
const LOOSE = 1e-6, RAMP = [0.2, 0.4, 0.6, 0.8, 0.9, 1];   // when the direct solve ends above LOOSE: the parts of the wall's attraction to go through
const STEP = 0.3, PULL = 3;   // the solver: the largest change of ln ρ in one step, and the deepest well the first guess follows, in kT

/* ---------------------------------------------------------------------------
   The wall potential, per molecule, as ε/k in K
   --------------------------------------------------------------------------- */
const GAMMA_RATIO = { 3: 1.329340388179137 / 2, 6: 52.34277778455352 / 120 };   // Γ(n − ½)/Γ(n)
/** The truncated hypergeometric series of the cylinder potentials, as FeOs writes them out (to x⁸). */
const SERIES_PHI = { 3: [1, 3 / 4, 3 / 64, -1 / 256, -15 / 16384], 6: [1, 63 / 4, 2205 / 64, 3675 / 256, 11025 / 16384] };
const SERIES_PSI = { 3: [1, 9 / 4, 9 / 64, 1 / 256, 9 / 16384], 6: [1, 81 / 4, 3969 / 64, 11025 / 256, 99125 / 16384] };
const series = (c, x) => { const x2 = x * x; return c[0] + x2 * (c[1] + x2 * (c[2] + x2 * (c[3] + x2 * c[4]))); };
const phiCyl = (n, x, s) => (1 - x * x) ** (3 - 2 * n) * 4 * Math.sqrt(Math.PI) / (2 * n - 3) * s ** (2 * n - 3) * GAMMA_RATIO[n] * series(SERIES_PHI[n], x);
const psiCyl = (n, x, s) => (1 - x * x) ** (2 - 2 * n) * 4 * Math.sqrt(Math.PI) * GAMMA_RATIO[n] * s ** (2 * n - 2) * series(SERIES_PSI[n], x);
/** Σ over i < n of σⁿ / (Rⁱ (R ∓ r)ⁿ⁻ⁱ), both signs: the sphere potentials. */
function sumSphere(n, r, sigma, R) {
  let s = 0;
  for (let i = 0; i < n; i++) s += sigma ** n / (R ** i * (R - r) ** (n - i)) + sigma ** n / (R ** i * (R + r) ** (n - i));
  return s;
}
/** One flat wall at distance z. */
function flatWall(kind, m, sig, eps, rho, z) {
  if (kind === 'hard') return z < sig ? Infinity : 0;
  if (!(z > 0)) return Infinity;
  if (kind === 'lj93') return 2 * Math.PI * m * eps * sig ** 3 * rho / 45 * (2 * (sig / z) ** 9 - 15 * (sig / z) ** 3);
  return 2 * Math.PI * m * eps * sig * sig * DELTA * rho * (0.4 * (sig / z) ** 10 - (sig / z) ** 4 - sig ** 4 / (3 * DELTA * (z + 0.61 * DELTA) ** 3));
}
/**
 * The potential of the walls on one molecule at x (z from the middle of a slit of width size, or r from the axis
 * of a cylinder or the centre of a sphere of radius size), as V/k in K; Infinity in the wall.
 */
export function wallPotential(geo, size, wall, sub, x) {
  const { kind } = wall, m = sub.m, sig = (sub.sigma + wall.sigma) / 2, eps = Math.sqrt(sub.eps * wall.eps), rho = wall.rho;
  if (geo === 'slit') {
    const h = size / 2;
    return Math.abs(x) >= h ? Infinity : flatWall(kind, m, sig, eps, rho, h + x) + flatWall(kind, m, sig, eps, rho, h - x);
  }
  const R = size, r = Math.max(Math.abs(x), 1e-6);   // the closed forms divide by r: next to the centre instead of on it
  if (r >= R) return Infinity;
  if (kind === 'hard') return r > R - sig ? Infinity : 0;
  if (geo === 'cylinder') {
    if (kind === 'lj93') return 2 * Math.PI * m * eps * sig ** 3 * rho * (phiCyl(6, r / R, sig / R) - phiCyl(3, r / R, sig / R));
    const Rd = R + 0.61 * DELTA;
    return 2 * Math.PI * m * eps * sig * sig * DELTA * rho * (psiCyl(6, r / R, sig / R) - psiCyl(3, r / R, sig / R) - sig / DELTA * phiCyl(3, r / Rd, sig / Rd));
  }
  if (kind === 'lj93') {
    return Math.PI * m * eps * rho * (sig ** 12 / 90 * ((r - 9 * R) / (r - R) ** 9 - (r + 9 * R) / (r + R) ** 9) - sig ** 6 / 3 * ((r - 3 * R) / (r - R) ** 3 - (r + 3 * R) / (r + R) ** 3)) / r;
  }
  const Rd = R + 0.61 * DELTA;
  return 2 * Math.PI * m * eps * sig * sig * DELTA * rho * (0.4 * sumSphere(10, r, sig, R) - sumSphere(4, r, sig, R)
    - sig / (3 * DELTA) * (sig ** 3 / (Rd - r) ** 3 + sig ** 3 / (Rd + r) ** 3 + 1.5 * sumSphere(3, r, sig, Rd)));
}

/* ---------------------------------------------------------------------------
   Weighted densities in each geometry: { conv(name), back(g, name) } for functional() of dft.js
   --------------------------------------------------------------------------- */
/** A slit: the planar sums, with nothing beyond the walls. ext is filled by the caller before every use. */
function slitOps(n, K, pad) {
  const ext = new Float64Array(n + 2 * pad);
  return { ...planarOps(ext, pad, n, K, 'zero'), load: rho => ext.set(rho, pad) };
}

/**
 * A sphere. For a profile that depends on r only, r n(r) = ∫ r′ ρ(r′) [w(r − r′) − w(r + r′)] dr′ with w the planar
 * kernel (the sphere seen from a plane). With the density level within each grid cell the integral over a cell is
 * exact: with F0 = ∫ w ds and F1 = ∫ s w ds,
 *   ∫ r′ w(r − r′) dr′ = [r F0 − F1] over s = r − r′,   ∫ r′ w(r + r′) dr′ = [F1 − r F0] over s = r + r′,
 * each on the part of the cell within reach, |s| < R. The normal component is n_V2 = −dn_3/dr = n_3/r + the same
 * sum with the kernel 2πs.
 */
function sphereMatrix(n, dr, R, F0, F1) {
  const M = new Float64Array(n * n), span = (F, lo, hi) => (hi > lo ? F(hi) - F(lo) : 0), cut = v => Math.min(Math.max(v, -R), R);
  for (let i = 0; i < n; i++) {
    const r = (i + 0.5) * dr;
    for (let j = 0; j < n; j++) {
      const a = j * dr, b = a + dr;
      if (a > r + R || b < r - R) continue;
      const lo1 = cut(r - b), hi1 = cut(r - a), lo2 = cut(r + a), hi2 = cut(r + b);
      M[i * n + j] = (r * span(F0, lo1, hi1) - span(F1, lo1, hi1) - (span(F1, lo2, hi2) - r * span(F0, lo2, hi2))) / r;
    }
  }
  return M;
}
const PI = Math.PI;
export const sphereShell = (n, dr, R) => sphereMatrix(n, dr, R, s => 2 * PI * R * s, s => PI * R * s * s);
export const sphereBall = (n, dr, R) => sphereMatrix(n, dr, R, s => PI * (R * R * s - s ** 3 / 3), s => PI * (R * R * s * s / 2 - s ** 4 / 4));
export function sphereNormal(n, dr, R) {
  const M = sphereMatrix(n, dr, R, s => PI * s * s, s => 2 * PI * s ** 3 / 3), B = sphereBall(n, dr, R);
  for (let i = 0; i < n; i++) for (let j = 0, r = (i + 0.5) * dr; j < n; j++) M[i * n + j] += B[i * n + j] / r;
  return M;
}

/** Gauss-Legendre nodes and weights on [0, 1]. */
function gauss(n) {
  const x = [], w = [];
  for (let i = 0; i < n; i++) {
    let t = Math.cos(Math.PI * (i + 0.75) / (n + 0.5)), dp = 1;
    for (let it = 0; it < 50; it++) {
      let p0 = 1, p1 = t;
      for (let k = 2; k <= n; k++) [p0, p1] = [p1, ((2 * k - 1) * t * p1 - (k - 1) * p0) / k];
      dp = n * (t * p1 - p0) / (t * t - 1);
      const dt = p1 / dp; t -= dt;
      if (Math.abs(dt) < 1e-15) break;
    }
    x.push((t + 1) / 2); w.push(1 / ((1 - t * t) * dp * dp));
  }
  return { x, w };
}
const QUAD = { polar: gauss(20), radial: gauss(16), turn: 40 };
/**
 * A cylinder: the average of ρ(r) over a sphere of radius R around a point at distance r_i from the axis, as a row
 * of a matrix. A point of the sphere at polar angle α from the axis and turned by θ lies at
 * r′ = (r_i² + s² + 2 r_i s cos θ)^½ from the axis, s = R sin α; the density there is read between the two grid
 * points next to r′. kind 'shell' sums over the surface (R² dΩ), 'normal' weighs it with the outward normal's
 * component along −r, 'ball' also sums over the radius.
 */
export function cylinderMatrix(n, dr, R, kind) {
  const M = new Float64Array(n * n), { polar, radial, turn } = QUAD;
  const radii = kind === 'ball' ? radial.x.map((x, k) => [x * R, radial.w[k] * R * (x * R) ** 2]) : [[R, R * R]];
  for (let i = 0; i < n; i++) {
    const ri = (i + 0.5) * dr, row = i * n;
    for (const [s0, ws] of radii) for (let a = 0; a < polar.x.length; a++) {
      // cos α on [0, 1] stands for both halves of the sphere; θ on [0, π] for both sides
      const sinA = Math.sqrt(1 - polar.x[a] ** 2), s = s0 * sinA, wa = ws * 2 * polar.w[a] * 2 * Math.PI / turn;
      for (let b = 0; b < turn; b++) {
        const cosT = Math.cos(Math.PI * (b + 0.5) / turn), rp = Math.sqrt(ri * ri + s * s + 2 * ri * s * cosT);
        const w = kind === 'normal' ? -wa * sinA * cosT : wa, t = rp / dr - 0.5, j = Math.floor(t), f = t - j;
        // below the first grid point the profile is level (it is even about the axis); beyond the last it is empty
        if (j < 0) M[row] += w; else { if (j < n) M[row + j] += w * (1 - f); if (j + 1 < n) M[row + j + 1] += w * f; }
      }
    }
  }
  return M;
}
/** The six kernels of the functional as matrices, for a cylinder or a sphere; kept for the last grid only (they are large). */
const matrixCache = new Map();
function matricesFor(geo, n, dr, d) {
  const key = `${geo}/${n}/${dr}/${d}`;
  if (!matrixCache.has(key)) {
    const make = geo === 'sphere' ? { shell: sphereShell, ball: sphereBall, normal: sphereNormal } : { shell: (...a) => cylinderMatrix(...a, 'shell'), ball: (...a) => cylinderMatrix(...a, 'ball'), normal: (...a) => cylinderMatrix(...a, 'normal') };
    matrixCache.clear();
    matrixCache.set(key, { shell: make.shell(n, dr, d / 2), ball: make.ball(n, dr, d / 2), normal: make.normal(n, dr, d / 2), cshell: make.shell(n, dr, d), cball: make.ball(n, dr, d), att: make.ball(n, dr, PSI * d) });
  }
  return matrixCache.get(key);
}
/**
 * The operators of a curved pore: a weighted density is a matrix times the profile; the functional derivative is
 * the transposed sum under the volume element, w = r (cylinder) or r² (sphere).
 */
function matrixOps(M, n, w) {
  let dens = null;
  return {
    load: rho => { dens = rho; },
    conv: name => { const A = M[name], out = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = 0, o = i * n; j < n; j++) s += A[o + j] * dens[j]; out[i] = s; } return out; },
    back: (g, name) => { const A = M[name], out = new Float64Array(n); for (let i = 0; i < n; i++) { const gi = g[i] * w[i]; if (gi !== 0) for (let j = 0, o = i * n; j < n; j++) out[j] += A[o + j] * gi; } return out.map((v, j) => v / w[j]); },
  };
}

/* ---------------------------------------------------------------------------
   The fluid in the pore
   --------------------------------------------------------------------------- */
/** The bulk fluid outside at T and p: its density and its chemical potential μ/kT = ln ρ + ã_res + Z − 1. */
export function bulkAt(sub, T, p) {
  const b = densityTP(sub, T, p);
  if (!b) return null;
  return { rho: b.rho, mu: Math.log(b.rho) + helmholtz(sub, T, b.rho).res + compressibility(sub, T, b.rho) - 1 };
}

/**
 * The fluid in a pore at T and p of the bulk: { x, rho, V (in kT), bulk, amount, mean, omega, iterations, error, X }.
 * pore: { geo, size, wall }. x is z (slit) or r, on the points where the pore is open. amount: molecules per Å² of
 * one slit, per Å of cylinder, or per sphere; mean: the amount over the geometric volume of the pore (size H, or
 * radius R), in Å⁻³; omega: the grand potential in kT, for the same piece of pore. opts: start ('empty', from the
 * gas, or 'filled', from the liquid, or the ln ρ of an earlier result on the same grid), dz, tol, maxIter,
 * trace(iteration, error). Returns null where there is no bulk state.
 */
export function poreAt(sub, T, p, pore, opts = {}) {
  const bulk = bulkAt(sub, T, p);
  if (!bulk) return null;
  const { geo, size, wall } = pore, m = sub.m, d = diameter(sub, T);
  const dz = opts.dz ?? 0.1, margin = opts.margin ?? PSI * d + 3 * dz, flat = geo === 'slit';
  const L = flat ? size + 2 * margin : size + margin, n = Math.round(L / dz);
  const x = Float64Array.from({ length: n }, (_, i) => (flat ? -L / 2 : 0) + (i + 0.5) * dz);
  const V = Float64Array.from(x, v => wallPotential(geo, size, wall, sub, v) / T);
  const open = []; for (let i = 0; i < n; i++) if (V[i] < V_MAX) open.push(i);
  if (!open.length) return null;
  const K = kernelsFor(d, dz), pad = reach(K) + 2;
  const ops = flat ? slitOps(n, K, pad) : matrixOps(matricesFor(geo, n, dz, d), n, geo === 'sphere' ? x.map(v => v * v) : x);
  const vol = flat ? () => dz : geo === 'cylinder' ? i => 2 * Math.PI * x[i] * dz : i => 4 * Math.PI * x[i] * x[i] * dz;
  const rho = new Float64Array(n), memo = {};
  const at = xs => { rho.fill(0); open.forEach((i, k) => { rho[i] = Math.exp(xs[k]); }); ops.load(rho); return functional(sub, T, rho, ops, memo); };
  // the start: the gas pulled in by the wall, or the liquid; never denser than the liquid at T (or a packing of 0.45)
  const sat = saturation(sub, T), top = Math.log(sat ? sat.rhoL : 0.45 * 6 / (Math.PI * m * d ** 3));
  // open points right at a wall are pushed out, also in the start
  const guess = kind => Float64Array.from(open, i => (kind === 'filled' && sat ? top - Math.max(V[i], 0) / m : Math.min(Math.log(bulk.rho) - Math.max(V[i], -PULL) / m, top)));
  const first = opts.start instanceof Float64Array && opts.start.length === open.length ? Float64Array.from(opts.start) : guess(opts.start);
  const { tol = 1e-9, maxIter = 1500, M = 6, trace } = opts;
  let it = 0;
  /** Picard steps with Anderson mixing from x0 in the wall potential W: { x, err }, the best profile met. */
  const relax = (W, x0) => {
    const G = v => { const { c } = at(v); return Float64Array.from(open, (i, k) => (bulk.mu - c[i] - W[i]) / m); };
    let xs = x0, beta = opts.beta ?? 0.1, hist = [], best = { err: Infinity, x: x0 }, stall = 0, retries = 0;
    for (let n0 = it; it - n0 < maxIter; it++) {
      const gx = G(xs), fine = gx.every(Number.isFinite);
      let res = null;
      if (fine) {
        res = Float64Array.from(gx, (v, k) => v - xs[k]);
        let a = 0, b = 0;
        for (let k = 0; k < res.length; k++) { const r = Math.exp(xs[k]); a += (r * res[k]) ** 2; b += r * r; }
        const err = Math.sqrt(a / b);
        if (trace && it % 25 === 0) trace(it, err);
        if (err < best.err) { best = { err, x: Float64Array.from(xs) }; stall = 0; } else stall++;
        if (err < tol) break;
      }
      if (!fine || stall > 60) {
        // a step too far (a weighted packing above 1), or no progress: back to the best profile with a third of the step
        if (best.err === Infinity || ++retries > 3) break;
        beta /= 3; hist = []; stall = 0; xs = Float64Array.from(best.x); continue;
      }
      hist.push({ x: Float64Array.from(xs), r: res });
      if (hist.length > M) hist.shift();
      // no point moves by more than STEP in ln ρ at once: next to a strong wall a free step overshoots the packing
      const next = anderson(hist, beta);
      xs = Float64Array.from(next, (v, k) => xs[k] + Math.min(Math.max(v - xs[k], -STEP), STEP));
    }
    return best;
  };
  // from the start asked for; where that leads nowhere (the branch has ended: a filled pore that empties, an
  // empty one that fills), from the other side. A strong wall has its attraction switched on in steps.
  let best = { err: Infinity, x: first };
  for (const x0 of [first, guess(opts.start === 'filled' ? 'empty' : 'filled')]) {
    let b = relax(V, x0);
    if (!(b.err < LOOSE)) {
      let xs = x0;
      for (const part of RAMP) { b = relax(V.map(v => (v < 0 ? part * v : v)), xs); if (b.err === Infinity) break; xs = b.x; }
    }
    if (b.err < best.err) best = b;
    if (best.err < LOOSE) break;
  }
  if (best.err === Infinity) return null;
  const { phi } = at(best.x);
  let amount = 0, omega = 0;
  for (let i = 0; i < n; i++) {
    const r = rho[i], w = vol(i);
    amount += w * r;
    omega += w * ((r > 0 ? m * r * (Math.log(r) - 1) + r * V[i] - bulk.mu * r : 0) + phi[i]);
  }
  const volume = flat ? size : geo === 'cylinder' ? Math.PI * size * size : 4 / 3 * Math.PI * size ** 3;
  return {
    x: Float64Array.from(open, i => x[i]), rho: Float64Array.from(open, i => rho[i]), V: Float64Array.from(open, i => V[i]),
    lnRho: best.x, X: memo.X ? Float64Array.from(open, i => memo.X[i]) : null,
    bulk, sat, amount, mean: amount / volume, omega, iterations: it, error: best.err, converged: best.err < LOOSE, grid: { n, dz },
  };
}
