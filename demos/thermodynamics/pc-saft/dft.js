/**
 * PC-SAFT density functional theory of a planar vapour-liquid interface of a
 * pure substance, without the page: the density profile across the interface
 * and the surface tension.
 *
 * The functional of Sauer and Gross 2017, as FeOs 0.11 implements it:
 *   hard spheres   fundamental measure theory, White Bear version, with m times the weighted densities
 *   chain          Tripathi and Chapman: the local density, the contact value from ζ2, ζ3 averaged over a sphere
 *                  of radius d, and λ, the density on a shell of radius d
 *   dispersion     the bulk PC-SAFT dispersion (and the polar terms) at the density averaged over a sphere of
 *                  radius ψ d, ψ = 1.3862
 *   association    Yu and Wu: site densities and the contact value from the FMT weighted densities, bonds local
 * Euler-Lagrange for chains of m identical segments: ln ρ(z) = ln ρ_b − (c(z) − c_b)/m, with c = δF_res/δρ.
 *
 * sub as in pcsaft.js, T in K. Lengths in Å, densities in molecules per Å³. tests/engines.mjs checks the surface
 * tension against FeOs.
 */
import { helmholtz, diameter, saturation, critical, pairedSites, K_B } from './pcsaft.js';

export const PSI = 1.3862;
const ATT = { disp: true, quad: true, dip: true };

/* ---------------------------------------------------------------------------
   Planar kernels, integrated exactly over each grid cell (the density is taken constant within a cell)
   --------------------------------------------------------------------------- */
/**
 * The cell weights W_k = ∫ over cell k of w(s) ds, for s in [(k − ½)dz, (k + ½)dz] ∩ [−R, R], k = −K … K.
 * F is an antiderivative of the planar weight w(s), which is zero outside |s| < R.
 */
function kernel(F, R, dz) {
  const K = Math.ceil(R / dz + 0.5), W = new Float64Array(2 * K + 1);
  for (let k = -K; k <= K; k++) {
    const a = Math.max((k - 0.5) * dz, -R), b = Math.min((k + 0.5) * dz, R);
    W[k + K] = b > a ? F(b) - F(a) : 0;
  }
  return { W, K };
}
// a sphere of radius R seen from a plane: its shell 2πR, its volume π(R² − s²), the normal of its shell 2πs
const shell = (R, dz) => kernel(s => 2 * Math.PI * R * s, R, dz);
const ball = (R, dz) => kernel(s => Math.PI * (R * R * s - s ** 3 / 3), R, dz);
const normal = (R, dz) => kernel(s => Math.PI * s * s, R, dz);

/** The kernels of the functional for hard-sphere diameter d on a grid of spacing dz, by name. */
export const kernelsFor = (d, dz) => ({ shell: shell(d / 2, dz), ball: ball(d / 2, dz), normal: normal(d / 2, dz), cshell: shell(d, dz), cball: ball(d, dz), att: ball(PSI * d, dz) });
/** The widest kernel, in grid points: how far a profile has to be padded. */
export const reach = K => Math.max(...Object.values(K).map(k => k.K));

/** n_i = Σ_k ρ_{i−k} W_k on the inner points; ext holds the profile with K padding points on each side. */
export function conv(ext, pad, n, { W, K }) {
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = -K; k <= K; k++) s += ext[pad + i - k] * W[k + K];
    out[i] = s;
  }
  return out;
}
/** The transposed sum, c_j = Σ_k g_{j+k} W_k, for the functional derivative; g also padded. */
export function convT(ext, pad, n, { W, K }) {
  const out = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    let s = 0;
    for (let k = -K; k <= K; k++) s += ext[pad + j + k] * W[k + K];
    out[j] = s;
  }
  return out;
}

/** f3 of the White Bear functional, (n3 + (1 − n3)² ln(1 − n3)) / (n3² (1 − n3)²), with its series near 0. */
function f3(n3) {
  if (n3 < 1e-5) return (((n3 * 35 / 6 + 4.8) * n3 + 3.75) * n3 + 8 / 3) * n3 + 1.5;
  const u = 1 - n3;
  return (n3 + u * u * Math.log(u)) / (n3 * n3 * u * u);
}

/**
 * The operators of a planar profile: ext holds the density with pad points on each side (the bulk, or nothing
 * beyond a wall); the weighted densities are sums over the kernels K, the functional derivative the transposed sums.
 * edge 'hold' repeats the end values of a derivative into the padding (bulk on both sides), 'zero' leaves it empty.
 */
export function planarOps(ext, pad, n, K, edge = 'hold') {
  return { conv: name => conv(ext, pad, n, K[name]), back: (g, name) => convT(edge === 'zero' ? zeroPadded(g, pad) : padded(g, pad), pad, n, K[name]) };
}

