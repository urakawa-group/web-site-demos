/**
 * Alternating least squares on X ≈ C Sᵀ, one sub-step at a time, free of
 * any page so it can be checked on its own.
 *
 *   C: n columns, each one value per spectrum (q);  S: n spectra, each one
 *   value per point (m). One iteration is four sub-steps:
 *
 *     lsC    C = X S (SᵀS)⁻¹         concentrations from the spectra
 *     conC   constrain C             where a value is negative: solved again
 *                                    with none allowed (non-negative least
 *                                    squares, how = 'nnls') or the negative
 *                                    ones set to zero (how = 'clip')
 *     lsS    Sᵀ = (CᵀC)⁻¹ Cᵀ X       spectra from the concentrations
 *     conS   constrain S             the same for the spectra; then each
 *                                    spectrum scaled to a maximum of 1 and
 *                                    its profile multiplied by the same factor
 *
 * A constraint that is switched off leaves its sub-step in place and
 * changes nothing in it.
 */
import { svd } from '../../../assets/linalg.js';
import { efa } from '../rank/efa-core.js';

/** A seeded uniform generator on [0, 1). */
function uniform(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Solve the small system G x = r (G n × n, symmetric) for several right-hand sides at once, by elimination with pivoting. */
function solveSmall(G, rhs) {
  const n = G.length, tr = G.reduce((a, row, i) => a + row[i], 0) || 1;
  // a hair of ridge keeps a component that has gone to zero from stopping the solve
  const A = G.map((row, i) => row.map((v, j) => v + (i === j ? 1e-12 * tr : 0)));
  const B = rhs.map(r => Array.from(r));
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (p !== c) { [A[c], A[p]] = [A[p], A[c]]; for (const b of B) [b[c], b[p]] = [b[p], b[c]]; }
    const d = A[c][c] || 1e-300;
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / d;
      if (!f) continue;
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
      for (const b of B) b[r] -= f * b[c];
    }
  }
  for (const b of B) for (let r = n - 1; r >= 0; r--) {
    let v = b[r];
    for (let k = r + 1; k < n; k++) v -= A[r][k] * b[k];
    b[r] = v / (A[r][r] || 1e-300);
  }
  return B;
}
const dot = (a, b) => { let t = 0; for (let i = 0; i < a.length; i++) t += a[i] * b[i]; return t; };

/** C = X S (SᵀS)⁻¹: for every spectrum, the weights of the pure spectra that fit it best. */
export function lsC(X, S) {
  const n = S.length, G = S.map(a => S.map(b => dot(a, b)));
  const W = solveSmall(G, X.map(row => S.map(s => dot(row, s))));   // one right-hand side per spectrum
  return Array.from({ length: n }, (_, i) => W.map(w => w[i]));
}
/** Sᵀ = (CᵀC)⁻¹ Cᵀ X: for every point of the spectrum, the weights of the profiles that fit its trace in time best. */
export function lsS(X, C) {
  const n = C.length, m = X[0].length, G = C.map(a => C.map(b => dot(a, b)));
  const rhs = Array.from({ length: m }, (_, j) => C.map(c => { let t = 0; for (let i = 0; i < c.length; i++) t += c[i] * X[i][j]; return t; }));
  const W = solveSmall(G, rhs);
  return Array.from({ length: n }, (_, i) => W.map(w => w[i]));
}
const clip = V => V.map(v => v.map(x => (x < 0 ? 0 : x)));

/**
 * Non-negative least squares for a few unknowns: minimise ‖G-form‖ of
 * G w = r with every w ≥ 0. With n unknowns there are 2ⁿ − 1 choices of
 * which ones may be above zero; each is an ordinary least-squares problem,
 * and the answer is the one with all weights positive and the smallest
 * residual. Exact, and for n up to 6 cheaper than an iterative search.
 * G = AᵀA (n × n), r = Aᵀy; the residual differs from −(2 wᵀr − wᵀG w) by
 * a constant, so that is what is compared.
 */
