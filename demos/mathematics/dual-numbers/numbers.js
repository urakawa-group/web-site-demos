/**
 * Numbers with one unit beside the reals: z = a + b x with x² = q x + p. The relation (p, q) is the algebra:
 * complex numbers (x² = −1), dual numbers (x² = 0), split-complex numbers (x² = +1) and every other choice, which
 * is one of these three in disguise by the sign of the discriminant D = q² + 4p. The engine of the dual-number
 * pages; no page and no document in here.
 *
 * A number is a pair [a, b]. algebra(p, q) gives the operations on such pairs; a function written against them
 * (functions.js) never knows which number flows through it.
 */
export const RELATIONS = { complex: { p: -1, q: 0, unit: 'i', name: 'complex' }, dual: { p: 0, q: 0, unit: 'ε', name: 'dual' }, split: { p: 1, q: 0, unit: 'j', name: 'split-complex' } };
/** The discriminant of a relation and the kind of number it gives: 'complex' (D < 0), 'dual' (D = 0), 'split' (D > 0). */
export const discriminant = ({ p, q }) => q * q + 4 * p;
export const kindOf = (rel, tol = 1e-12) => { const D = discriminant(rel); return D < -tol ? 'complex' : D > tol ? 'split' : 'dual'; };

/**
 * A real function for these numbers: f and its derivative df on the reals, and c, the same function of a complex
 * number [re, im]. par: a parameter both take (the exponent of a power).
 */
const C = {
  exp: ([a, b]) => [Math.exp(a) * Math.cos(b), Math.exp(a) * Math.sin(b)],
  log: ([a, b]) => [Math.log(Math.hypot(a, b)), Math.atan2(b, a)],
};
export const ELEMENTARY = {
  exp: { f: Math.exp, df: Math.exp, c: C.exp },
  log: { f: Math.log, df: x => 1 / x, c: C.log },
  sin: { f: Math.sin, df: Math.cos, c: ([a, b]) => [Math.sin(a) * Math.cosh(b), Math.cos(a) * Math.sinh(b)] },
  cos: { f: Math.cos, df: x => -Math.sin(x), c: ([a, b]) => [Math.cos(a) * Math.cosh(b), -Math.sin(a) * Math.sinh(b)] },
  pow: { f: (x, n) => x ** n, df: (x, n) => n * x ** (n - 1), c: (z, n) => { const [l, t] = C.log(z); return C.exp([n * l, n * t]); } },
  // the absolute value as a program written for reals computes it: the modulus of a complex number, which is
  // real, so its derivative is lost; a dual number keeps the sign rule of the derivative
  abs: { f: Math.abs, df: Math.sign, c: ([a, b]) => [Math.hypot(a, b), 0] },
  // the analytic absolute value of Martins et al. (Eq. 14): the sign of the real part decides
  absAnalytic: { f: Math.abs, df: Math.sign, c: ([a, b]) => (a < 0 ? [-a, -b] : [a, b]) },
};

/**
 * The operations of the algebra x² = q x + p on pairs [a, b]:
 *   of(a, b)        a number; add, sub, mul, div; scale(z, k) by a real; inv(z); norm(z) = z z̄, a real
 *   fn(name, z, n)  an elementary function (ELEMENTARY) of a number
 * The one rule of the algebra is in mul: x² is replaced by q x + p, and nowhere else.
 */
export function algebra({ p, q }) {
  const D = q * q + 4 * p, kind = kindOf({ p, q }), r = Math.sqrt(Math.abs(D)) / 2;   // x = q/2 + r E with E² = −1, 0 or +1
  const mul = ([a, b], [c, d]) => [a * c + p * b * d, a * d + b * c + q * b * d];
  const norm = ([a, b]) => a * a + q * a * b - p * b * b;
  const inv = z => { const n = norm(z); return [(z[0] + q * z[1]) / n, -z[1] / n]; };
  // to the canonical unit E and back: a + b x = (a + b q/2) + (b r) E; for dual numbers r is taken as 1
  const s = kind === 'dual' ? 1 : r, toE = ([a, b]) => [a + b * q / 2, b * s], fromE = ([u, v]) => [u - v / s * q / 2, v / s];
  function fn(name, z, n) {
    const g = ELEMENTARY[name], [u, v] = toE(z);
    if (kind === 'complex') return fromE(g.c([u, v], n));
    if (kind === 'dual') return fromE([g.f(u, n), g.df(u, n) * v]);
    // split-complex: the function acts on the two idempotent parts u + v and u − v
    const hi = g.f(u + v, n), lo = g.f(u - v, n);
    return fromE([(hi + lo) / 2, (hi - lo) / 2]);
  }
  return {
    p, q, kind, of: (a, b = 0) => [a, b], add: (z, w) => [z[0] + w[0], z[1] + w[1]], sub: (z, w) => [z[0] - w[0], z[1] - w[1]],
    scale: (z, k) => [k * z[0], k * z[1]], mul, norm, inv, div: (z, w) => mul(z, inv(w)), fn,
  };
}

/** e^(xθ) in the algebra: the point of the unit curve at the parameter θ. */
export const unitPoint = (A, theta) => A.fn('exp', [0, theta]);
