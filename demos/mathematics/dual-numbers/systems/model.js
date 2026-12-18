/**
 * Generalized Complex Numbers | Three Number Systems, without the page: the settings, the cases with their texts, and solve().
 * No drawing and no document in here, so tests/claims.mjs can run every case and check its text.
 *
 * Settings:
 *   p, q      the relation x² = q x + p
 *   theta     the parameter θ of e^(xθ), in rad
 *   a, b      the number z₁ = a + b x;   c, d   the number z₂ = c + d x
 *   map       what panel 3 does to the plane: 'mul' (times e^(xθ)), 'square' (z²), 'exp' (e^z), 'inv' (1/z)   (display only)
 *   op        what panel 4 does with z₁ and z₂: 'add', 'mul' or 'div'   (display only)
 */
import { algebra, discriminant, kindOf, unitPoint, RELATIONS } from '../numbers.js';

export const LIMITS = { p: [-2.5, 2.5], q: [-2.5, 2.5], theta: [-Math.PI, Math.PI], a: [-3, 3], b: [-3, 3], c: [-3, 3], d: [-3, 3] };
export const MAPS = ['mul', 'square', 'exp', 'inv'];
export const OPS = ['add', 'mul', 'div'];
/** The letter of the unit: i, ε or j for the three canonical relations, x for every other one. */
export const unitOf = ({ p, q }) => Object.values(RELATIONS).find(r => r.p === p && r.q === q)?.unit ?? 'x';
export const KIND_NAME = { complex: 'complex', dual: 'dual', split: 'split-complex' };
export const MOVE = { complex: 'a rotation', dual: 'a shear', split: 'a hyperbolic rotation' };
const cs = (o = {}) => ({ p: -1, q: 0, theta: Math.PI / 4, a: 1, b: 2, c: 3, d: -1, map: 'mul', op: 'mul', ...o });

export const CASES = [
  {
    id: 'complex', title: 'x² = −1: Complex Numbers', s: cs(),
    text: `<p>The imaginary unit. In the product (1 + 2i)(3 − i) the term −2i² becomes +2 and joins the real part: 5 + 5i. e<sup>i<i>θ</i></sup> runs on the unit circle, at <i>θ</i> = π/4 at 0.707 + 0.707i, and multiplying by it turns the plane by that angle.</p><p>Drag the point in panel 1 across the parabola.</p>`,
  },
  {
    id: 'dual', title: 'x² = 0: Dual Numbers', s: cs({ p: 0 }),
    text: `<p>The unit whose square is zero. The same product loses its term with ε²: 3 + 5ε, and 5 = 1 · (−1) + 2 · 3 is the product rule. e<sup>ε<i>θ</i></sup> = 1 + 0.785ε runs on the straight line <i>a</i> = 1: its series stops after two terms. Multiplying by it shears the plane.</p>`,
  },
  {
    id: 'split', title: 'x² = +1: Split-Complex Numbers', s: cs({ p: 1 }),
    text: `<p>A unit that squares to +1 without being 1 or −1. Now −2j² becomes −2 in the real part: 1 + 5j. e<sup>j<i>θ</i></sup> = cosh <i>θ</i> + j sinh <i>θ</i> runs on a hyperbola, at <i>θ</i> = π/4 at 1.325 + 0.869j. The dotted lines <i>a</i> = ± <i>b</i> are numbers without an inverse.</p>`,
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
    text: `<p>Split-complex numbers: (1 + j)(1 − j) = 1 − j² = 0, although neither factor is zero. Both have the norm 0 and no inverse; they lie on the dotted lines of panel 2. Complex numbers have no such pair, which makes them a field.</p><p>Switch to the dual numbers and set both numbers to ε: the product is zero as well.</p>`,
  },
];

