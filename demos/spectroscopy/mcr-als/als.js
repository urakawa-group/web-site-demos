/**
 * Solving X ≈ C Sᵀ for profiles C and pure spectra S, one sub-step at a
 * time, free of any page so it can be checked on its own. Used by the
 * Solving page (every sub-step shown) and the Cases page (run to a stop).
 *
 *   C: n columns, each one value per spectrum (q);  S: n spectra, each one
 *   value per point (m). Every solver takes a round in four sub-steps:
 *
 *     lsC    update C with S held
 *     conC   constrain C
 *     lsS    update S with C held
 *     conS   constrain S, then set the scale
 *
 *   solver   lsC / lsS                           non-negativity in conC / conS
 *   'clip'   least squares, C = X S (SᵀS)⁻¹      negative values set to zero
 *   'nnls'   least squares                       solved again with none allowed
 *                                                (non-negative least squares)
 *   'pg'     one gradient step downhill,         negative values set to zero
 *            C ← C − (C SᵀS − X S) / L           (together: a projected gradient step)
 *   'minvol' least squares with a pull towards   solved again with none allowed,
 *            spectra that span a small volume    with the same pull
 *
 * Minimum volume: the fit ‖X − C Sᵀ‖² gets the extra term λ' log det(S Sᵀ + δ I),
 * the (log of the squared) volume the spectra span. The logarithm is replaced
 * each round by its tangent at the current spectra, tr(F S Sᵀ) with
 * F = (S Sᵀ + δ I)⁻¹, which turns the update of S into a least-squares
 * problem with CᵀC + λ' F in place of CᵀC. δ = 0.1 tr(S Sᵀ)/n and
 * λ' = λ tr(CᵀC) tr(S Sᵀ)/n², so that λ is a plain number: 0 is 'nnls',
 * 1 weighs the pull about as much as the fit.
 *
 * Constraints beyond non-negativity, all applied in conC or conS:
 *   windows   a concentration is zero outside the window of its species (from EFA)
 *   unimodal  each profile is replaced by the closest curve with one maximum
 *   closure   the concentrations of every spectrum add up to 1
 *   hard      the profiles are replaced by those of consecutive first-order
 *             steps 1 → 2 → … → n, with the rate constants fitted to them
 *   known     the spectra of some species are known and held
 *   start     spectra given as a first guess only, not held
 *   loose     components let off a constraint: { nnC: [k], nnS: [k], closure: [k], shape: [k] }, k the index of the
 *             component; shape is the unimodality and the kinetic model together
 *   norm      each spectrum scaled to a maximum of 1, its profile times the
 *             same factor (skipped under closure, which sets the scale itself)
 * A constraint that is switched off leaves its sub-step in place and
 * changes nothing in it.
 */
import { svd } from '../../../assets/linalg.js';
import { efa } from '../_matrix/efa.js';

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
const gramOf = V => V.map(a => V.map(b => dot(a, b)));
const plus = (G, A) => (A ? G.map((row, i) => row.map((v, j) => v + A[i][j])) : G);
/** Xᵀ-side right-hand sides: for every point j of the spectrum, Cᵀ x_j. */
const rhsS = (X, C) => Array.from({ length: X[0].length }, (_, j) => C.map(c => { let t = 0; for (let i = 0; i < c.length; i++) t += c[i] * X[i][j]; return t; }));
const cols = (W, n) => Array.from({ length: n }, (_, i) => W.map(w => w[i]));

/** C = X S (SᵀS)⁻¹: for every spectrum, the weights of the pure spectra that fit it best. */
export function lsC(X, S) {
  return cols(solveSmall(gramOf(S), X.map(row => S.map(s => dot(row, s)))), S.length);
}
/** Sᵀ = (CᵀC + A)⁻¹ Cᵀ X: for every point of the spectrum, the weights of the profiles that fit its trace in time best (A: an extra term, for minimum volume). */
export function lsS(X, C, A = null) {
  return cols(solveSmall(plus(gramOf(C), A), rhsS(X, C)), C.length);
}
const clip = (V, loose = []) => V.map((v, k) => (loose.includes(k) ? v : v.map(x => (x < 0 ? 0 : x))));