function nnlsSmall(G, r) {
  const n = G.length;
  let best = new Array(n).fill(0), bv = 0;
  for (let mask = 1; mask < (1 << n); mask++) {
    const idx = []; for (let i = 0; i < n; i++) if (mask & (1 << i)) idx.push(i);
    const w = solveSmall(idx.map(i => idx.map(j => G[i][j])), [idx.map(i => r[i])])[0];
    if (w.some(x => !(x >= 0))) continue;
    let gain = 0;
    for (let a = 0; a < idx.length; a++) { gain += 2 * w[a] * r[idx[a]]; for (let b = 0; b < idx.length; b++) gain -= w[a] * G[idx[a]][idx[b]] * w[b]; }
    if (gain > bv) { bv = gain; best = new Array(n).fill(0); idx.forEach((i, a) => { best[i] = w[a]; }); }
  }
  return best;
}
/** C ≥ 0 that fits X best with the spectra S held: one small non-negative problem per spectrum. */
export function nnlsC(X, S) {
  const n = S.length, G = S.map(a => S.map(b => dot(a, b)));
  const W = X.map(row => nnlsSmall(G, S.map(s => dot(row, s))));
  return Array.from({ length: n }, (_, i) => W.map(w => w[i]));
}
/** S ≥ 0 that fits X best with the profiles C held: one small non-negative problem per point of the spectrum. */
export function nnlsS(X, C) {
  const n = C.length, m = X[0].length, G = C.map(a => C.map(b => dot(a, b)));
  const W = Array.from({ length: m }, (_, j) => nnlsSmall(G, C.map(c => { let t = 0; for (let i = 0; i < c.length; i++) t += c[i] * X[i][j]; return t; })));
  return Array.from({ length: n }, (_, i) => W.map(w => w[i]));
}

/** Lack of fit in %: 100 √(Σ e² / Σ x²), E = X − C Sᵀ. */
export function lackOfFit(X, C, S) {
  let e2 = 0, x2 = 0;
  for (let i = 0; i < X.length; i++) {
    const row = X[i];
    for (let j = 0; j < row.length; j++) {
      let e = row[j];
      for (let k = 0; k < S.length; k++) e -= C[k][i] * S[k][j];
      e2 += e * e; x2 += row[j] * row[j];
    }
  }
  return 100 * Math.sqrt(e2 / (x2 || 1));
}

/**
 * The initial guess of the n spectra.
 *   'data'    n spectra taken from the data, as different from each other
 *             as possible: the largest one first, then each time the one
 *             with the most left after what the chosen ones explain is
 *             taken away. Returns the measured spectra themselves.
 *   'efa'     the spectra that fit the profiles of evolving factor analysis
 *             best (one unconstrained least-squares step from them). EFA
 *             needs the noise level and a threshold (rank/efa-core.js). If a
 *             species gets no window (no noise: nothing ever leaves), there
 *             is no profile to start from and the guess falls back to
 *             'data', with fallback: true.
 *   'svd'     the first n loadings of the SVD: they span the data best and
 *             are not spectra (orthogonal, with negative parts)
 *   'random'  n spectra of random numbers between 0 and 1
 * Returns { S, rows, fallback } (rows: the spectra picked, for 'data').
 */
