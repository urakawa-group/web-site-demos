/**
 * The Peng-Robinson equation of state as a residual Helmholtz energy, written once against the operations of a
 * number (numbers.js): with reals it gives the energy, with dual numbers the pressure, with hyper-dual numbers
 * the second derivatives every other property needs. The equation and the propane parameters are those of the
 * FeOs example notebook on dual numbers; the closed forms below exist only so the tests and the page can check
 * the numbers. No page in here. SI units: K, m³ mol⁻¹, J mol⁻¹, Pa.
 *
 *   A_res(T, v) = −R T ln(1 − b/v) − a α(T) / (2√2 b) · ln[(v + (1 + √2) b) / (v + (1 − √2) b)]
 *   α(T) = [1 + κ (1 − √(T/Tc))]²,  a = 0.45724 R² Tc² / pc,  b = 0.07780 R Tc / pc,  κ = 0.37464 + 1.54226 ω − 0.26992 ω²
 */
import { hyperdual } from './numbers.js';

export const R = 8.314462618;
export const PROPANE = { name: 'propane', Tc: 369.96, pc: 4.25e6, omega: 0.153 };
const S2 = Math.SQRT2, HD = hyperdual();

/** a, b and κ of a substance { Tc, pc, omega }. */
export function parameters({ Tc, pc, omega }) {
  return { Tc, a: 0.45724 * R * R * Tc * Tc / pc, b: 0.07780 * R * Tc / pc, kappa: 0.37464 + (1.54226 - 0.26992 * omega) * omega };
}
/** The residual Helmholtz energy of one mole, J mol⁻¹. O: the operations; T, v: numbers of that algebra. */
export function residual(P, O, T, v) {
  const m = O.add(O.of(1 + P.kappa), O.scale(O.fn('pow', O.scale(T, 1 / P.Tc), 0.5), -P.kappa)), alpha = O.mul(m, m);
  const repulsion = O.scale(O.mul(T, O.fn('log', O.sub(O.of(1), O.scale(O.inv(v), P.b)))), -R);
  const L = O.fn('log', O.div(O.add(v, O.of((1 + S2) * P.b)), O.add(v, O.of((1 - S2) * P.b))));
  return O.add(repulsion, O.scale(O.mul(alpha, L), -P.a / (2 * S2 * P.b)));
}

/** Which variable each of the two units sits on, by the name of the seed. */
export const SEEDS = { TV: ['T', 'v'], vv: ['v', 'v'], TT: ['T', 'T'] };
/** One evaluation with hyper-dual numbers: the four parts [A, ∂A/∂(first), ∂A/∂(second), ∂²A/∂(first)∂(second)]. */
export function evaluate(P, T, v, seed) {
  const [one, two] = SEEDS[seed], on = k => [one === k ? 1 : 0, two === k ? 1 : 0, 0];
  return residual(P, HD, [T, ...on('T')], [v, ...on('v')]);
}
/**
 * The properties at T and v from three hyper-dual evaluations of the residual energy plus the ideal gas, p = RT/v:
 *   p, pv = (∂p/∂v)_T, pT = (∂p/∂T)_v, sRes, cvRes, kappaT = −1/(v pv), alpha = −pT/(v pv),
 *   jt = T α − 1 (the sign of the Joule-Thomson coefficient), dHdp = v (1 − T α) = (∂H/∂p)_T, stable: pv < 0
 */
export function properties(P, T, v) {
  const TV = evaluate(P, T, v, 'TV'), vv = evaluate(P, T, v, 'vv'), TT = evaluate(P, T, v, 'TT');
  const p = R * T / v - TV[2], pv = -R * T / (v * v) - vv[3], pT = R / v - TV[3], alpha = -pT / (v * pv);
  return { T, v, A: TV[0], p, pv, pT, sRes: -TV[1], cvRes: -T * TT[3], kappaT: -1 / (v * pv), alpha, jt: T * alpha - 1, dHdp: v * (1 - T * alpha), stable: pv < 0, parts: { TV, vv, TT } };
}
/** The same in closed form, differentiated by hand: p, pv, pT, sRes, cvRes. */
export function closed(P, T, v) {
  const { a, b, kappa, Tc } = P, m = 1 + kappa * (1 - Math.sqrt(T / Tc)), al = m * m, al1 = -m * kappa / Math.sqrt(T * Tc), al2 = kappa * kappa / (2 * T * Tc) + m * kappa / (2 * T * Math.sqrt(T * Tc));
  const q = v * v + 2 * b * v - b * b, L = Math.log((v + (1 + S2) * b) / (v + (1 - S2) * b)), k = a / (2 * S2 * b);
  return { p: R * T / (v - b) - a * al / q, pv: -R * T / (v - b) ** 2 + a * al * (2 * v + 2 * b) / (q * q), pT: R / (v - b) - a * al1 / q, sRes: R * Math.log(1 - b / v) + k * al1 * L, cvRes: T * k * al2 * L };
}
