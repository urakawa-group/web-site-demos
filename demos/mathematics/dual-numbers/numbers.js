/**
 * Numbers with one unit beside the reals: z = a + b x with x² = q x + p. The relation (p, q) is the algebra:
 * complex numbers (x² = −1), dual numbers (x² = 0), split-complex numbers (x² = +1) and every other choice, which
 * is one of these three in disguise by the sign of the discriminant D = q² + 4p. The engine of the dual-number
 * pages; no page and no document in here.
 *
 * A number is a pair [a, b]. algebra(p, q) gives the operations on such pairs; a function written against them
 * (functions.js) never knows which number flows through it. hyperdual() gives the same operations for numbers
 * with two dual units, [a, b, c, d] = a + b ε₁ + c ε₂ + d ε₁ε₂, which carry a second derivative.
 */
export const RELATIONS = { complex: { p: -1, q: 0, unit: 'i', name: 'complex' }, dual: { p: 0, q: 0, unit: 'ε', name: 'dual' }, split: { p: 1, q: 0, unit: 'j', name: 'split-complex' } };
/** The discriminant of a relation and the kind of number it gives: 'complex' (D < 0), 'dual' (D = 0), 'split' (D > 0). */
export const discriminant = ({ p, q }) => q * q + 4 * p;
export const kindOf = (rel, tol = 1e-12) => { const D = discriminant(rel); return D < -tol ? 'complex' : D > tol ? 'split' : 'dual'; };

/**
 * A real function for these numbers: f, its derivative df and its second derivative d2 on the reals, and c, the
 * same function of a complex number [re, im]. par: a parameter both take (the exponent of a power).
 */
const C = {
  exp: ([a, b]) => [Math.exp(a) * Math.cos(b), Math.exp(a) * Math.sin(b)],
  log: ([a, b]) => [Math.log(Math.hypot(a, b)), Math.atan2(b, a)],
};
export const ELEMENTARY = {
  exp: { f: Math.exp, df: Math.exp, d2: Math.exp, c: C.exp },
  log: { f: Math.log, df: x => 1 / x, d2: x => -1 / (x * x), c: C.log },
  sin: { f: Math.sin, df: Math.cos, d2: x => -Math.sin(x), c: ([a, b]) => [Math.sin(a) * Math.cosh(b), Math.cos(a) * Math.sinh(b)] },
  cos: { f: Math.cos, df: x => -Math.sin(x), d2: x => -Math.cos(x), c: ([a, b]) => [Math.cos(a) * Math.cosh(b), -Math.sin(a) * Math.sinh(b)] },
  pow: { f: (x, n) => x ** n, df: (x, n) => n * x ** (n - 1), d2: (x, n) => n * (n - 1) * x ** (n - 2), c: (z, n) => { const [l, t] = C.log(z); return C.exp([n * l, n * t]); } },
  // the absolute value as a program written for reals computes it: the modulus of a complex number, which is
  // real, so its derivative is lost; a dual number keeps the sign rule of the derivative
  abs: { f: Math.abs, df: Math.sign, d2: () => 0, c: ([a, b]) => [Math.hypot(a, b), 0] },
  // the analytic absolute value of Martins et al. (Eq. 14): the sign of the real part decides
  absAnalytic: { f: Math.abs, df: Math.sign, d2: () => 0, c: ([a, b]) => (a < 0 ? [-a, -b] : [a, b]) },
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

/**
 * The operations on hyper-dual numbers [a, b, c, d] = a + b ε₁ + c ε₂ + d ε₁ε₂ with ε₁² = ε₂² = 0 and ε₁ε₂ ≠ 0
 * (Fike and Alonso 2011, Eqs. 22 to 25; Rehner and Bauer 2021, Eqs. 8 to 11). Same names as algebra(), so every
 * function written against those runs with these numbers too.
 *   of(a, b, c, d)  a number; add, sub, mul, div; scale(z, k) by a real; inv(z); fn(name, z, n)
 * A function of x + ε₁ + ε₂ returns [f, f′, f′, f″]; of (x + ε₁, y + ε₂) it returns [f, ∂f/∂x, ∂f/∂y, ∂²f/∂x∂y].
 */
export function hyperdual() {
  const mul = (a, b) => [a[0] * b[0], a[0] * b[1] + a[1] * b[0], a[0] * b[2] + a[2] * b[0], a[0] * b[3] + a[1] * b[2] + a[2] * b[1] + a[3] * b[0]];
  // the chain rule: a real function with the value g, the slope g1 and the second derivative g2 at the real part
  const lift = (z, g, g1, g2) => [g, g1 * z[1], g1 * z[2], g2 * z[1] * z[2] + g1 * z[3]];
  const inv = z => lift(z, 1 / z[0], -1 / z[0] ** 2, 2 / z[0] ** 3);
  return {
    kind: 'hyperdual', of: (a, b = 0, c = 0, d = 0) => [a, b, c, d], add: (z, w) => z.map((v, i) => v + w[i]), sub: (z, w) => z.map((v, i) => v - w[i]),
    scale: (z, k) => z.map(v => k * v), mul, inv, div: (z, w) => mul(z, inv(w)),
    fn: (name, z, n) => { const g = ELEMENTARY[name]; return lift(z, g.f(z[0], n), g.df(z[0], n), g.d2(z[0], n)); },
  };
}