/**
 * Non-negative least squares for a few unknowns: G w = r with every w ≥ 0.
 * With n unknowns there are 2ⁿ − 1 choices of which ones may be above zero;
 * each is an ordinary least-squares problem, and the answer is the one with
 * all weights positive and the smallest residual. Exact, and for n up to 6
 * cheaper than an iterative search. G = AᵀA (n × n), r = Aᵀy; the residual
 * differs from −(2 wᵀr − wᵀG w) by a constant, so that is what is compared.
 */
function nnlsSmall(G, r, loose = []) {
  const n = G.length, must = loose.reduce((a, i) => a | (1 << i), 0);
  let best = new Array(n).fill(0), bv = -Infinity;
  for (let mask = 1; mask < (1 << n); mask++) {
    if ((mask & must) !== must) continue;   // an unknown that may be negative is always in
    const idx = []; for (let i = 0; i < n; i++) if (mask & (1 << i)) idx.push(i);
    const w = solveSmall(idx.map(i => idx.map(j => G[i][j])), [idx.map(i => r[i])])[0];
    if (w.some((x, a) => !(x >= 0) && !loose.includes(idx[a])) || w.some(x => !Number.isFinite(x))) continue;
    let gain = 0;
    for (let a = 0; a < idx.length; a++) { gain += 2 * w[a] * r[idx[a]]; for (let b = 0; b < idx.length; b++) gain -= w[a] * G[idx[a]][idx[b]] * w[b]; }
    if (gain > bv) { bv = gain; best = new Array(n).fill(0); idx.forEach((i, a) => { best[i] = w[a]; }); }
  }
  return bv > 0 || must ? best : new Array(n).fill(0);
}
/** C ≥ 0 that fits X best with the spectra S held: one small non-negative problem per spectrum. */
export function nnlsC(X, S, loose = []) {
  const G = gramOf(S);
  return cols(X.map(row => nnlsSmall(G, S.map(s => dot(row, s)), loose)), S.length);
}
/** S ≥ 0 that fits X best with the profiles C held: one small non-negative problem per point of the spectrum. */
export function nnlsS(X, C, A = null, loose = []) {
  const G = plus(gramOf(C), A);
  return cols(rhsS(X, C).map(r => nnlsSmall(G, r, loose)), C.length);
}

/** Residual error in %: 100 √(Σ e² / Σ x²), E = X − C Sᵀ. */
export function relativeError(X, C, S) {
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

/* ---------------------------------------------------------------------------
   The pieces of the solvers and constraints
   --------------------------------------------------------------------------- */
/** The largest eigenvalue of a small symmetric positive matrix, by power iteration: the steepness L a gradient step divides by. */
function steepness(G) {
  let v = G.map(() => 1), l = 1;
  for (let it = 0; it < 60; it++) {
    const w = G.map(row => dot(row, v));
    l = Math.sqrt(dot(w, w)) || 1e-300;
    v = w.map(x => x / l);
  }
  return l;
}
/** One gradient step on C with S held: C − (C SᵀS − X S) / L. */
function gradC(X, S, C0) {
  const n = S.length, q = X.length, G = gramOf(S), L = steepness(G), C = C0 ?? Array.from({ length: n }, () => new Array(q).fill(0));
  const R = X.map(row => S.map(s => dot(row, s)));
  return C.map((c, a) => c.map((x, i) => { let g = -R[i][a]; for (let b = 0; b < n; b++) g += C[b][i] * G[b][a]; return x - g / L; }));
}
/** One gradient step on S with C held: S − (CᵀC S − Cᵀ X) / L. */
function gradS(X, C, S) {
  const n = C.length, G = gramOf(C), L = steepness(G), R = rhsS(X, C);
  return S.map((s, a) => s.map((x, j) => { let g = -R[j][a]; for (let b = 0; b < n; b++) g += G[a][b] * S[b][j]; return x - g / L; }));
}
/** The pull of minimum volume on the update of S: λ' F, F = (S Sᵀ + δ I)⁻¹ (see the top of the file). */
function volumePull(C, S, lambda) {
  const n = S.length, Q = gramOf(S), trS = Q.reduce((a, row, i) => a + row[i], 0), trC = C.reduce((a, c) => a + dot(c, c), 0);
  const d = 0.1 * trS / n, I = Q.map((_, i) => Q.map((__, j) => (i === j ? 1 : 0)));
  const F = cols(solveSmall(Q.map((row, i) => row.map((v, j) => v + (i === j ? d : 0))), I), n);
  const l = lambda * trC * trS / (n * n);
  return F.map(row => row.map(v => l * v));
}
/** The volume the spectra span: √det(S Sᵀ). */
export function volume(S) {
  const A = gramOf(S).map(r => r.slice()), n = A.length;
  let det = 1;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (p !== c) { [A[c], A[p]] = [A[p], A[c]]; det = -det; }
    if (!A[c][c]) return 0;
    det *= A[c][c];
    for (let r = c + 1; r < n; r++) { const f = A[r][c] / A[c][c]; for (let k = c; k < n; k++) A[r][k] -= f * A[c][k]; }
  }
  return Math.sqrt(Math.max(det, 0));
}

