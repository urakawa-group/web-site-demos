/**
 * Generalized Complex Numbers · Three Number Systems, without the page: the settings, the cases with their texts, and solve().
 * No drawing and no document in here, so tests/claims.mjs can run every case and check its text.
 *
 * Settings:
 *   p, q      the relation x² = q x + p
 *   theta     the parameter θ of e^(xθ)
 *   a, b      the number z = a + b x;   c, d   the number w = c + d x
 */
import { algebra, discriminant, kindOf, unitPoint } from '../numbers.js';

export const LIMITS = { p: [-2.5, 2.5], q: [-2.5, 2.5], theta: [-3, 3], a: [-3, 3], b: [-3, 3], c: [-3, 3], d: [-3, 3] };
export const KIND_NAME = { complex: 'complex', dual: 'dual', split: 'split-complex' };
export const MOVE = { complex: 'a rotation', dual: 'a shear', split: 'a hyperbolic rotation' };
const cs = (o = {}) => ({ p: -1, q: 0, theta: 0.785, a: 1, b: 2, c: 3, d: -1, ...o });

export const CASES = [
  {
    id: 'complex', title: 'x² = −1: Complex Numbers', s: cs(),
    text: `<p>The imaginary unit. In the product (1 + 2<i>x</i>)(3 − <i>x</i>) the term −2<i>x</i>² becomes +2 and joins the real part: 5 + 5<i>x</i>. e<sup><i>xθ</i></sup> runs on the unit circle, at <i>θ</i> = 0.785 at 0.707 + 0.707<i>x</i>, and multiplying by it turns the plane by that angle.</p><p>Drag the point in panel 1 across the parabola.</p>`,
  },
  {
    id: 'dual', title: 'x² = 0: Dual Numbers', s: cs({ p: 0 }),
    text: `<p>The unit whose square is zero. The same product loses its term with <i>x</i>²: 3 + 5<i>x</i>, and 5 = 1 × (−1) + 2 × 3 is the product rule. e<sup><i>xθ</i></sup> = 1 + 0.785<i>x</i> runs on the straight line <i>a</i> = 1: its series stops after two terms. Multiplying by it shears the plane.</p>`,
  },
  {
    id: 'split', title: 'x² = +1: Split-Complex Numbers', s: cs({ p: 1 }),
    text: `<p>A unit that squares to +1 without being 1 or −1. Now −2<i>x</i>² becomes −2 in the real part: 1 + 5<i>x</i>. e<sup><i>xθ</i></sup> = cosh <i>θ</i> + <i>x</i> sinh <i>θ</i> runs on a hyperbola, at <i>θ</i> = 0.785 at 1.324 + 0.868<i>x</i>. The dotted lines <i>a</i> = ± <i>b</i> are numbers without an inverse.</p>`,
  },
  {
    id: 'disguise', title: 'x² = 2x − 1: A Dual Number in Disguise', s: cs({ p: -1, q: 2 }),
    text: `<p>The relation has <i>p</i> = −1 as for the complex numbers, but with <i>q</i> = 2 the discriminant is 2² − 4 = 0: the point lies on the parabola. It says (<i>x</i> − 1)² = 0, so <i>x</i> − 1 is the dual unit. The numbers without an inverse lie on the line <i>a</i> = −<i>b</i>.</p><p>Change <i>p</i> by a little to either side: the system becomes complex or split-complex.</p>`,
  },
  {
    id: 'golden', title: 'x² = x + 1: Split-Complex by Another Relation', s: cs({ p: 1, q: 1 }),
    text: `<p>The relation of the golden ratio, with the discriminant 1 + 4 = 5: positive, so the numbers are split-complex ones in other coordinates. The product is (3 − 2) + (5 − 2)<i>x</i> = 1 + 3<i>x</i>: the term −2<i>x</i>² is replaced by −2<i>x</i> − 2. The curve of norm 1 is a hyperbola again, tilted.</p>`,
  },
  {
    id: 'zero', title: 'Two Numbers Whose Product Is Zero', s: cs({ p: 1, a: 1, b: 1, c: 1, d: -1 }),
    text: `<p>Split-complex numbers: (1 + <i>x</i>)(1 − <i>x</i>) = 1 − <i>x</i>² = 0, although neither factor is zero. Both have the norm 0 and no inverse; they lie on the dotted lines of panel 2. Complex numbers have no such pair, which makes them a field.</p><p>Switch to the dual numbers and set both numbers to <i>x</i>: the product is zero as well.</p>`,
  },
];

/**
 * Everything the page shows for a relation: its kind, the point u = e^(xθ) with its norm, the path of e^(xθ)
 * over θ, the curve of norm 1 and the lines of norm 0, the product z w term by term, and norm and inverse of z.
 */
export function solve(s) {
  const rel = { p: s.p, q: s.q }, A = algebra(rel), D = discriminant(rel), kind = kindOf(rel, 1e-9), z = [s.a, s.b], w = [s.c, s.d];
  const thetas = Array.from({ length: 121 }, (_, i) => -3 + 6 * i / 120), path = thetas.map(t => unitPoint(A, t)), u = unitPoint(A, s.theta);
  // a² + q a b − p b² = 1 solved for a at each b: a = [−q b ± √(D b² + 4)] / 2
  const bs = Array.from({ length: 241 }, (_, i) => -4 + 8 * i / 240).filter(b => D * b * b + 4 >= 0);
  const unit = [1, -1].map(sg => bs.map(b => [(-s.q * b + sg * Math.sqrt(D * b * b + 4)) / 2, b]));
  // norm 0: a = b (−q ± √D)/2, real lines only for D ≥ 0
  const zero = kind === 'complex' ? [] : (kind === 'dual' ? [1] : [1, -1]).map(sg => (-s.q + sg * Math.sqrt(Math.max(D, 0))) / 2);
  const ac = s.a * s.c, cross = s.a * s.d + s.b * s.c, bd = s.b * s.d, nz = A.norm(z);
  return { A, D, kind, u, normU: A.norm(u), path, unit, zero, z, w, zw: A.mul(z, w), terms: { ac, cross, bd }, normZ: nz, normW: A.norm(w), inverse: Math.abs(nz) > 1e-12 ? A.inv(z) : null };
}
