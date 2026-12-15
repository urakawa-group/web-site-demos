/**
 * N₂ Physisorption · From Isotherm to Pores, without the page: the settings, the cases with their texts, and
 * solve(). No drawing and no document in here, so tests/claims.mjs can run every case and check its text.
 *
 * Settings: the material (material.js) plus
 *   lo, hi        the range of the BET fit in x = p/p°
 *   film          'hj' | 'halsey': the thickness curve of the t-plot and of BJH (the solid itself carries Harkins-Jura)
 *   tLo, tHi      the range of the t-plot fit in nm
 *   bjhBranch     'des' | 'ads': the branch BJH walks down
 *   meniscus      'hemi' | 'cyl': the meniscus BJH assumes on the adsorption branch
 *   view2, logx   panel 2 as BET plot or n(1 − x); the pressure axis of panels 1 and 2 on a log scale
 */
import { clone } from '../../../../assets/util.js';
import { MATERIALS, simulate } from '../material.js';
import { FILMS } from '../sorption.js';
import { bet, tPlot, bjh, totalVolume, meanWidth } from '../methods.js';

export const ANALYSIS_BASE = { lo: 0.05, hi: 0.2, film: 'hj', tLo: 0.35, tHi: 0.5, bjhBranch: 'des', meniscus: 'hemi', view2: 'bet', logx: false };
const cs = (id, o = {}) => ({ ...clone(MATERIALS[id]), ...ANALYSIS_BASE, ...o });
export const DISPLAY_ONLY = ['view2', 'logx'];