/**
 * The functional of a density profile: the local residual Helmholtz energy density Φ (in kT per Å³) on its n points
 * and the functional derivative c = δF_res/δρ (in kT). dens: the density on the points. ops: how this geometry
 * averages, { conv(name): the weighted density of kernel `name`, back(g, name): the transposed average of g }, with
 * the names of kernelsFor ('normal' is the component of the shell's normal along the coordinate).
 */
export function functional(sub, T, dens, ops, memo = {}) {
  const m = sub.m, d = diameter(sub, T), R = d / 2, PI = Math.PI, n = dens.length;
  // hard spheres
  const n2 = ops.conv('shell').map(v => m * v), n3 = ops.conv('ball').map(v => m * v), nv = ops.conv('normal').map(v => m * v);
  const phi = new Float64Array(n), g2 = new Float64Array(n), g3 = new Float64Array(n), gv = new Float64Array(n);
  const a0 = 1 / (4 * PI * R * R), a1 = 1 / (4 * PI * R), c36 = 1 / (36 * PI);
  for (let i = 0; i < n; i++) {
    const x2 = n2[i], x3 = n3[i], xv = nv[i], u = 1 - x3, l = Math.log(u), F = f3(x3), h = 1e-6;
    const dF = (f3(x3 + h) - f3(Math.max(x3 - h, 0))) / (x3 + h - Math.max(x3 - h, 0));
    phi[i] = -x2 * a0 * l + a1 * (x2 * x2 - xv * xv) / u + (x2 ** 3 - 3 * x2 * xv * xv) * F * c36;
    g2[i] = -a0 * l + 2 * a1 * x2 / u + 3 * (x2 * x2 - xv * xv) * F * c36;
    g3[i] = a0 * x2 / u + a1 * (x2 * x2 - xv * xv) / (u * u) + (x2 ** 3 - 3 * x2 * xv * xv) * dF * c36;
    gv[i] = -2 * a1 * xv / u - 6 * x2 * xv * F * c36;
  }
  const c = new Float64Array(n);
  const ch2 = ops.back(g2, 'shell'), ch3 = ops.back(g3, 'ball'), chv = ops.back(gv, 'normal');
  for (let j = 0; j < n; j++) c[j] = m * (ch2[j] + ch3[j] + chv[j]);
  // chain, for every m but 1 (below 1 it adds back what the m spheres overcount)
  if (m !== 1) {
    const vb = ops.conv('cball'), lam = ops.conv('cshell').map(v => v / (4 * PI * d * d));
    const gl = new Float64Array(n), gz = new Float64Array(n), loc = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const z2 = m / (8 * d) * vb[i], z3 = m / 8 * vb[i], u = 1 / (1 - z3), q = d * z2, rho = dens[i], L = Math.abs(lam[i]) + 1e-300;
      const y = u + 1.5 * q * u * u + 0.5 * q * q * u ** 3;
      const y2 = 1.5 * d * u * u + d * q * u ** 3, y3 = u * u + 3 * q * u ** 3 + 1.5 * q * q * u ** 4;
      phi[i] += -(m - 1) * rho * (Math.log(y * L) - 1);
      loc[i] = -(m - 1) * (Math.log(y * L) - 1);
      gl[i] = -(m - 1) * rho / L / (4 * PI * d * d);
      gz[i] = -(m - 1) * rho * (y2 / y * m / (8 * d) + y3 / y * m / 8);
    }
    const cl = ops.back(gl, 'cshell'), cz = ops.back(gz, 'cball');
    for (let j = 0; j < n; j++) c[j] += loc[j] + cl[j] + cz[j];
  }
  // dispersion and the polar terms, at the density averaged over a sphere of radius ψd
  const V = 4 / 3 * PI * (PSI * d) ** 3, rb = ops.conv('att').map(v => v / V);
  const att = r => (r > 0 ? r * sumAtt(helmholtz(sub, T, r, ATT)) : 0);
  const ga = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const r = rb[i], h = 1e-6 * r;
    phi[i] += att(r);
    ga[i] = r > 0 ? (att(r + h) - att(r - h)) / (2 * h) / V : 0;   // no fluid within reach: nothing to attract
  }
  const ca = ops.back(ga, 'att');
  for (let j = 0; j < n; j++) c[j] += ca[j];
  if (sub.kappa > 0) memo.X = association(sub, T, ops, n, phi, c);
  return { phi, c };
}

