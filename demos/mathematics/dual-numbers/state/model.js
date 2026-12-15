/**
 * Generalized Complex Numbers · An Equation of State, without the page: the settings, the cases with their texts, and solve().
 * No drawing and no document in here, so tests/claims.mjs can run every case and check its text.
 *
 * Settings:
 *   T       temperature, K
 *   lv      log₁₀ of the molar volume in cm³ mol⁻¹
 *   seed    where the two units of the hyper-dual number sit: 'TV' | 'vv' | 'TT' (eos.js: SEEDS)
 *   prop    the property of panel 3: 'kappaT' | 'alpha' | 'jt' (display only)
 */
import { PROPANE, parameters, properties, closed, R as RGAS } from '../eos.js';

export const SUBSTANCE = PROPANE, P = parameters(PROPANE);
export const LIMITS = { T: [250, 700], lv: [1.9, 4.7] };
export const DISPLAY_ONLY = ['prop'];
/** The state of the FeOs example notebook: 300 K and 40744 Å³ per molecule. */
const LV_NOTEBOOK = Math.log10(40744e-30 * 6.02214076e23 * 1e6);
const cs = (T, lv, seed, o = {}) => ({ T, lv, seed, prop: 'kappaT', ...o });

export const CASES = [
  {
    id: 'gas', title: 'Propane Gas: The Pressure from One Evaluation', s: cs(300, LV_NOTEBOOK, 'TV'),
    text: `<p>Propane at 300 K and 24 537 cm³ mol⁻¹, the state of the dual-number example of FeOs. One evaluation of the residual Helmholtz energy with a unit on the temperature and one on the volume returns four numbers. The part with ε<sub>2</sub> is the residual pressure; with the ideal gas it gives 1.0000 bar, where FeOs prints 100.00005 kPa. The part with both units gives (∂<i>p</i>/∂<i>T</i>)<sub><i>v</i></sub> = 3.43 mbar K⁻¹.</p>`,
  },
  {
    id: 'slope', title: 'Both Units on the Volume: The Slope of the Isotherm', s: cs(400, 2.5, 'vv'),
    text: `<p>400 K, above the critical temperature of 369.96 K, at 316 cm³ mol⁻¹ and 54.7 bar. Both units now sit on the volume: the pressure comes out twice, and the part with ε<sub>1</sub>ε<sub>2</sub> is the slope of the isotherm in panel 1. From it the compressibility is 0.039 bar⁻¹, about twice that of an ideal gas at this pressure, 0.018 bar⁻¹.</p>`,
  },
  {
    id: 'critical', title: 'Near the Critical Point', s: cs(380, 2.35, 'vv'),
    text: `<p>380 K, ten kelvin above the critical temperature, at 224 cm³ mol⁻¹. The isotherm is almost flat here, so the compressibility is large, 0.094 bar⁻¹, and the thermal expansion with it: <i>T α</i> = 25.8. Both come from a derivative that is close to zero, a place where a difference of two pressures would have few digits left.</p>`,
  },
  {
    id: 'heat', title: 'Both Units on the Temperature: The Heat Capacity', s: cs(380, 2.35, 'TT'),
    text: `<p>The same state with both units on the temperature. The part with one unit is the residual entropy with a minus sign, the part with both gives the residual heat capacity at constant volume, 4.8 J mol⁻¹ K⁻¹. Three evaluations, with the units on <i>T</i> and <i>v</i>, on <i>v</i> twice and on <i>T</i> twice, fill the whole table of second derivatives in panel 4.</p>`,
  },
  {
    id: 'unstable', title: 'Inside the Loop: A State That Is Not Stable', s: cs(300, 2.35, 'vv'),
    text: `<p>300 K at 224 cm³ mol⁻¹, between the liquid and the gas. The equation has an answer for every volume: here a pressure of −9.7 bar that rises with the volume. The hyper-dual number returns that slope as exactly as any other, and the compressibility comes out negative. The number is right and the state is not: such a fluid separates into liquid and gas.</p>`,
  },
  {
    id: 'inversion', title: 'Joule-Thomson: Cooling or Warming', s: cs(600, 2.5, 'TV', { prop: 'jt' }),
    text: `<p>600 K. Panel 3 shows <i>T α</i> − 1 along the isotherm, which has the sign of the Joule-Thomson coefficient. At 316 cm³ mol⁻¹ it is +0.75: the gas cools when it expands through a valve. Compressed below about 115 cm³ mol⁻¹ it warms instead. The mixed derivative and the slope of the isotherm are all this needs.</p><p>Drag the green ruler in panel 1 across the zero.</p>`,
  },
];

/** What panel 3 can show along the isotherm: label, unit, how the value is taken from the properties, log axis or not. */
export const PROPS = {
  kappaT: { name: 'compressibility', label: '*κ*_*T*_', unit: 'bar⁻¹', of: a => a.kappaT * 1e5, log: true },
  alpha: { name: 'thermal expansion', label: '*α*', unit: 'K⁻¹', of: a => a.alpha, log: true },
  jt: { name: 'Joule-Thomson sign', label: '*T α* − 1', unit: '–', of: a => a.jt, log: false },
};
/** log₁₀ v of the points of the isotherm. */
const GRID = Array.from({ length: 141 }, (_, i) => LIMITS.lv[0] + (LIMITS.lv[1] - LIMITS.lv[0]) * i / 140);
const volume = lv => 10 ** lv * 1e-6;
/**
 * The state of the settings: the properties from three hyper-dual evaluations (eos.js: properties), the same in
 * closed form, the largest relative distance between the two, and the isotherm, one such state per point of GRID.
 * cache: a Map kept between calls for the isotherm, which depends on the temperature only.
 */
export function solve(s, cache = new Map()) {
  const v = volume(s.lv), key = String(s.T);
  if (!cache.has(key)) { cache.clear(); cache.set(key, GRID.map(lv => ({ lv, ...properties(P, s.T, volume(lv)) }))); }
  const at = properties(P, s.T, v), ref = closed(P, s.T, v), iso = cache.get(key);
  const off = Math.max(...['p', 'pv', 'pT', 'sRes', 'cvRes'].map(k => Math.abs(at[k] - ref[k]) / Math.abs(ref[k])));
  // where T α − 1 changes sign on the stable part of the isotherm, as log₁₀ v, by a straight line between two points
  const zero = iso.map((q, i) => [q, iso[i + 1]]).filter(([a, b]) => b && a.stable && b.stable && a.jt * b.jt < 0).map(([a, b]) => a.lv + (b.lv - a.lv) * a.jt / (a.jt - b.jt));
  return { v, at, ref, off, iso, zero, ideal: { kappaT: 1 / at.p, p: RGAS * s.T / v } };
}
