/**
 * Generalized Complex Numbers | 1st Derivative from One Evaluation, without the page: the settings, the cases with their texts,
 * and solve(). No drawing and no document in here, so tests/claims.mjs can run every case and check its text.
 *
 * Settings:
 *   fn      the function (functions.js)
 *   x       where its derivative is taken
 *   lh      log₁₀ of the step size h
 *   far     the step size axis of panel 3 down to 10⁻³⁰⁰ instead of 10⁻²⁰ (display only)
 */
import { FUNCTIONS, derivatives, errors } from '../functions.js';
import { algebra, RELATIONS } from '../numbers.js';

export const LIMITS = { x: [-3, 3], lh: [-300, 0] };
export const DISPLAY_ONLY = ['far'];
const cs = (fn, o = {}) => ({ fn, x: FUNCTIONS[fn].x0, lh: -4, far: false, ...o });

export const CASES = [
  {
    id: 'cubic', title: 'A Polynomial: Four Ways to the Slope', s: cs('cubic'),
    text: `<p><i>x</i>³ − 2<i>x</i> at <i>x</i> = 1.5, where the slope is 4.75. With a step size of 10⁻⁴ the forward difference is off by 9.5 · 10⁻⁵ of the slope; the central difference and the complex step, both of second order, by 2.1 · 10⁻⁹. The dual number returns 4.75 without a step.</p><p>Drag the green ruler in panel 3 to change the step size.</p>`,
  },
  {
    id: 'large', title: 'Too Large a Step Size: Truncation', s: cs('nested', { lh: -1 }),
    text: `<p>exp(sin <i>x</i>) · ln <i>x</i> at <i>x</i> = 2 with a step size of 0.1. Every way that has a step size cuts the Taylor series off: the forward difference is off by 27 %, the central difference by 0.37 %, the complex step by 0.39 %. The dual number is exact: its series ends by itself.</p><p>Make the step size smaller and watch the three errors fall, the forward one more slowly.</p>`,
  },
  {
    id: 'cancel', title: 'Too Small a Step Size: Cancellation', s: cs('product', { lh: -12 }),
    text: `<p><i>x</i> sin <i>x</i> at <i>x</i> = 1.2 with a step size of 10⁻¹². The two function values of a difference now agree in most of their digits, and the subtraction loses them: both differences are off by about 10⁻⁴, worse than at 10⁻⁸. The complex step subtracts nothing and is exact to rounding.</p><p>Go to 10⁻¹⁶: the differences return a slope of zero.</p>`,
  },
  {
    id: 'martins', title: 'The Example of Martins et al.', s: cs('martins', { lh: -20, far: true }),
    text: `<p>e<sup><i>x</i></sup>/√(sin³<i>x</i> + cos³<i>x</i>) at <i>x</i> = 1.5, the example with which Martins et al. compare the methods [@martins, Eq. 12 and Fig. 1]. At a step size of 10⁻²⁰ both differences have lost everything, an error of 100 %. The complex step gives the slope 4.0534278938986 to all digits, and keeps doing so down to 10⁻³⁰⁰.</p>`,
  },
  {
    id: 'abs', title: 'An Absolute Value: The Complex Step Goes Wrong', s: cs('abs', { lh: -20 }),
    text: `<p>|<i>x</i>| sin <i>x</i> at <i>x</i> = −1.2, where the slope is 1.367. The absolute value of a complex number is its modulus, a real number, so the imaginary part of |<i>x</i>| is lost: the complex step returns 0.435, wrong by 68 % at every step size. The dual number carries the derivative of |<i>x</i>|, the sign of <i>x</i>, and is exact.</p>`,
  },
  {
    id: 'absAnalytic', title: 'The Absolute Value, Made Analytic', s: cs('absAnalytic', { lh: -20 }),
    text: `<p>The same function with the absolute value of Martins et al., which takes its sign from the real part [@martins, Eq. 14]. The complex step is exact again, 1.3668683913392.</p><p>A program has to be searched for such functions before the complex step can be trusted; branches and comparisons need the same care.</p>`,
  },
];

const CX = algebra(RELATIONS.complex), DU = algebra(RELATIONS.dual);
/** log₁₀ h of the points of the error curves: every quarter decade down to 10⁻²⁰, every decade below. */
const GRID = [...Array.from({ length: 81 }, (_, i) => -i / 4), ...Array.from({ length: 280 }, (_, i) => -21 - i)];
/**
 * The derivative by the four ways at the step size of the settings, their errors, the error curves over the step size,
 * and what one evaluation with a complex and with a dual number returns. cache: a Map kept between calls for
 * the curves, which depend on the function and x only.
 */
export function solve(s, cache = new Map()) {
  const F = FUNCTIONS[s.fn], h = 10 ** s.lh, key = `${s.fn}/${s.x}`;
  if (!cache.has(key)) { cache.clear(); cache.set(key, GRID.map(lh => ({ lh, ...errors(F, s.x, 10 ** lh) }))); }
  const zc = F.f(CX, [s.x, h]), zd = F.f(DU, [s.x, 1]);
  return { F, h, D: derivatives(F, s.x, h), E: errors(F, s.x, h), curve: cache.get(key), complex: zc, dual: zd, real: x => F.f(DU, [x, 0])[0] };
}