/**
 * Association of a pure substance with n donor and n acceptor sites (2B: n = 1, 4C: n = 2), after Yu and Wu as
 * Sauer and Gross 2017 use it: site densities n·n0·ξ and the contact value from the FMT weighted densities, with
 * ξ = 1 − n2v²/n2² for the inhomogeneity, and the bonds local. By symmetry both kinds of site have the same fraction
 * X of non-bonded sites, from the local mass action X = 1/(1 + c y n A X), A = n0 ξ, c = κ σ³ (exp(ε^AB/kT) − 1):
 *   Φ = 2nA (ln X − X + 1) − c y n² A² X²,  ∂Φ/∂A = 2n ln X,  ∂Φ/∂y = −c n² A² X²  (at the X of the mass action).
 * Adds to phi and c in place and returns X.
 */
function association(sub, T, ops, n, phi, c) {
  const m = sub.m, d = diameter(sub, T), R = d / 2, ns = pairedSites(sub), cs = sub.kappa * sub.sigma ** 3 * Math.expm1(sub.epsAB / T);
  const P = m * Math.PI * d * d;   // n2 = P n0
  const n0 = ops.conv('shell').map(v => v / (4 * Math.PI * R * R)), nv = ops.conv('normal').map(v => m * v), n3 = ops.conv('ball').map(v => m * v);
  const g0 = new Float64Array(n), gv = new Float64Array(n), g3 = new Float64Array(n), Xs = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const x0 = n0[i], v = nv[i], u = 1 / (1 - n3[i]);
    let xi = 1, dxi0 = 0, dxiv = 0;
    if (x0 >= 1e-9) {
      xi = 1 - (v * v) / (P * x0) ** 2; dxi0 = 2 * v * v / (P * P * x0 ** 3); dxiv = -2 * v / (P * x0) ** 2;
      if (xi < 0 || xi > 1) { xi = Math.min(Math.max(xi, 0), 1); dxi0 = 0; dxiv = 0; }
    }
    const A = Math.max(x0, 0) * xi, dA0 = x0 >= 1e-9 ? xi + x0 * dxi0 : 1, dAv = x0 >= 1e-9 ? x0 * dxiv : 0;
    const k = R * P * x0 * u, base = k * (k / 18 + 0.5), y = u * (1 + xi * base);
    const dyk = u * xi * (k / 9 + 0.5), dy2 = dyk * R * u, dyxi = u * base, dy3 = u * u * (1 + xi * base) + dyk * k * u;
    const a = ns * cs * y * A, X = a > 0 ? (Math.sqrt(1 + 4 * a) - 1) / (2 * a) : 1;
    Xs[i] = X;
    phi[i] += 2 * ns * A * (Math.log(X) - X + 1) - cs * y * (ns * A * X) ** 2;
    const qA = 2 * ns * Math.log(X), qy = -cs * (ns * A * X) ** 2;
    g0[i] = qA * dA0 + qy * (dy2 * P + dyxi * dxi0);
    gv[i] = qA * dAv + qy * dyxi * dxiv;
    g3[i] = qy * dy3;
  }
  const c0 = ops.back(g0, 'shell'), cv = ops.back(gv, 'normal'), c3 = ops.back(g3, 'ball');
  for (let j = 0; j < n; j++) c[j] += c0[j] / (4 * Math.PI * R * R) + m * (cv[j] + c3[j]);
  return Xs;
}
const sumAtt = a => a.disp + a.quad + a.dip;
/** g with pad empty points on each side: beyond a wall there is nothing. */
function zeroPadded(g, pad) {
  const out = new Float64Array(g.length + 2 * pad);
  out.set(g, pad);
  return out;
}
/** g with pad copies of its end values on each side, for the transposed sums. */
function padded(g, pad) {
  const n = g.length, out = new Float64Array(n + 2 * pad);
  for (let i = 0; i < out.length; i++) out[i] = g[Math.min(Math.max(i - pad, 0), n - 1)];
  return out;
}

/**
 * The planar interface at T: { z, rho (in Å⁻³), omega (ω + p in MPa), X (non-bonded sites, or null), gamma (in
 * mN/m), sat, iterations, error }, or null above the
 * critical point. opts: n grid points over L Å (by default 0.1 Å apart, L from the distance to the critical point),
 * Tc if known. The vapour on the left, the liquid on the right, held as bulk beyond the box.
 */