/** A number, or null where the map has no value there (1/z of a number without an inverse). */
const MAP = {
  mul: (A, z, u) => A.mul(z, u),
  square: (A, z) => A.mul(z, z),
  exp: (A, z) => A.fn('exp', z),
  inv: (A, z) => (Math.abs(A.norm(z)) > 1e-9 ? A.inv(z) : null),
};
// a unit square as a grid of 4 × 4 cells, each line in 40 steps, so a map that bends it, and the angles where its
// lines cross, can be seen. It starts at a = 0.5, so no point of it is 0, which 1/z cannot map. The lines b = 0, 0.25,
// …, 1 come first (index 0 to 4), then a = 0.5, 0.75, …, 1.5 (5 to 9); 0, 4, 5 and 9 are the edge of the square
const edge = (a0, b0, a1, b1) => Array.from({ length: 41 }, (_, i) => [a0 + (a1 - a0) * i / 40, b0 + (b1 - b0) * i / 40]);
const STEPS = [0, 0.25, 0.5, 0.75, 1];
export const GRID_EDGE = [0, 4, 5, 9];
const SQUARE = [...STEPS.map(b => edge(0.5, b, 1.5, b)), ...STEPS.map(f => edge(0.5 + f, 0, 0.5 + f, 1))];

/**
 * Everything the page shows for a relation: its kind, the point u = e^(xθ) with its norm, the path of e^(xθ)
 * over θ, the curve of norm 1 and the lines of norm 0; for panel 3 the square and z₁ under the map, with the way
 * z₁ goes there when multiplied by e^(xθ′) for θ′ from 0 to θ; and z₁ + z₂, z₁ z₂ and z₁ / z₂ term by term.
 */
export function solve(s) {
  const rel = { p: s.p, q: s.q }, A = algebra(rel), D = discriminant(rel), kind = kindOf(rel, 1e-9), z = [s.a, s.b], w = [s.c, s.d];
  const thetas = Array.from({ length: 241 }, (_, i) => -Math.PI + 2 * Math.PI * i / 240), path = thetas.map(t => unitPoint(A, t)), u = unitPoint(A, s.theta);
  const f = q => MAP[s.map ?? 'mul'](A, q, u);
  const square = SQUARE.map(e => e.map(f)), image = f(z);
  // the way z₁ goes to its image, step by step along the map: times e^(xθ′) for θ′ from 0 to θ; z₁^s for s from 1 to 2
  // (z²) or to −1 (1/z); exp((1 − t) log z₁ + t z₁) for e^z. Null where the step has no value (no logarithm there)
  const ok = q => (q && q.every(Number.isFinite) ? q : null);
  const step = {
    mul: k => A.mul(z, unitPoint(A, s.theta * k)),
    square: k => A.fn('pow', z, 1 + k),
    inv: k => A.fn('pow', z, 1 - 2 * k),
    exp: k => A.fn('exp', A.add(A.scale(A.fn('log', z), 1 - k), A.scale(z, k))),
  }[s.map ?? 'mul'];
  const way = Array.from({ length: 61 }, (_, i) => { try { return ok(step(i / 60)); } catch { return null; } });
  // a² + q a b − p b² = 1 solved for a at each b: a = [−q b ± √(D b² + 4)] / 2
  const bs = Array.from({ length: 241 }, (_, i) => -4 + 8 * i / 240).filter(b => D * b * b + 4 >= 0);
  const unit = [1, -1].map(sg => bs.map(b => [(-s.q * b + sg * Math.sqrt(D * b * b + 4)) / 2, b]));
  // norm 0: a = b (−q ± √D)/2, real lines only for D ≥ 0
  const zero = kind === 'complex' ? [] : (kind === 'dual' ? [1] : [1, -1]).map(sg => (-s.q + sg * Math.sqrt(Math.max(D, 0))) / 2);
  const ac = s.a * s.c, cross = s.a * s.d + s.b * s.c, bd = s.b * s.d, nz = A.norm(z), nw = A.norm(w);
  // z₁ / z₂: above and below times the conjugate of z₂, (c + q d) − d x, which makes the denominator the real N(z₂)
  const conj = [s.c + s.q * s.d, -s.d], top = A.mul(z, conj), cb = s.b * conj[1];
  const quot = Math.abs(nw) > 1e-12 ? { conj, top, terms: { ac: s.a * conj[0], cross: s.a * conj[1] + s.b * conj[0], bd: cb }, value: [top[0] / nw, top[1] / nw] } : { conj, top: null, value: null };
  return {
    A, D, kind, u, normU: A.norm(u), thetas, path, unit, zero, z, w, base: SQUARE, square, image, way,
    sum: A.add(z, w), zw: A.mul(z, w), terms: { ac, cross, bd }, quot, normZ: nz, normW: nw, inverse: Math.abs(nz) > 1e-12 ? A.inv(z) : null,
  };
}