export function initialGuess(X, n, kind, { seed = 1, noise = 0, thr = 2 } = {}) {
  const m = X[0].length;
  if (kind === 'random') {
    const u = uniform(seed);
    return { S: Array.from({ length: n }, () => Array.from({ length: m }, u)), rows: [], fallback: false };
  }
  if (kind === 'svd') {
    const r = svd(X);
    return { S: Array.from({ length: n }, (_, i) => (r.v[i] ? Array.from(r.v[i]) : new Array(m).fill(0))), rows: [], fallback: false };
  }
  if (kind === 'efa') {
    const e = efa(X, { n, thr, noise });
    if (e.n === n && e.profiles.every(p => p)) return { S: lsS(X, e.profiles), rows: [], fallback: false };
    return { ...initialGuess(X, n, 'data'), fallback: true };
  }
  const res = X.map(r => Array.from(r)), rows = [];
  for (let k = 0; k < n; k++) {
    let best = 0, bn = -1;
    res.forEach((r, i) => { const v = dot(r, r); if (v > bn && !rows.includes(i)) { bn = v; best = i; } });
    rows.push(best);
    const d = res[best].slice(), dd = dot(d, d) || 1;
    for (const r of res) { const f = dot(r, d) / dd; for (let j = 0; j < m; j++) r[j] -= f * d[j]; }
  }
  return { S: rows.map(i => Array.from(X[i])), rows, fallback: false };
}

export const SUBSTEPS = ['lsC', 'conC', 'lsS', 'conS'];

/**
 * The whole run: the state after the initial guess and after every
 * sub-step of `iters` iterations. A state is
 *   { kind: 'init' | 'lsC' | 'conC' | 'lsS' | 'conS', it, C, S, lof, changed }
 * S0, if given, is used as the initial guess instead of `init`.
 * (it: the iteration, from 1; C and lof are null at the initial guess;
 * changed: whether a constraint sub-step altered anything).
 */
export function run(X, { n, init, seed, noise = 0, thr = 2, nnC, nnS, how = 'nnls', norm, iters, S0 = null }) {
  const g = S0 ? { S: S0, rows: [], fallback: false } : initialGuess(X, n, init, { seed, noise, thr });
  let S = g.S, C = null;
  const out = [{ kind: 'init', it: 0, C: null, S, lof: null, changed: false, rows: g.rows, fallback: g.fallback }];
  const push = (kind, it, changed = false) => out.push({ kind, it, C, S, lof: lackOfFit(X, C, S), changed });
  for (let it = 1; it <= iters; it++) {
    C = lsC(X, S); push('lsC', it);
    if (nnC) { const had = C.some(c => c.some(x => x < 0)); if (had) C = how === 'clip' ? clip(C) : nnlsC(X, S); push('conC', it, had); } else push('conC', it);
    S = lsS(X, C); push('lsS', it);
    let ch = false;
    if (nnS) { ch = S.some(s => s.some(x => x < 0)); if (ch) S = how === 'clip' ? clip(S) : nnlsS(X, C); }
    if (norm) {
      const mx = S.map(s => Math.max(...s));
      if (mx.some(v => v > 0 && Math.abs(v - 1) > 1e-12)) ch = true;
      S = S.map((s, k) => (mx[k] > 0 ? s.map(x => x / mx[k]) : s));
      C = C.map((c, k) => (mx[k] > 0 ? c.map(x => x * mx[k]) : c));
    }
    push('conS', it, ch);
  }
  return out;
}

/** Cosine of the angle between two curves: 1 for the same shape, whatever the scale. */
export function congruence(a, b) {
  const d = Math.sqrt(dot(a, a) * dot(b, b));
  return d > 0 ? dot(a, b) / d : 0;
}
/**
 * Which true species each component is: the pairing with the highest summed
 * congruence of the spectra. Returns one index into `truth` per component,
 * or −1 for a component left without a partner.
 */
export function match(S, truth) {
  const n = S.length, k = truth.length, score = S.map(s => truth.map(t => congruence(s, t)));
  let best = null, bs = -Infinity;
  const go = (i, used, pick, sum) => {
    if (i === n) { if (sum > bs) { bs = sum; best = pick.slice(); } return; }
    for (let j = 0; j < k; j++) if (!used.has(j)) { used.add(j); pick.push(j); go(i + 1, used, pick, sum + score[i][j]); pick.pop(); used.delete(j); }
    if (n - i > k - used.size) { pick.push(-1); go(i + 1, used, pick, sum); pick.pop(); }
  };
  go(0, new Set(), [], 0);
  return best ?? S.map(() => -1);
}