/** The closest non-decreasing curve to y, by pooling adjacent violators. */
function rising(y) {
  const v = [], w = [];
  for (const x of y) {
    v.push(x); w.push(1);
    while (v.length > 1 && v[v.length - 2] > v[v.length - 1]) {
      const b = v.pop(), wb = w.pop(), a = v.pop(), wa = w.pop();
      v.push((a * wa + b * wb) / (wa + wb)); w.push(wa + wb);
    }
  }
  const out = [];
  v.forEach((x, i) => { for (let k = 0; k < w[i]; k++) out.push(x); });
  return out;
}
/**
 * The closest curve with one maximum: for every position the maximum could
 * have, the closest rising curve up to it and the closest falling curve
 * after it; the position with the smallest squared distance wins.
 */
export function unimodalFit(y) {
  const q = y.length;
  let best = null, bs = Infinity;
  for (let p = 0; p < q; p++) {
    const left = rising(y.slice(0, p + 1)), right = rising(y.slice(p).reverse()).reverse();
    const fit = [...left.slice(0, p), Math.max(left[p], right[0]), ...right.slice(1)];
    let s = 0; for (let i = 0; i < q; i++) s += (fit[i] - y[i]) ** 2;
    if (s < bs - 1e-15) { bs = s; best = fit; }
  }
  return best;
}