export function interfaceAt(sub, T, opts = {}) {
  const sat = saturation(sub, T);
  if (!sat) return null;
  // the box: wide enough for the interface, which thickens towards the critical point; 0.1 Å per grid point
  const Tc = opts.Tc ?? critical(sub)?.T ?? Infinity;
  const L = opts.L ?? Math.min(Math.max(14 * diameter(sub, T) / Math.sqrt(Math.max(1 - T / Tc, 1e-4)), 60), 240);
  const { n = Math.round(L / 0.1), tol = 1e-10, maxIter = 1000 } = opts;
  const dz = L / n, d = diameter(sub, T);
  const K = kernelsFor(d, dz), pad = reach(K) + 2;
  const z = Float64Array.from({ length: n }, (_, i) => (i + 0.5) * dz);
  const { rhoV, rhoL } = sat;
  const ext = new Float64Array(n + 2 * pad);
  const fill = rho => { for (let i = 0; i < ext.length; i++) ext[i] = i < pad ? rhoV : i >= pad + n ? rhoL : rho[i - pad]; };
  // the bulk on both sides through the same discrete functional, so the two ends are consistent with the box
  const memo = {};
  const on = e => functional(sub, T, e.subarray(pad, pad + n), planarOps(e, pad, n, K), memo);
  const bulk = r => on(new Float64Array(n + 2 * pad).fill(r));
  const bV = bulk(rhoV), bL = bulk(rhoL), cV = bV.c[n >> 1], cL = bL.c[n >> 1];
  const mu = (sub.m * Math.log(rhoL) + cL + sub.m * Math.log(rhoV) + cV) / 2;   // μ/kT; both ends agree to the engine's accuracy
  // start from a tanh between the two densities
  let x = Float64Array.from(z, v => Math.log(rhoV + (rhoL - rhoV) * 0.5 * (1 + Math.tanh((v - L / 2) / (0.6 * d))))) ;
  // Picard steps on ln ρ with Anderson mixing of the last few
  const G = xs => { fill(xs.map(Math.exp)); const { c } = on(ext); return Float64Array.from(c, (cj, j) => (mu - cj) / sub.m); };
  const hist = [], M = opts.M ?? 6, beta = opts.beta ?? 0.15, trace = opts.trace;
  // Anderson mixing reaches a floor of rounding noise; keep the best profile and stop when it no longer improves
  let err = Infinity, it = 0, best = { err: Infinity, x }, stall = 0;
  for (; it < maxIter; it++) {
    const gx = G(x), r = Float64Array.from(gx, (v, i) => v - x[i]);
    err = Math.sqrt(r.reduce((a, v, i) => a + (Math.exp(x[i]) * v) ** 2, 0) / n) / rhoL;
    if (trace && it % 50 === 0) trace(it, err);
    if (err < best.err) { best = { err, x: Float64Array.from(x) }; stall = 0; } else if (++stall > 40) break;
    if (err < tol) break;
    hist.push({ x: Float64Array.from(x), r });
    if (hist.length > M) hist.shift();
    x = anderson(hist, beta);
  }
  x = best.x; err = best.err;
  const rho = x.map(Math.exp);
  fill(rho);
  const { phi } = on(ext);
  // the surface tension: the grand potential per area above the bulk, ∫ (ω + p) dz, ω/kT = mρ(ln ρ − 1) + Φ − μρ
  const pkT = sat.p / (K_B * T * 1e30);
  const omega = new Float64Array(n);   // ω + p, in MPa: the integrand of the surface tension
  let g = 0;
  for (let i = 0; i < n; i++) { const w = sub.m * rho[i] * (Math.log(rho[i]) - 1) + phi[i] - mu * rho[i] + pkT; g += w * dz; omega[i] = w * K_B * T * 1e30 / 1e6; }
  return { z, rho, omega, X: memo.X ?? null, gamma: g * K_B * T * 1e20 * 1e3, sat, iterations: it, error: err };
}

/** One Anderson step from the history of { x, r }: the mix that minimises the residual, damped by beta. */
export function anderson(hist, beta) {
  const k = hist.length, last = hist[k - 1];
  if (k === 1) return Float64Array.from(last.x, (v, i) => v + beta * last.r[i]);
  // minimise |r_k + Σ γ_j (r_j − r_k)|
  const D = hist.slice(0, -1).map(h => Float64Array.from(h.r, (v, i) => v - last.r[i]));
  const A = D.map(a => D.map(b => a.reduce((s, v, i) => s + v * b[i], 0)));
  const bv = D.map(a => -a.reduce((s, v, i) => s + v * last.r[i], 0));
  A.forEach((row, i) => { row[i] *= 1 + 1e-10; });
  const gam = solveSmall(A, bv);
  if (!gam) return Float64Array.from(last.x, (v, i) => v + beta * last.r[i]);
  const n = last.x.length, out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let xv = last.x[i], rv = last.r[i];
    gam.forEach((g, j) => { xv += g * (hist[j].x[i] - last.x[i]); rv += g * (hist[j].r[i] - last.r[i]); });
    out[i] = xv + beta * rv;
  }
  return out;
}
function solveSmall(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-300) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  const x = new Array(n);
  for (let r = n - 1; r >= 0; r--) { let v = M[r][n]; for (let k = r + 1; k < n; k++) v -= M[r][k] * x[k]; x[r] = v / M[r][r]; }
  return x.every(Number.isFinite) ? x : null;
}
