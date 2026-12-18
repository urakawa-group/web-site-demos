/**
 * Generalized Complex Numbers | 2nd Derivative with Hyper-Dual Numbers, without the page: the settings, the cases with their texts, and solve().
 * No drawing and no document in here, so tests/claims.mjs can run every case and check its text.
 *
 * Settings:
 *   fn      the function: one of one variable (FUNCTIONS with a second derivative) or of two (FUNCTIONS2)
 *   x       where the derivative is taken
 *   y       the second variable; used by the functions of two variables only
 *   lh      log₁₀ of the step size h of the central difference and of the complex step
 */
import { FUNCTIONS, FUNCTIONS2, seconds, errors2 } from '../functions.js';
import { algebra, hyperdual, RELATIONS } from '../numbers.js';

/** The functions of this page by key: those of one variable that have a second derivative in closed form, then those of two. */
export const FNS = { ...Object.fromEntries(Object.entries(FUNCTIONS).filter(([, F]) => F.d2)), ...FUNCTIONS2 };
export const LIMITS = { x: [0.2, 3], y: [0.5, 3], lh: [-16, 0] };
/** How far the two neighbours of panel 1 lie from y, for a function of two variables. */
export const DY = 0.3;
const cs = (fn, o = {}) => ({ fn, x: FNS[fn].x0, y: FNS[fn].y0 ?? 1, lh: -4, ...o });

export const CASES = [
  {
    id: 'curve', title: 'A Second Derivative: Three Ways to the Curvature', s: cs('product'),
    text: `<p><i>x</i> sin <i>x</i> at <i>x</i> = 1.2, where the second derivative is −0.3937. With a step size of 10⁻⁴ the central difference is off by 9.0 · 10⁻⁸ of it and the complex step by 2.2 · 10⁻⁸; a step ten times smaller makes both worse. The hyper-dual number returns the function, the slope twice, and the second derivative, without a step.</p><p>Drag the green ruler in panel 3 to change the step size.</p>`,
  },
  {
    id: 'large', title: 'Too Large a Step Size: Truncation', s: cs('nested', { lh: -1 }),
    text: `<p>exp(sin <i>x</i>) · ln <i>x</i> at <i>x</i> = 2 with a step size of 0.1. The central difference and the complex step both cut the Taylor series off after the same term and are both off by 0.32 %. Each decade less in the step size takes the error down by two decades.</p>`,
  },
  {
    id: 'cancel', title: 'Too Small a Step Size: The Complex Step Loses Too', s: cs('nested', { lh: -8 }),
    text: `<p>The same function with a step size of 10⁻⁸. For a first derivative the complex step was safe at any step. For the second it has to subtract the real part from the function value [@fike, Eq. 7]: the two agree in every digit, and it returns zero, an error of 100 %. The central difference is off by 176 %.</p><p>The step size enters squared, so cancellation sets in at 10⁻⁴ already.</p>`,
  },
  {
    id: 'martins', title: 'The Example of Martins et al., Once More', s: cs('martins', { lh: -3 }),
    text: `<p>e<sup><i>x</i></sup>/√(sin³<i>x</i> + cos³<i>x</i>) at <i>x</i> = 1.5 [@martins, Eq. 12]. The hyper-dual number gives the second derivative 9.4630736816 in every digit a double holds. At a step size of 10⁻³ the central difference and the complex step are both off by 8.6 · 10⁻⁷, six digits; no step takes the complex step past eight.</p>`,
  },
  {
    id: 'cross', title: 'Two Variables: The Mixed Derivative', s: cs('power'),
    text: `<p><i>x</i>² <i>y</i>³ at <i>x</i> = 1.5, <i>y</i> = 2. One unit sits on each variable, and one evaluation returns four numbers: the function 18, the slope along <i>x</i> 24, the slope along <i>y</i> 27, and the mixed derivative 36, which says how the slope along <i>x</i> changes with <i>y</i>. Panel 1 shows it: from <i>y</i> = 1.7 to 2.3 the slope grows from 14.7 to 36.5.</p>`,
  },
  {
    id: 'wave', title: 'A Mixed Derivative from Four Points', s: cs('wave', { lh: -8 }),
    text: `<p>sin(<i>x y</i>) + e<sup><i>x</i></sup> ln <i>y</i> at <i>x</i> = 1.2, <i>y</i> = 2, where the mixed derivative is −0.6984. The central difference needs four function values around the point; at a step size of 10⁻⁸ they cancel, and it returns −2.22, off by 218 %. A complex step cannot be used here at all: it has one unit for two directions.</p>`,
  },
];

const HD = hyperdual(), DU = algebra(RELATIONS.dual);
/** log₁₀ h of the points of the error curves: every quarter decade from 1 down to 10⁻¹⁶. */
const GRID = Array.from({ length: 65 }, (_, i) => -i / 4);
/**
 * The second derivative by each way at the step size of the settings (functions.js: seconds), the errors, the error
 * curves over the step size, and what panel 1 draws: for one variable the function around x, for two the function
 * along x at y − DY, y and y + DY, each with its slope at x. cache: a Map kept between calls for the curves.
 */
export function solve(s, cache = new Map()) {
  const F = FNS[s.fn], two = !!F.dxy, h = 10 ** s.lh, key = `${s.fn}/${s.x}/${s.y}`;
  if (!cache.has(key)) { cache.clear(); cache.set(key, GRID.map(lh => ({ lh, ...errors2(F, s.x, s.y, 10 ** lh) }))); }
  const real = (x, y) => F.f(DU, [x, 0], [y, 0])[0];
  const slices = two ? [s.y - DY, s.y, s.y + DY].map(y => ({ y, slope: F.f(HD, [s.x, 1, 0, 0], [y, 0, 1, 0])[1] })) : null;
  return { F, two, h, D: seconds(F, s.x, s.y, h), E: errors2(F, s.x, s.y, h), curve: cache.get(key), slices, real };
}