export const CASES = [
  { id: 'flat', title: 'A Non-Porous Powder', s: cs('flat'), text: `<p>100 m² g⁻¹ of open surface and no pores. BET over <i>x</i> = 0.05 to 0.20 returns 102 m² g⁻¹ with <i>C</i> = 98; the t-plot returns 100 m² g⁻¹ and no micropores. BJH still reports 0.19 cm³ g⁻¹ of pores and the highest point 0.20 cm³ g⁻¹: both take the film on the open surface for liquid in pores.</p><p>Extend the BET range to 0.30: the area stays at 102 m² g⁻¹, but <i>n</i>(1 − <i>x</i>) has its maximum at 0.265, so criterion 2 fails.</p>` },
  { id: 'open', title: 'Open Cylinders', s: cs('open'), text: `<p>0.5 cm³ g⁻¹ of open cylinders around 8 nm; walls and open surface add up to 272 m² g⁻¹. BET returns 263 m² g⁻¹. The t-plot returns 244 m² g⁻¹, 10 % low: a film inside a cylinder holds less liquid than the same film on a flat surface.</p><p>BJH on the desorption branch puts the mode at 8.2 nm and finds 0.54 cm³ g⁻¹: the pores, plus the film on the open surface.</p>` },
  { id: 'meniscus', title: 'The Adsorption Branch and Its Meniscus', s: cs('open', { bjhBranch: 'ads' }), text: `<p>The same cylinders, analysed on the adsorption branch. With the hemispherical meniscus, which an instrument report assumes on both branches, BJH puts the mode at 12.8 nm: 60 % too wide, because an open cylinder fills with a cylindrical meniscus.</p><p>Switch the meniscus to cylindrical: the mode moves to 7.5 nm.</p>` },
  { id: 'cavitation', title: 'Cavitation: A Peak That Is No Pore', s: cs('cavitation'), text: `<p>7 nm bodies behind 3 nm necks. The desorption branch falls at <i>x</i> = 0.42, where the liquid cavitates. BJH reads that step as pores of 3.3 nm holding 0.82 cm³ g⁻¹, more than the 0.5 cm³ g⁻¹ of the solid. No pore of that width exists.</p><p>Switch BJH to the adsorption branch with the cylindrical meniscus: 6.7 nm and 0.54 cm³ g⁻¹.</p>` },
  { id: 'micro', title: 'Micropores: Where BET Fails', s: cs('micro', { logx: true }), text: `<p>0.232 cm³ g⁻¹ of micropores and 150 m² g⁻¹ of open surface. Over <i>x</i> = 0.05 to 0.20 the BET line has a negative intercept, <i>C</i> = −139: no valid area. <i>n</i>(1 − <i>x</i>) has its maximum at 0.040, so the whole range lies beyond it. The t-plot works: 0.225 cm³ g⁻¹ of micropores and 162 m² g⁻¹ outside them.</p><p>Move the BET range below 0.04 and watch the four rows of the criteria.</p>` },
  { id: 'rouquerol', title: 'Micropores: A Range by the Criteria', s: cs('micro', { lo: 0.005, hi: 0.04, logx: true, view2: 'rouquerol' }), text: `<p>The same solid with the BET range at <i>x</i> = 0.005 to 0.04, below the maximum of <i>n</i>(1 − <i>x</i>). Both criteria and both checks pass, with <i>C</i> = 1171 and 756 m² g⁻¹, on a solid with 150 m² g⁻¹ of open surface. The area is an apparent one: of the monolayer capacity, 174 cm³ g⁻¹, 150 cm³ g⁻¹ is the gas that fills the micropores.</p><p>Move the upper end past 0.04: criterion 2 fails.</p>` },
  { id: 'hierarchical', title: 'Micropores and Mesopores Together', s: cs('hierarchical'), text: `<p>0.093 cm³ g⁻¹ of micropores, 8 nm cylinders and 50 m² g⁻¹ of open surface. The t-plot separates them: 0.096 cm³ g⁻¹ of micropores, and 279 m² g⁻¹ outside them against 302 m² g⁻¹ as built. BJH finds the cylinders at 8.2 nm. BET over 0.05 to 0.20 fails with a negative <i>C</i>.</p><p>Set the BET range to 0.01 to 0.08: both criteria and both checks pass, 511 m² g⁻¹.</p>` },
  { id: 'halsey', title: 'Another Thickness Curve', s: cs('hierarchical', { film: 'halsey' }), text: `<p>The solid of the case before, analysed with the Halsey thickness curve. Its film follows the Harkins-Jura curve, so the t-plot now reads 0.019 cm³ g⁻¹ of micropores instead of 0.096, and 392 m² g⁻¹ outside them instead of 279. The thickness curve has to be that of the surface.</p><p>BJH is less sensitive: its mode stays at 8.2 nm.</p>` },
  { id: 'macro', title: 'Macropores: Volume That Is Missed', s: cs('macro'), text: `<p>0.5 cm³ g⁻¹ of pores around 80 nm. BET and t-plot agree: 36 and 35 m² g⁻¹. The highest point, <i>x</i> = 0.995, gives 0.45 cm³ g⁻¹: part of the pore volume is missed. BJH puts the mode at 61 nm: this close to saturation the measured points lie too far apart in width to resolve the distribution.</p><p>Narrow the pores to 30 nm: the highest point gives 0.52 cm³ g⁻¹ and BJH a mode at 27 nm.</p>` },
  { id: 'noise', title: 'A Measurement with Noise', s: cs('bimodal', { noise: 0.005 }), text: `<p>Cylinders around 6 and 25 nm, measured with 0.5 % noise on every point. BET and the t-plot fit a line through several points: over eight sets of noise the BET area stays within 1 % and the t-plot area within 3 % of the values without noise. BJH takes differences between neighbouring points, so the noise shows in the distribution.</p><p>Press new noise in the measurement group.</p>` },
];

/** The measurement of the settings and everything a report computes from it; truth is what the solid holds. */
export function solve(s, seed = 1) {
  const S = simulate(s, seed), P = S.points, film = FILMS[s.film] ?? FILMS.hj;
  const B = bet(P.ads.x, P.ads.n, s.lo, s.hi), T = tPlot(P.ads.x, P.ads.n, s.tLo, s.tHi, film), vTotal = totalVolume(P.ads.n);
  const pts = P[s.bjhBranch] ?? P.des, J = bjh(pts.x, pts.n, { meniscus: s.bjhBranch === 'ads' && s.meniscus === 'cyl' ? 1 : 2, film });
  return { S, P, B, T, J, vTotal, wMean: B.ok && B.area > 0 ? meanWidth(vTotal, B.area) : NaN, truth: S.truth };
}
