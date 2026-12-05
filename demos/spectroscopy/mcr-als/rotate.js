/**
 * The maths of the Ambiguity page, free of the page so it can be checked on
 * its own: two species, their true profiles and spectra, and the matrix T
 * that mixes them without changing the fit.
 *
 *   X = C Sᵀ = (C T)(T⁻¹ Sᵀ),   T = [1 a; b 1],   det T = 1 − a b
 *
 *   c_A' = c_A + b c_B          s_A' = (s_A − a s_B) / det T
 *   c_B' = c_B + a c_A          s_B' = (s_B − b s_A) / det T
 *
 * and a scale d on A: c_A' · d, s_A' / d (the intensity ambiguity).
 */

/** The sliders of a and b run from −R_MAX to R_MAX, so det T stays above 0.75. */
export const R_MAX = 0.5;

/** The rotated profiles and spectra. cA, cB: one value per spectrum; sA, sB: one per point. */
export function rotate({ cA, cB, sA, sB }, a, b, d = 1) {
  const det = 1 - a * b;
  return {
    det,
    cA: cA.map((x, i) => d * (x + b * cB[i])),
    cB: cB.map((x, i) => x + a * cA[i]),
    sA: sA.map((x, j) => (x - a * sB[j]) / (det * d)),
    sB: sB.map((x, j) => (x - b * sA[j]) / det),
  };
}

/** How far a curve goes below zero, as a fraction of its maximum (0: nowhere; Infinity: nowhere above zero). */
export function negativity(v) {
  let lo = Infinity, hi = -Infinity;
  for (const x of v) { if (x < lo) lo = x; if (x > hi) hi = x; }
  return hi > 0 ? Math.max(0, -lo / hi) : Infinity;
}

/**
 * The values t in [−R_MAX, R_MAX] for which x + t·y is non-negative within
 * the tolerance (its minimum not below −tol × its maximum): the interval
 * around t = 0, found by stepping outwards and then halving the last step.
 */
export function interval(x, y, tol) {
  const ok = t => negativity(x.map((v, i) => v + t * y[i])) <= tol + 1e-12;
  if (!ok(0)) return [0, 0];
  const edge = dir => {
    const step = 0.01;
    let good = 0;
    while (Math.abs(good) < R_MAX - 1e-9 && ok(good + dir * step)) good += dir * step;
    if (Math.abs(good) >= R_MAX - 1e-9) return dir * R_MAX;
    let bad = good + dir * step;
    for (let i = 0; i < 14; i++) { const mid = (good + bad) / 2; if (ok(mid)) good = mid; else bad = mid; }
    return good;
  };
  return [edge(-1), edge(1)];
}

/**
 * Where a and b may lie. a is limited by B's profile (c_B + a c_A) and by
 * A's spectrum (s_A − a s_B); b by A's profile and B's spectrum. A
 * constraint that is off limits nothing. Returns for a and for b
 * { lo, hi, loBy, hiBy, c: [lo, hi], s: [lo, hi] }, with loBy and hiBy
 * 'C', 'S' or '' (the edge of the slider).
 */
export function bounds({ cA, cB, sA, sB }, { nnC, nnS, tol }) {
  const free = [-R_MAX, R_MAX], neg = v => v.map(x => -x);
  const one = (c, s) => {
    const lo = Math.max(c[0], s[0]), hi = Math.min(c[1], s[1]);
    const by = (v, pick) => (Math.abs(v) >= R_MAX - 1e-9 ? '' : pick);
    return { lo, hi, loBy: by(lo, c[0] >= s[0] ? 'C' : 'S'), hiBy: by(hi, c[1] <= s[1] ? 'C' : 'S'), c, s };
  };
  return {
    a: one(nnC ? interval(cB, cA, tol) : free, nnS ? interval(sA, neg(sB), tol) : free),
    b: one(nnC ? interval(cA, cB, tol) : free, nnS ? interval(sB, neg(sA), tol) : free),
  };
}

/** Residual error in %: 100 √(Σ e² / Σ x²), e = X − c_A s_Aᵀ − c_B s_Bᵀ. */
export function relativeError(X, { cA, cB, sA, sB }) {
  let e2 = 0, x2 = 0;
  for (let i = 0; i < X.length; i++) {
    const row = X[i], a = cA[i], b = cB[i];
    for (let j = 0; j < row.length; j++) { const e = row[j] - a * sA[j] - b * sB[j]; e2 += e * e; x2 += row[j] * row[j]; }
  }
  return 100 * Math.sqrt(e2 / (x2 || 1));
}

/** Pointwise lowest and highest of curve(t) for t from lo to hi: the band a curve can lie in. */
export function envelope(curve, lo, hi, n = 21) {
  let min = null, max = null;
  for (let k = 0; k < n; k++) {
    const v = curve(n > 1 ? lo + (hi - lo) * k / (n - 1) : lo);
    if (!min) { min = Array.from(v); max = Array.from(v); continue; }
    for (let i = 0; i < v.length; i++) { if (v[i] < min[i]) min[i] = v[i]; if (v[i] > max[i]) max[i] = v[i]; }
  }
  return { min, max };
}