/** Profiles of consecutive first-order steps 1 → 2 → … → n at the times ts, species 1 starting at 1 (fourth-order Runge–Kutta, steps of at most 0.05 / k). */
export function chain(ks, n, ts) {
  const rate = y => y.map((_, i) => (i > 0 ? ks[i - 1] * y[i - 1] : 0) - (i < n - 1 ? ks[i] * y[i] : 0));
  const out = Array.from({ length: n }, () => new Array(ts.length).fill(0));
  const h0 = Math.min(0.25, 0.05 / Math.max(1e-6, ...ks));
  let y = Array.from({ length: n }, (_, i) => (i === 0 ? 1 : 0)), t = 0;
  ts.forEach((target, j) => {
    while (t < target - 1e-12) {
      const h = Math.min(h0, target - t), add = (a, b, f) => a.map((v, i) => v + f * b[i]);
      const k1 = rate(y), k2 = rate(add(y, k1, h / 2)), k3 = rate(add(y, k2, h / 2)), k4 = rate(add(y, k3, h));
      y = y.map((v, i) => v + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
      t += h;
    }
    for (let i = 0; i < n; i++) out[i][j] = y[i];
  });
  return out;
}
/**
 * The kinetic model as a constraint: the components are put in the order in
 * which they peak, the rate constants of 1 → 2 → … → n are fitted to their
 * profiles (each model profile times its own best scale), and the profiles
 * are replaced by the model. The search walks log₁₀ k in shrinking steps
 * from the constants of the round before. Returns { C, ks, order }.
 */
function hardModel(C, ts, ks0) {
  const n = C.length, centre = c => { let a = 0, b = 0; c.forEach((x, i) => { const w = Math.max(x, 0); a += w * ts[i]; b += w; }); return b ? a / b : 0; };
  const order = C.map((c, i) => [centre(c), i]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  if (n < 2) return { C, ks: [], order };
  const fitOf = lk => {
    const M = chain(lk.map(v => 10 ** v), n, ts);
    let sse = 0; const scale = [];
    order.forEach((ci, pos) => { const mm = dot(M[pos], M[pos]) || 1e-300, a = Math.max(0, dot(C[ci], M[pos]) / mm); scale.push(a); for (let i = 0; i < ts.length; i++) sse += (C[ci][i] - a * M[pos][i]) ** 2; });
    return { sse, M, scale };
  };
  let lk = (ks0 && ks0.length === n - 1 ? ks0 : new Array(n - 1).fill(0.05)).map(k => Math.log10(Math.min(Math.max(k, 1e-3), 2)));
  let cur = fitOf(lk);
  for (let step = 0.3; step > 0.004; step /= 2) {
    let moved = true;
    while (moved) {
      moved = false;
      for (let i = 0; i < lk.length; i++) for (const d of [step, -step]) {
        const trial = lk.slice(); trial[i] = Math.min(0.3, Math.max(-3, trial[i] + d));
        const f = fitOf(trial);
        if (f.sse < cur.sse - 1e-14) { cur = f; lk = trial; moved = true; }
      }
    }
  }
  const out = C.map(c => c.slice());
  order.forEach((ci, pos) => { out[ci] = cur.M[pos].map(v => v * cur.scale[pos]); });
  return { C: out, ks: lk.map(v => 10 ** v), order };
}

/**
 * The initial guess of the n spectra.
 *   'data'    n spectra taken from the data, as different from each other
 *             as possible: the largest one first, then each time the one
 *             with the most left after what the chosen ones explain is
 *             taken away. Returns the measured spectra themselves.
 *   'efa'     the spectra that fit the profiles of evolving factor analysis
 *             best (one unconstrained least-squares step from them). EFA
 *             needs the noise level and a threshold (_matrix/efa.js). If a
 *             species gets no window, there is no profile to start from and
 *             the guess falls back to 'data', with fallback: true.
 *   'svd'     the first n loadings of the SVD: they span the data best and
 *             are not spectra (orthogonal, with negative parts)
 *   'random'  n spectra of random numbers between 0 and 1
 * Returns { S, rows, fallback, present } (rows: the spectra picked, for
 * 'data'; present: the EFA windows per component, for 'efa').
 */
export function initialGuess(X, n, kind, { seed = 1, noise = 0, thr = 2 } = {}) {
  const m = X[0].length;
  if (kind === 'random') {
    const u = uniform(seed);
    return { S: Array.from({ length: n }, () => Array.from({ length: m }, u)), rows: [], fallback: false, present: null };
  }
  if (kind === 'svd') {
    const r = svd(X);
    return { S: Array.from({ length: n }, (_, i) => (r.v[i] ? Array.from(r.v[i]) : new Array(m).fill(0))), rows: [], fallback: false, present: null };
  }
  if (kind === 'efa') {
    const e = efa(X, { n, thr, noise });
    if (e.n === n && e.profiles.every(p => p)) return { S: lsS(X, e.profiles), rows: [], fallback: false, present: e.present };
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
  return { S: rows.map(i => Array.from(X[i])), rows, fallback: false, present: null };
}

export const SUBSTEPS = ['lsC', 'conC', 'lsS', 'conS'];

/**
 * The whole run: the state after the initial guess and after every sub-step.
 * A state is { kind: 'init' | 'lsC' | 'conC' | 'lsS' | 'conS', it, C, S, relErr, changed, ks }
 * (it: the round, from 1; C and relErr are null at the initial guess; changed:
 * whether a constraint sub-step altered anything; ks: the fitted rate
 * constants under the kinetic model).
 *
 * Options: n, init, seed, noise, thr (the initial guess); S0 (a guess given
 * directly); solver, lambda; nnC, nnS, norm; windows (use the EFA windows:
 * needs init 'efa' and no known spectrum), unimodal, closure, hard with ts
 * (the times of the spectra); known (spectra that are held: they become the
 * first components); iters (the most rounds); tol (if given, the run stops
 * once a round changes the residual error by less than tol % of its value).
 * The returned array also carries .stopped ('tol' | 'max') and .rounds.
 */
export function run(X, { n, init, seed, noise = 0, thr = 2, S0 = null, solver = 'nnls', lambda = 0, nnC = true, nnS = true, norm = true,
  windows = false, unimodal = false, closure = false, hard = false, ts = null, known = [], start = [], loose = {}, iters, tol = null }) {
  const g = S0 ? { S: S0, rows: [], fallback: false, present: null } : initialGuess(X, n, init, { seed, noise, thr });
  let S = g.S.map(s => Array.from(s)), C = null, ks = null;
  const nk = Math.min(known.length, n), given = [...known, ...start].slice(0, n);
  const looseC = loose.nnC ?? [], looseS = (loose.nnS ?? []).filter(k => k >= nk).map(k => k - nk), outOfSum = loose.closure ?? [], anyShape = loose.shape ?? [];
  if (given.length) {
    // the known spectra, and those only given as a start, take the place of the guessed ones most like them
    const left = S.map((s, i) => i);
    for (const k of given) { let b = 0, bc = -Infinity; left.forEach((i, p) => { const c = congruence(S[i], k); if (c > bc) { bc = c; b = p; } }); left.splice(b, 1); }
    S = [...given.map(k => Array.from(k)), ...left.slice(0, n - given.length).map(i => S[i])];
  }
  const win = windows && g.present && !nk ? g.present : null;
  const exact = solver === 'nnls' || solver === 'minvol';
  const out = [{ kind: 'init', it: 0, C: null, S, relErr: null, changed: false, ks: null, rows: g.rows, fallback: g.fallback, windows: !!win }];
  const push = (kind, it, changed = false) => out.push({ kind, it, C, S, relErr: relativeError(X, C, S), changed, ks });
  out.stopped = 'max';
  for (let it = 1; it <= iters; it++) {
    C = solver === 'pg' ? gradC(X, S, C) : lsC(X, S);
    push('lsC', it);
    let ch = false;
    if (nnC && C.some((c, k) => !looseC.includes(k) && c.some(x => x < 0))) { C = exact ? nnlsC(X, S, looseC) : clip(C, looseC); ch = true; }
    if (win) { C = C.map((c, k) => c.map((x, i) => { if (!win[k][i] && x !== 0) { ch = true; return 0; } return x; })); }
    if (unimodal) { const U = C.map((c, k) => (anyShape.includes(k) ? c : unimodalFit(c))); if (U.some((u, k) => u.some((x, i) => Math.abs(x - C[k][i]) > 1e-12))) ch = true; C = U; }
    if (closure) {
      const q = X.length, sums = Array.from({ length: q }, (_, i) => C.reduce((a, c, k) => (outOfSum.includes(k) ? a : a + c[i]), 0));
      if (sums.some(s => s > 0 && Math.abs(s - 1) > 1e-9)) ch = true;
      C = C.map((c, k) => (outOfSum.includes(k) ? c : c.map((x, i) => (sums[i] > 0 ? x / sums[i] : x))));
    }
    if (hard && ts) {
      const idx = C.map((_, k) => k).filter(k => !anyShape.includes(k)), h = hardModel(idx.map(k => C[k]), ts, ks);
      C = C.map((c, k) => (idx.includes(k) ? h.C[idx.indexOf(k)] : c)); ks = h.ks; ch = true;
    }
    push('conC', it, ch);
    // the known spectra are held: only the others are fitted, to what the known ones leave of the data
    const held = S.slice(0, nk), Cf = C.slice(nk);
    const Xf = nk ? X.map((row, i) => row.map((x, j) => { let v = x; for (let k = 0; k < nk; k++) v -= C[k][i] * held[k][j]; return v; })) : X;
    ch = false;
    if (Cf.length) {
      const pull = solver === 'minvol' && lambda > 0 ? volumePull(Cf, S.slice(nk), lambda) : null;
      let Sf = solver === 'pg' ? gradS(Xf, Cf, S.slice(nk)) : lsS(Xf, Cf, pull);
      S = [...held, ...Sf];
      push('lsS', it);
      if (nnS && Sf.some((s, k) => !looseS.includes(k) && s.some(x => x < 0))) { Sf = exact ? nnlsS(Xf, Cf, pull, looseS) : clip(Sf, looseS); S = [...held, ...Sf]; ch = true; }
    } else push('lsS', it);
    if (norm && !closure) {
      const mx = S.map(s => Math.max(...s));
      if (mx.some(v => v > 0 && Math.abs(v - 1) > 1e-12)) ch = true;
      S = S.map((s, k) => (mx[k] > 0 ? s.map(x => x / mx[k]) : s));
      C = C.map((c, k) => (mx[k] > 0 ? c.map(x => x * mx[k]) : c));
    }
    push('conS', it, ch);
    out.rounds = it;
    if (tol != null && it >= 2) {
      const a = out[out.length - 5].relErr, b = out[out.length - 1].relErr;
      if (Math.abs(a - b) <= tol / 100 * Math.max(a, 1e-300)) { out.stopped = 'tol'; break; }
    }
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
