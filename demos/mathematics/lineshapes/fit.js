/**
 * Least squares for a few parameters: Levenberg-Marquardt with a forward-difference Jacobian and bounds, held by
 * clamping. Small problems only (up to about ten parameters and a few hundred points), on the page's thread.
 * No page and no document in here.
 */

/**
 * Fit model(params) → values at the data points to ys.
 *
 * Parameters
 *   ys        the data, one value per point
 *   model     params → array of model values, as long as ys
 *   start     first guess of the parameters
 *   lower, upper   bounds per parameter
 *   maxIterations  default 200
 *
 * Returns { params, residuals, rms, iterations, isConverged }: isConverged false when the iterations ran out
 * before the sum of squares stopped falling; the page says so instead of showing the result as an answer.
 */
export function fitLeastSquares({ ys, model, start, lower, upper, maxIterations = 200 }) {
  const n = start.length, m = ys.length;
  const clampAll = p => p.map((v, i) => Math.min(upper[i], Math.max(lower[i], v)));
  const residualsOf = p => { const f = model(p); return Float64Array.from(ys, (y, i) => y - f[i]); };
  const ssOf = r => r.reduce((s, v) => s + v * v, 0);
  let p = clampAll(start.slice()), r = residualsOf(p), ss = ssOf(r), lambda = 1e-3, iterations = 0, isConverged = false;
  for (; iterations < maxIterations; iterations++) {
    // the Jacobian of the model by forward differences, a step per parameter scaled to its size
    const J = [];
    for (let j = 0; j < n; j++) {
      const h = 1e-6 * Math.max(Math.abs(p[j]), 1e-3), q = p.slice();
      q[j] += q[j] + h > upper[j] ? -h : h;
      const f0 = Float64Array.from(r, (v, i) => ys[i] - v), f1 = model(q), step = q[j] - p[j];
      J.push(Float64Array.from(f1, (v, i) => (v - f0[i]) / step));
    }
    // normal equations JᵀJ δ = Jᵀ r, damped on the diagonal
    const A = Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => { let s = 0; for (let i = 0; i < m; i++) s += J[a][i] * J[b][i]; return s; }));
    const g = Array.from({ length: n }, (_, a) => { let s = 0; for (let i = 0; i < m; i++) s += J[a][i] * r[i]; return s; });
    let improved = false;
    for (let tries = 0; tries < 12; tries++) {
      const D = A.map((row, a) => row.map((v, b) => (a === b ? v * (1 + lambda) + 1e-30 : v)));
      const delta = solveLinear(D, g);
      if (!delta) { lambda *= 10; continue; }
      const q = clampAll(p.map((v, j) => v + delta[j])), rq = residualsOf(q), sq = ssOf(rq);
      if (sq < ss) {
        const drop = (ss - sq) / Math.max(ss, 1e-300);
        p = q; r = rq; ss = sq; lambda = Math.max(lambda / 10, 1e-12); improved = true;
        if (drop < 1e-8) isConverged = true;
        break;
      }
      lambda *= 10;
    }
    // no step lowers the sum of squares any more: at a minimum (or a bound)
    if (!improved) { isConverged = true; break; }
    if (isConverged) break;
  }
  return { params: p, residuals: r, rms: Math.sqrt(ss / m), iterations, isConverged };
}

/** Solve D x = b for a small square D by Gaussian elimination with partial pivoting; null if it is singular. */
function solveLinear(D, b) {
  const n = b.length, A = D.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    if (Math.abs(A[piv][c]) < 1e-300) return null;
    [A[c], A[piv]] = [A[piv], A[c]];
    for (let r = c + 1; r < n; r++) { const f = A[r][c] / A[c][c]; for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; }
  }
  const x = new Array(n);
  for (let r = n - 1; r >= 0; r--) { let s = A[r][n]; for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k]; x[r] = s / A[r][r]; }
  return x;
}
